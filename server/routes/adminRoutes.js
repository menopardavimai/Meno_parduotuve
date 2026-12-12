import express from "express";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import Stripe from "stripe";
import UserModel from "../models/UserModel.js";
import ProductModel from "../models/ProductModel.js";

const router = express.Router();

const getJwtSecret = () => process.env.JWT_SECRET || "super_slaptas";

const getAdminEmails = () =>
  (process.env.ADMIN_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

const isUserAdmin = (user) => {
  if (!user) return false;
  if (user.isAdmin === true || user.role === "admin") return true;
  const adminEmails = getAdminEmails();
  return adminEmails.includes((user.email || "").toLowerCase());
};

const findProductByParam = async (idParam) => {
  const numericId = Number(idParam);
  if (Number.isFinite(numericId) && numericId > 0) {
    const byNumeric = await ProductModel.findOne({ id: numericId });
    if (byNumeric) return byNumeric;
  }
  if (mongoose.isValidObjectId(idParam)) {
    return ProductModel.findById(idParam);
  }
  return null;
};

// Tarpinė funkcija (middleware), tikrinanti ar prisijungęs vartotojas yra administratorius
const requireAdmin = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization || "";
    const token = authHeader.startsWith("Bearer ")
      ? authHeader.slice(7).trim()
      : "";

    if (!token) {
      return res
        .status(401)
        .json({ success: false, message: "Trūksta prieigos žetono (token)." });
    }

    const decoded = jwt.verify(token, getJwtSecret());
    const user = await UserModel.findById(decoded.userId).select("-password");

    if (!user || !isUserAdmin(user)) {
      return res.status(403).json({
        success: false,
        message: "Prieiga draudžiama. Reikalingos administratoriaus teisės.",
      });
    }

    req.adminUser = user;
    next();
  } catch {
    return res
      .status(401)
      .json({
        success: false,
        message: "Negaliojantis arba pasibaigęs žetonas.",
      });
  }
};

// Visi žemiau esantys maršrutai apsaugoti administratoriaus patikra
router.use(requireAdmin);

// 1. Patikrinti ar dabartinis vartotojas turi admin teises
router.get("/me", (req, res) => {
  return res.json({
    success: true,
    admin: {
      id: req.adminUser._id,
      vardas: req.adminUser.name,
      email: req.adminUser.email,
    },
  });
});

// 2. Bendros platformos statistikos suvestinė
router.get("/stats", async (req, res) => {
  try {
    const [
      totalUsers,
      stripeReadyUsers,
      totalProducts,
      availableProducts,
      soldProducts,
      activeDisputes,
    ] = await Promise.all([
      UserModel.countDocuments(),
      UserModel.countDocuments({ stripeOnboardingComplete: true }),
      ProductModel.countDocuments(),
      ProductModel.countDocuments({ isParduotas: false }),
      ProductModel.find({ isParduotas: true }).lean(),
      ProductModel.countDocuments({
        isParduotas: true,
        "uzsakymas.gincasAktyvus": true,
      }),
    ]);

    let totalTurnover = 0;
    let totalArtistPayouts = 0;
    let totalPlatformFees = 0;

    for (const item of soldProducts) {
      totalTurnover += Number(item.uzsakymas?.bendraSuma) || 0;
      totalArtistPayouts += Number(item.uzsakymas?.pardavejoSuma) || 0;
      totalPlatformFees += Number(item.uzsakymas?.pirkejoApsaugosMokestis) || 0;
    }

    return res.json({
      success: true,
      stats: {
        totalUsers,
        stripeReadyUsers,
        totalProducts,
        availableProducts,
        soldCount: soldProducts.length,
        activeDisputes,
        totalTurnover: Number(totalTurnover.toFixed(2)),
        totalArtistPayouts: Number(totalArtistPayouts.toFixed(2)),
        totalPlatformFees: Number(totalPlatformFees.toFixed(2)),
      },
    });
  } catch (err) {
    console.error("Admin stats klaida:", err);
    return res
      .status(500)
      .json({ success: false, message: "Nepavyko gauti statistikos." });
  }
});

