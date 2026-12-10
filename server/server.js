import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import mongoose from "mongoose";
import fs from "fs";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import Stripe from "stripe";
import { authRoutes } from "./routes/auth.js";
import productRoutes from "./routes/productRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import shippingRoutes from "./routes/shippingRoutes.js";
import UserModel from "./models/UserModel.js";
import ProductModel from "./models/ProductModel.js";

dotenv.config();

fs.mkdirSync("uploads", { recursive: true });

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || "super_slaptas";

const roundMoney = (num) => Number((Number(num) || 0).toFixed(2));

app.use(cors());

// Stripe Webhook PRIVALO būti prieš app.use(express.json())
app.post(
  "/api/stripe/webhook",
  express.raw({ type: "application/json" }),
  async (req, res) => {
    const secretKey = process.env.STRIPE_SECRET_KEY;
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

    if (!secretKey || !webhookSecret) {
      console.error("Trūksta STRIPE_SECRET_KEY arba STRIPE_WEBHOOK_SECRET");
      return res.status(500).send("Stripe webhook nesukonfigūruotas");
    }

    const signature = req.headers["stripe-signature"];
    if (!signature) {
      return res.status(400).send("Trūksta stripe-signature antraštės");
    }

    const stripe = new Stripe(secretKey);
    let event;

    try {
      event = stripe.webhooks.constructEvent(
        req.body,
        signature,
        webhookSecret,
      );
    } catch (err) {
      console.error("Stripe webhook parašo klaida:", err.message);
      return res.status(400).send(`Webhook Error: ${err.message}`);
    }

    try {
      if (event.type === "checkout.session.completed") {
        const session = event.data.object;

        if (session.payment_status === "paid") {
          const productId = Number(session.metadata?.productId);

          if (Number.isFinite(productId) && productId > 0) {
            const product = await ProductModel.findOne({ id: productId });

            if (product && !product.isParduotas) {
              const meta = session.metadata || {};
              const paymentIntentId =
                typeof session.payment_intent === "string"
                  ? session.payment_intent
                  : session.payment_intent?.id || "";

              product.isParduotas = true;
              product.uzsakymas = {
                pirkejoVardas: meta.pirkejoVardas || "",
                elPastas: (
                  meta.elPastas ||
                  session.customer_email ||
                  ""
                ).toLowerCase(),
                telefonas: meta.telefonas || "",
                adresas: meta.adresas || "",
                kurjeris: meta.kurjeris || "Omniva paštomatas",
                kurjerioKodas: meta.kurjerioKodas || "",
                pastomatoId: meta.pastomatoId || "",
                pastomatoPavadinimas: meta.pastomatoPavadinimas || "",
                pristatymoKaina: Number(meta.pristatymoKaina) || 0,
                pirkejoApsaugosMokestis:
                  Number(meta.pirkejoApsaugosMokestis) || 0,
                pardavejoSuma:
                  Number(meta.pardavejoSuma) || roundMoney(product.kaina),
                bendraSuma:
                  Number(meta.bendraSuma) ||
                  roundMoney((session.amount_total || 0) / 100),
                busena: "Laukiama išsiuntimo",
                sekimoKodas: "",
                swotzyShipmentId: "",
                lipdukoUrl: "",
                stripeSessionId: session.id,
                stripePaymentIntentId: paymentIntentId,
                stripeTransferGroup: meta.transferGroup || "",
                stripeTransferId: "",
                data: new Date(),
              };

              await product.save();
              console.log(
                `Webhook: kūrinys #${productId} pažymėtas kaip parduotas.`,
              );
            }
          }
        }
      } else if (event.type === "account.updated") {
        const account = event.data.object;
        if (account?.id) {
          const isComplete = Boolean(
            account.details_submitted &&
            account.capabilities?.transfers === "active",
          );

          await UserModel.findOneAndUpdate(
            { stripeAccountId: account.id },
            { $set: { stripeOnboardingComplete: isComplete } },
          );
        }
      }

      return res.json({ received: true });
    } catch (err) {
      console.error("Stripe webhook apdorojimo klaida:", err);
      return res.status(500).json({ message: "Webhook apdorojimo klaida" });
    }
  },
);

app.use(express.json());
app.use("/uploads", express.static("uploads"));

if (!process.env.MONGO_DATABASE) {
  console.error("Klaida: nenustatytas MONGO_DATABASE aplinkos kintamasis.");
} else {
  mongoose
    .connect(process.env.MONGO_DATABASE)
    .then(() => console.log("Sėkmingai prisijungta prie MongoDB!"))
    .catch((error) => console.error("MongoDB prisijungimo klaida:", error));
}

app.use("/api/auth", authRoutes);
app.use("/api/products", productRoutes);
app.use("/api/users", userRoutes);
app.use("/api/shipping", shippingRoutes);

app.post("/api/login", async (req, res) => {
  try {
    const rawEmail = typeof req.body?.email === "string" ? req.body.email : "";
    const password =
      typeof req.body?.password === "string" ? req.body.password : "";
    const email = rawEmail.trim().toLowerCase();

    if (!email || !password) {
      return res
        .status(400)
        .json({ success: false, message: "Įveskite el. paštą ir slaptažodį" });
    }

    const user = await UserModel.findOne({ email });
    if (!user) {
      return res
        .status(401)
        .json({ success: false, message: "Neteisingi duomenys" });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res
        .status(401)
        .json({ success: false, message: "Neteisingi duomenys" });
    }

    const token = jwt.sign(
      { userId: user._id, email: user.email },
      JWT_SECRET,
      { expiresIn: "7d" },
    );

    return res.json({
      success: true,
      token,
      user: {
        id: user._id,
        vardas: user.name,
        email: user.email,
        profileImage: user.profileImage,
        telefonas: user.telefonas || "",
        siuntejoMiestas: user.siuntejoMiestas || "",
        siuntejoAdresas: user.siuntejoAdresas || "",
        siuntejoPastoKodas: user.siuntejoPastoKodas || "",
        zanrai: user.zanrai || [],
        aprasymas: user.aprasymas || "",
        iskeltasIki: user.iskeltasIki || null,
        stripeAccountId: user.stripeAccountId || "",
        stripeOnboardingComplete: Boolean(user.stripeOnboardingComplete),
      },
    });
  } catch {
    return res
      .status(500)
      .json({ success: false, message: "Klaida prisijungiant" });
  }
});

app.get("/", (req, res) => res.send("Serveris veikia švariai!"));

app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    return res
      .status(400)
      .json({ success: false, message: "Netinkamas JSON užklausos formatas" });
  }
  console.error("Serverio klaida:", err);
  return res
    .status(500)
    .json({ success: false, message: "Vidinė serverio klaida" });
});

app.listen(PORT, () =>
  console.log(`Serveris paleistas adresu: http://localhost:${PORT}`),
);