// 3. Visų vartotojų sąrašas
router.get("/users", async (req, res) => {
  try {
    const users = await UserModel.find()
      .select("-password -resetPasswordToken -resetPasswordExpires")
      .sort({ createdAt: -1 })
      .lean();

    return res.json({ success: true, users });
  } catch (err) {
    console.error("Admin users klaida:", err);
    return res
      .status(500)
      .json({ success: false, message: "Nepavyko gauti vartotojų sąrašo." });
  }
});

// 4. Vartotojo pašalinimas
router.delete("/users/:id", async (req, res) => {
  try {
    const targetId = req.params.id;
    if (String(req.adminUser._id) === String(targetId)) {
      return res.status(400).json({
        success: false,
        message: "Negalite ištrinti savo paties administratoriaus paskyros.",
      });
    }

    const deleted = await UserModel.findByIdAndDelete(targetId);
    if (!deleted) {
      return res
        .status(404)
        .json({ success: false, message: "Vartotojas nerastas." });
    }

    return res.json({
      success: true,
      message: `Vartotojas ${deleted.name} (${deleted.email}) pašalintas.`,
    });
  } catch (err) {
    console.error("Admin delete user klaida:", err);
    return res
      .status(500)
      .json({ success: false, message: "Nepavyko pašalinti vartotojo." });
  }
});

// 5. Visų kūrinių sąrašas (moderavimui)
router.get("/products", async (req, res) => {
  try {
    const products = await ProductModel.find().sort({ createdAt: -1 }).lean();
    return res.json({ success: true, products });
  } catch (err) {
    console.error("Admin products klaida:", err);
    return res
      .status(500)
      .json({ success: false, message: "Nepavyko gauti kūrinių sąrašo." });
  }
});

// 6. Kūrinio pašalinimas
router.delete("/products/:id", async (req, res) => {
  try {
    const product = await findProductByParam(req.params.id);
    if (!product) {
      return res
        .status(404)
        .json({ success: false, message: "Kūrinys nerastas." });
    }

    if (product.isParduotas && req.query.force !== "true") {
      return res.status(400).json({
        success: false,
        message:
          "Šis kūrinys jau parduotas. Norėdami ištrinti priverstinai, naudokite ?force=true.",
      });
    }

    await ProductModel.deleteOne({ _id: product._id });
    return res.json({
      success: true,
      message: `Kūrinys „${product.pavadinimas}“ pašalintas.`,
    });
  } catch (err) {
    console.error("Admin delete product klaida:", err);
    return res
      .status(500)
      .json({ success: false, message: "Nepavyko pašalinti kūrinio." });
  }
});

// 7. Visi užsakymai (galima filtruoti tik aktyvius ginčus su ?disputesOnly=true)
router.get("/orders", async (req, res) => {
  try {
    const filter = { isParduotas: true };
    if (req.query.disputesOnly === "true") {
      filter["uzsakymas.gincasAktyvus"] = true;
    }

    const orders = await ProductModel.find(filter)
      .sort({ "uzsakymas.data": -1, updatedAt: -1 })
      .lean();

    return res.json({ success: true, orders });
  } catch (err) {
    console.error("Admin orders klaida:", err);
    return res
      .status(500)
      .json({ success: false, message: "Nepavyko gauti užsakymų sąrašo." });
  }
});

// 8. Ginčo sprendimas: "payout" (išmokėti menininkui) arba "refund" (grąžinti pirkėjui)
router.patch("/orders/:id/resolve-dispute", async (req, res) => {
  try {
    const { sprendimas, komentaras = "" } = req.body || {};

    if (sprendimas !== "payout" && sprendimas !== "refund") {
      return res.status(400).json({
        success: false,
        message:
          'Nurodykite sprendimą: "payout" (menininkui) arba "refund" (pirkėjui).',
      });
    }

    const product = await findProductByParam(req.params.id);
    if (!product || !product.isParduotas || !product.uzsakymas) {
      return res
        .status(404)
        .json({ success: false, message: "Parduotas užsakymas nerastas." });
    }

    const secretKey = process.env.STRIPE_SECRET_KEY;
    const stripe = secretKey ? new Stripe(secretKey) : null;
    const now = new Date();
    const note = String(komentaras).trim();

    if (sprendimas === "payout") {
      const payoutAmount = Number(product.uzsakymas.pardavejoSuma) || 0;

      if (!product.uzsakymas.stripeTransferId && payoutAmount > 0) {
        const artist = product.autoriusId
          ? await UserModel.findById(product.autoriusId)
          : await UserModel.findOne({ name: product.autorius });

        if (!artist?.stripeAccountId || !artist?.stripeOnboardingComplete) {
          return res.status(400).json({
            success: false,
            message:
              "Menininkas nėra baigęs Stripe Connect registracijos – išmokėjimas negalimas.",
          });
        }

        if (!stripe) {
          return res.status(500).json({
            success: false,
            message: "Serverio pusėje nesukonfigūruotas STRIPE_SECRET_KEY.",
          });
        }

        const transfer = await stripe.transfers.create({
          amount: Math.round(payoutAmount * 100),
          currency: "eur",
          destination: artist.stripeAccountId,
          ...(product.uzsakymas.stripeTransferGroup
            ? { transfer_group: product.uzsakymas.stripeTransferGroup }
            : {}),
          metadata: {
            productId: String(product.id),
            resolvedByAdmin: req.adminUser.email,
          },
        });

        product.uzsakymas.stripeTransferId = transfer.id;
      }

      product.uzsakymas.gincasAktyvus = false;
      product.uzsakymas.gincoSprendimas =
        note || "Administratorius išsprendė ginčą menininko naudai.";
      product.uzsakymas.busena = "Gauta (Išmokėta)";
      if (!product.uzsakymas.gavimoData) {
        product.uzsakymas.gavimoData = now;
      }

      product.uzsakymas.zinutes.push({
        siuntejoId: String(req.adminUser._id),
        siuntejoVardas: "Administratorius",
        tipas: "system",
        tekstas: `Ginčas uždarytas menininko naudai. Lėšos išmokėtos.${note ? ` Komentaras: ${note}` : ""}`,
        data: now,
      });
    } else if (sprendimas === "refund") {
      const paymentIntentId = product.uzsakymas.stripePaymentIntentId;

      if (paymentIntentId && !product.uzsakymas.stripeRefundId) {
        if (!stripe) {
          return res.status(500).json({
            success: false,
            message: "Serverio pusėje nesukonfigūruotas STRIPE_SECRET_KEY.",
          });
        }

        const refund = await stripe.refunds.create({
          payment_intent: paymentIntentId,
          metadata: {
            productId: String(product.id),
            resolvedByAdmin: req.adminUser.email,
          },
        });

        product.uzsakymas.stripeRefundId = refund.id;
      }

      product.uzsakymas.gincasAktyvus = false;
      product.uzsakymas.gincoSprendimas =
        note ||
        "Administratorius išsprendė ginčą pirkėjo naudai (pinigai grąžinti).";
      product.uzsakymas.busena = "Atšaukta (Grąžinta pirkėjui)";

      product.uzsakymas.zinutes.push({
        siuntejoId: String(req.adminUser._id),
        siuntejoVardas: "Administratorius",
        tipas: "system",
        tekstas: `Ginčas uždarytas pirkėjo naudai. Mokėjimas grąžintas.${note ? ` Komentaras: ${note}` : ""}`,
        data: now,
      });
    }

    await product.save();

    return res.json({
      success: true,
      message:
        sprendimas === "payout"
          ? "Ginčas išspręstas menininko naudai, lėšos pervestos."
          : "Ginčas išspręstas pirkėjo naudai, lėšos grąžintos.",
      product,
    });
  } catch (err) {
    console.error("Admin resolve-dispute klaida:", err);
    return res.status(500).json({
      success: false,
      message: err.message || "Nepavyko išspręsti ginčo.",
    });
  }
});

export default router;
