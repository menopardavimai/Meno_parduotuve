import express from "express";
import multer from "multer";
import Stripe from "stripe";
import ProductModel from "../models/ProductModel.js";
import UserModel from "../models/UserModel.js";
import { protect } from "../middleware/authMiddleware.js";
import { uploadBufferToCloudinary } from "../utils/cloudinary.js";
import {
  sendNewOrderArtistEmail,
  sendOrderShippedBuyerEmail,
  sendDisputeOpenedEmail,
} from "../utils/mailer.js";

const router = express.Router();
const MAX_FILE_SIZE = 8 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

const PRODUCT_PROMO_PLANS = {
  7: 3,
  14: 5,
};

const BUYER_PROTECTION_PERCENT = 0.05;
const BUYER_PROTECTION_FIXED = 0.7;

const KURJERIU_KAINOS = {
  "Omniva paštomatas": 2.99,
  "DPD Pickup paštomatas": 2.99,
  "LP Express / Unisend paštomatas": 2.89,
  "DPD kurjeris į namus": 4.5,
  "Venipak kurjeris (trapūs siuntiniai)": 5.5,
  "LP Express kurjeris": 3.99,
};

const roundMoney = (num) => Number((Number(num) || 0).toFixed(2));

const getStripeClient = () => {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return null;
  return new Stripe(key);
};

const getFrontendUrl = () => {
  const raw = process.env.FRONTEND_URL || "http://localhost:5173";
  return raw.replace(/\/+$/, "");
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE, files: 3 },
  fileFilter: (req, file, cb) => {
    if (ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Leidžiami tik JPG, PNG, WEBP arba GIF paveikslėliai."));
    }
  },
});

const uploadArtworkPhotos = (req, res, next) => {
  upload.array("nuotraukos", 3)(req, res, (err) => {
    if (err) {
      return res.status(400).json({
        message: err.message || "Nepavyko įkelti nuotraukų.",
      });
    }
    return next();
  });
};

const parseProductId = (rawId) => {
  const num = Number(rawId);
  return Number.isFinite(num) && num > 0 ? num : null;
};

const isOwner = (product, user) => {
  if (!product || !user) return false;
  if (product.autoriusId && String(product.autoriusId) === String(user._id)) {
    return true;
  }
  return (
    typeof product.autorius === "string" &&
    typeof user.name === "string" &&
    product.autorius.trim().toLowerCase() === user.name.trim().toLowerCase()
  );
};

const isBuyerOfOrder = (product, user) => {
  if (!product?.uzsakymas || !user?.email) return false;
  const buyerEmail = String(user.email).trim().toLowerCase();
  const orderEmail = String(product.uzsakymas.elPastas || "")
    .trim()
    .toLowerCase();
  return Boolean(buyerEmail && orderEmail && buyerEmail === orderEmail);
};

const canAccessOrderChat = (product, user) =>
  isOwner(product, user) || isBuyerOfOrder(product, user);

const applyCoverIndex = (urls, coverIndexRaw) => {
  const list = [...urls];
  const idx = Number(coverIndexRaw);
  if (Number.isInteger(idx) && idx > 0 && idx < list.length) {
    const [selected] = list.splice(idx, 1);
    list.unshift(selected);
  }
  return list;
};

const calculateOrderTotals = (productKaina, kurjerisPavadinimas) => {
  const pardavejoSuma = roundMoney(productKaina);
  const pristatymoKaina = roundMoney(KURJERIU_KAINOS[kurjerisPavadinimas] ?? 0);
  const pirkejoApsaugosMokestis = roundMoney(
    pardavejoSuma * BUYER_PROTECTION_PERCENT + BUYER_PROTECTION_FIXED,
  );
  const bendraSuma = roundMoney(
    pardavejoSuma + pristatymoKaina + pirkejoApsaugosMokestis,
  );

  return {
    pardavejoSuma,
    pristatymoKaina,
    pirkejoApsaugosMokestis,
    bendraSuma,
  };
};

router.get("/", async (req, res) => {
  try {
    const produktai = await ProductModel.find().sort({ id: -1 });
    return res.json(produktai);
  } catch {
    return res.status(500).json({ message: "Nepavyko gauti produktų" });
  }
});

// Gauti konkretų užsakymą ir jo susirašinėjimą (pirkėjui arba pardavėjui)
router.get("/:id/uzsakymas", protect, async (req, res) => {
  try {
    const productId = parseProductId(req.params.id);
    if (!productId) {
      return res.status(400).json({ message: "Netinkamas kūrinio ID" });
    }

    const product = await ProductModel.findOne({ id: productId });
    const user = await UserModel.findById(req.userId).select("-password");

    if (!product || !user) {
      return res.status(404).json({ message: "Užsakymas nerastas" });
    }
    if (!canAccessOrderChat(product, user)) {
      return res
        .status(403)
        .json({ message: "Neturite prieigos prie šio užsakymo" });
    }

    return res.json({ success: true, product });
  } catch {
    return res
      .status(500)
      .json({ message: "Nepavyko užkrauti užsakymo duomenų" });
  }
});

// Siųsti žinutę užsakymo susirašinėjime
router.post("/:id/zinutes", protect, async (req, res) => {
  try {
    const productId = parseProductId(req.params.id);
    if (!productId) {
      return res.status(400).json({ message: "Netinkamas kūrinio ID" });
    }

    const tekstas =
      typeof req.body?.tekstas === "string" ? req.body.tekstas.trim() : "";
    if (!tekstas) {
      return res.status(400).json({ message: "Įrašykite žinutės tekstą" });
    }

    const product = await ProductModel.findOne({ id: productId });
    const user = await UserModel.findById(req.userId).select("-password");

    if (!product || !user) {
      return res.status(404).json({ message: "Užsakymas nerastas" });
    }
    if (!product.isParduotas || !product.uzsakymas) {
      return res.status(400).json({ message: "Šis kūrinys dar neužsakytas" });
    }
    if (!canAccessOrderChat(product, user)) {
      return res
        .status(403)
        .json({ message: "Negalite rašyti šiame užsakyme" });
    }

    const esamosZinutes = Array.isArray(product.uzsakymas.zinutes)
      ? product.uzsakymas.zinutes
      : [];

    esamosZinutes.push({
      siuntejoId: String(user._id),
      siuntejoVardas: user.name,
      tipas: "user",
      tekstas,
      data: new Date(),
    });

    product.uzsakymas.zinutes = esamosZinutes;
    await product.save();

    return res.json({ success: true, product });
  } catch (error) {
    console.error("Žinutės siuntimo klaida:", error);
    return res.status(500).json({ message: "Nepavyko išsiųsti žinutės" });
  }
});

router.post("/", protect, uploadArtworkPhotos, async (req, res) => {
  try {
    const pavadinimas =
      typeof req.body?.pavadinimas === "string"
        ? req.body.pavadinimas.trim()
        : "";
    const kategorija =
      typeof req.body?.kategorija === "string"
        ? req.body.kategorija.trim()
        : "";
    const matmenys =
      typeof req.body?.matmenys === "string" ? req.body.matmenys.trim() : "";
    const aprasas =
      typeof req.body?.aprasas === "string" ? req.body.aprasas.trim() : "";
    const kainaNum = Number(req.body?.kaina);
    const metaiNum = req.body?.metai ? Number(req.body.metai) : undefined;

    if (
      !pavadinimas ||
      !kategorija ||
      !aprasas ||
      !Number.isFinite(kainaNum) ||
      kainaNum < 0
    ) {
      return res
        .status(400)
        .json({ message: "Užpildykite visus privalomus kūrinio laukus" });
    }

    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ message: "Būtina įkelti nuotrauką" });
    }

    const user = await UserModel.findById(req.userId).select("-password");
    if (!user) {
      return res.status(404).json({ message: "Naudotojas nerastas" });
    }

    const uploadedResults = await Promise.all(
      req.files.map((file) =>
        uploadBufferToCloudinary(file.buffer, "meno-erdve/kuriniai"),
      ),
    );
    const uploadedUrls = uploadedResults
      .map((resObj) => resObj?.secure_url)
      .filter(Boolean);

    if (uploadedUrls.length === 0) {
      return res
        .status(500)
        .json({ message: "Nepavyko gauti nuotraukų nuorodų" });
    }

    const nuotraukuNuorodos = applyCoverIndex(
      uploadedUrls,
      req.body?.virselioIndeksas,
    );

    const naujaPreke = new ProductModel({
      id: Date.now(),
      pavadinimas,
      kaina: kainaNum,
      autorius: user.name,
      autoriusId: user._id,
      kategorija,
      matmenys,
      metai: metaiNum && Number.isFinite(metaiNum) ? metaiNum : undefined,
      aprasas,
      nuotraukos: nuotraukuNuorodos,
    });

    await naujaPreke.save();
    return res.status(201).json({ success: true, preke: naujaPreke });
  } catch (error) {
    console.error("Kūrinio įkėlimo klaida:", error);
    return res.status(500).json({ message: "Serverio klaida įkeliant" });
  }
});

router.put("/:id", protect, uploadArtworkPhotos, async (req, res) => {
  try {
    const productId = parseProductId(req.params.id);
    if (!productId) {
      return res.status(400).json({ message: "Netinkamas kūrinio ID" });
    }

    const product = await ProductModel.findOne({ id: productId });
    const user = await UserModel.findById(req.userId).select("-password");

    if (!product) {
      return res.status(404).json({ message: "Kūrinys nerastas" });
    }
    if (!user) {
      return res.status(404).json({ message: "Naudotojas nerastas" });
    }
    if (!isOwner(product, user)) {
      return res.status(403).json({ message: "Ne jūsų kūrinys" });
    }

    const pavadinimas =
      typeof req.body?.pavadinimas === "string"
        ? req.body.pavadinimas.trim()
        : product.pavadinimas;
    const kategorija =
      typeof req.body?.kategorija === "string"
        ? req.body.kategorija.trim()
        : product.kategorija;
    const aprasas =
      typeof req.body?.aprasas === "string"
        ? req.body.aprasas.trim()
        : product.aprasas;
    const kainaNum =
      req.body?.kaina !== undefined ? Number(req.body.kaina) : product.kaina;

    if (
      !pavadinimas ||
      !kategorija ||
      !aprasas ||
      !Number.isFinite(kainaNum) ||
      kainaNum < 0
    ) {
      return res.status(400).json({ message: "Netinkami kūrinio duomenys" });
    }

    let galutinesNuorodos = [];
    if (req.body?.esamosNuotraukos) {
      galutinesNuorodos = Array.isArray(req.body.esamosNuotraukos)
        ? req.body.esamosNuotraukos.filter(Boolean)
        : [req.body.esamosNuotraukos].filter(Boolean);
    }

    if (req.files && req.files.length > 0) {
      const uploadedResults = await Promise.all(
        req.files.map((file) =>
          uploadBufferToCloudinary(file.buffer, "meno-erdve/kuriniai"),
        ),
      );
      const naujosNuorodos = uploadedResults
        .map((resObj) => resObj?.secure_url)
        .filter(Boolean);
      galutinesNuorodos = [...galutinesNuorodos, ...naujosNuorodos];
    }

    if (galutinesNuorodos.length > 3) {
      return res
        .status(400)
        .json({ message: "Maksimaliai leidžiamos 3 nuotraukos" });
    }
    if (galutinesNuorodos.length === 0) {
      return res
        .status(400)
        .json({ message: "Būtina palikti bent vieną nuotrauką" });
    }

    galutinesNuorodos = applyCoverIndex(
      galutinesNuorodos,
      req.body?.virselioIndeksas,
    );

    const metaiNum = req.body?.metai ? Number(req.body.metai) : product.metai;

    const updatedProduct = await ProductModel.findOneAndUpdate(
      { id: productId },
      {
        pavadinimas,
        kaina: kainaNum,
        aprasas,
        kategorija,
        matmenys:
          typeof req.body?.matmenys === "string"
            ? req.body.matmenys.trim()
            : product.matmenys,
        metai: metaiNum && Number.isFinite(metaiNum) ? metaiNum : product.metai,
        autoriusId: product.autoriusId || user._id,
        nuotraukos: galutinesNuorodos,
      },
      { new: true, runValidators: true },
    );

    return res.json({ success: true, product: updatedProduct });
  } catch (error) {
    console.error("Kūrinio atnaujinimo klaida:", error);
    return res.status(500).json({ message: "Nepavyko atnaujinti kūrinio" });
  }
});

router.patch("/:id/iskelti", protect, async (req, res) => {
  try {
    const productId = parseProductId(req.params.id);
    if (!productId) {
      return res.status(400).json({ message: "Netinkamas kūrinio ID" });
    }

    const dienos = Number(req.body?.dienos);
    if (!Object.prototype.hasOwnProperty.call(PRODUCT_PROMO_PLANS, dienos)) {
      return res.status(400).json({
        message: "Pasirinkite galiojantį iškėlimo laikotarpį (7 arba 14 d.)",
      });
    }

    const product = await ProductModel.findOne({ id: productId });
    const user = await UserModel.findById(req.userId).select("-password");

    if (!product) {
      return res.status(404).json({ message: "Kūrinys nerastas" });
    }
    if (!user) {
      return res.status(404).json({ message: "Naudotojas nerastas" });
    }
    if (!isOwner(product, user)) {
      return res.status(403).json({ message: "Ne jūsų kūrinys" });
    }
    if (product.isParduotas) {
      return res
        .status(400)
        .json({ message: "Parduoto kūrinio iškelti negalima" });
    }

    const now = new Date();
    const baseDate =
      product.iskeltasIki && new Date(product.iskeltasIki) > now
        ? new Date(product.iskeltasIki)
        : now;

    product.iskeltasIki = new Date(
      baseDate.getTime() + dienos * 24 * 60 * 60 * 1000,
    );
    await product.save();

    return res.json({
      success: true,
      message: `Kūrinys iškeltas ${dienos} d. (${PRODUCT_PROMO_PLANS[dienos]} € simuliuotas mokėjimas)`,
      product,
    });
  } catch {
    return res
      .status(500)
      .json({ message: "Nepavyko aktyvuoti kūrinio iškėlimo" });
  }
});

router.post("/:id/stripe/checkout-session", async (req, res) => {
  try {
    const productId = parseProductId(req.params.id);
    if (!productId) {
      return res.status(400).json({ message: "Netinkamas kūrinio ID" });
    }

    const stripe = getStripeClient();
    if (!stripe) {
      return res.status(500).json({
        message: "Serverio konfigūracijoje trūksta STRIPE_SECRET_KEY",
      });
    }

    const product = await ProductModel.findOne({ id: productId });
    if (!product) {
      return res.status(404).json({ message: "Kūrinys nerastas" });
    }
    if (product.isParduotas) {
      return res.status(400).json({ message: "Šis kūrinys jau parduotas" });
    }

    const pirkejas = req.body?.pirkejas || {};
    const vardas =
      typeof pirkejas.vardas === "string" ? pirkejas.vardas.trim() : "";
    const elPastas =
      typeof pirkejas.elPastas === "string"
        ? pirkejas.elPastas.trim().toLowerCase()
        : "";
    const telefonas =
      typeof pirkejas.telefonas === "string" ? pirkejas.telefonas.trim() : "";
    const adresas =
      typeof pirkejas.adresas === "string" ? pirkejas.adresas.trim() : "";
    const kurjeris =
      typeof pirkejas.kurjeris === "string" && pirkejas.kurjeris.trim()
        ? pirkejas.kurjeris.trim()
        : "Omniva paštomatas";
    const kurjerioKodas =
      typeof pirkejas.kurjerioKodas === "string"
        ? pirkejas.kurjerioKodas.trim()
        : "omniva";
    const pastomatoId =
      typeof pirkejas.pastomatoId === "string"
        ? pirkejas.pastomatoId.trim()
        : "";
    const pastomatoPavadinimas =
      typeof pirkejas.pastomatoPavadinimas === "string"
        ? pirkejas.pastomatoPavadinimas.trim()
        : "";

    if (!vardas || !elPastas || !telefonas || !adresas) {
      return res
        .status(400)
        .json({ message: "Užpildykite visus gavėjo ir pristatymo laukus" });
    }

    const totals = calculateOrderTotals(product.kaina, kurjeris);
    if (totals.bendraSuma <= 0) {
      return res
        .status(400)
        .json({ message: "Netinkama kūrinio kaina mokėjimui" });
    }

    const transferGroup = `order_${product.id}_${Date.now()}`;
    const frontendUrl = getFrontendUrl();

    const lineItems = [];
    if (totals.pardavejoSuma > 0) {
      lineItems.push({
        price_data: {
          currency: "eur",
          product_data: {
            name: `${product.pavadinimas} (${product.autorius})`,
            description: "Kūrinio kaina pardavėjui",
          },
          unit_amount: Math.round(totals.pardavejoSuma * 100),
        },
        quantity: 1,
      });
    }
    if (totals.pristatymoKaina > 0) {
      lineItems.push({
        price_data: {
          currency: "eur",
          product_data: {
            name: `Pristatymas: ${kurjeris}`,
          },
          unit_amount: Math.round(totals.pristatymoKaina * 100),
        },
        quantity: 1,
      });
    }
    if (totals.pirkejoApsaugosMokestis > 0) {
      lineItems.push({
        price_data: {
          currency: "eur",
          product_data: {
            name: "Pirkėjo apsaugos mokestis",
          },
          unit_amount: Math.round(totals.pirkejoApsaugosMokestis * 100),
        },
        quantity: 1,
      });
    }

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      customer_email: elPastas,
      line_items: lineItems,
      payment_intent_data: {
        transfer_group: transferGroup,
        metadata: {
          productId: String(product.id),
          kurjeris,
        },
      },
      metadata: {
        productId: String(product.id),
        pirkejoVardas: vardas,
        elPastas,
        telefonas,
        adresas,
        kurjeris,
        kurjerioKodas,
        pastomatoId,
        pastomatoPavadinimas,
        pristatymoKaina: String(totals.pristatymoKaina),
        pirkejoApsaugosMokestis: String(totals.pirkejoApsaugosMokestis),
        pardavejoSuma: String(totals.pardavejoSuma),
        bendraSuma: String(totals.bendraSuma),
        transferGroup,
      },
      success_url: `${frontendUrl}/isigyti?productId=${product.id}&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${frontendUrl}/isigyti?productId=${product.id}&canceled=1`,
    });

    return res.json({
      success: true,
      url: session.url,
      sessionId: session.id,
    });
  } catch (error) {
    console.error("Stripe Checkout Session klaida:", error);
    return res.status(500).json({
      message: error?.message || "Nepavyko inicijuoti Stripe mokėjimo",
    });
  }
});

router.post("/:id/stripe/confirm-order", async (req, res) => {
  try {
    const productId = parseProductId(req.params.id);
    if (!productId) {
      return res.status(400).json({ message: "Netinkamas kūrinio ID" });
    }

    const sessionId =
      typeof req.body?.sessionId === "string" ? req.body.sessionId.trim() : "";
    if (!sessionId) {
      return res.status(400).json({ message: "Trūksta Stripe sesijos ID" });
    }

    const stripe = getStripeClient();
    if (!stripe) {
      return res.status(500).json({
        message: "Serverio konfigūracijoje trūksta STRIPE_SECRET_KEY",
      });
    }

    const session = await stripe.checkout.sessions.retrieve(sessionId);
    if (session.payment_status !== "paid") {
      return res.status(400).json({
        message: "Mokėjimas dar nėra patvirtintas Stripe sistemoje",
      });
    }

    if (String(session.metadata?.productId) !== String(productId)) {
      return res
        .status(400)
        .json({ message: "Stripe sesija neatitinka pasirinkto kūrinio" });
    }

    const product = await ProductModel.findOne({ id: productId });
    if (!product) {
      return res.status(404).json({ message: "Kūrinys nerastas" });
    }

    if (
      product.isParduotas &&
      product.uzsakymas?.stripeSessionId === session.id
    ) {
      return res.json({ success: true, product });
    }

    if (product.isParduotas) {
      return res.status(400).json({ message: "Šis kūrinys jau parduotas" });
    }

    const meta = session.metadata || {};
    const kurjeris = meta.kurjeris || "Omniva paštomatas";
    const totals = calculateOrderTotals(product.kaina, kurjeris);
    const paymentIntentId =
      typeof session.payment_intent === "string"
        ? session.payment_intent
        : session.payment_intent?.id || "";
    const now = new Date();

    product.isParduotas = true;
    product.uzsakymas = {
      pirkejoVardas: meta.pirkejoVardas || "",
      elPastas: (meta.elPastas || session.customer_email || "").toLowerCase(),
      telefonas: meta.telefonas || "",
      adresas: meta.adresas || "",
      kurjeris,
      kurjerioKodas: meta.kurjerioKodas || "",
      pastomatoId: meta.pastomatoId || "",
      pastomatoPavadinimas: meta.pastomatoPavadinimas || "",
      pristatymoKaina: Number(meta.pristatymoKaina) || totals.pristatymoKaina,
      pirkejoApsaugosMokestis:
        Number(meta.pirkejoApsaugosMokestis) || totals.pirkejoApsaugosMokestis,
      pardavejoSuma: Number(meta.pardavejoSuma) || totals.pardavejoSuma,
      bendraSuma:
        Number(meta.bendraSuma) ||
        roundMoney((session.amount_total || 0) / 100) ||
        totals.bendraSuma,
      busena: "Laukiama išsiuntimo",
      sekimoKodas: "",
      issiuntimoData: null,
      gavimoData: null,
      gincasAktyvus: false,
      gincoPriezastis: "",
      gincoData: null,
      automatiskaiIsmoketa: false,
      swotzyShipmentId: "",
      lipdukoUrl: "",
      stripeSessionId: session.id,
      stripePaymentIntentId: paymentIntentId,
      stripeTransferGroup: meta.transferGroup || "",
      stripeTransferId: "",
      zinutes: [
        {
          siuntejoId: "",
          siuntejoVardas: "Sistema",
          tipas: "system",
          tekstas: `Užsakymas sėkmingai apmokėtas (${kurjeris}). Laukiama, kol menininkas supakuos ir išsiųs kūrinį.`,
          data: now,
        },
      ],
      data: now,
    };

    await product.save();

    const artist = product.autoriusId
      ? await UserModel.findById(product.autoriusId)
      : await UserModel.findOne({ name: product.autorius });

    if (artist?.email) {
      sendNewOrderArtistEmail(artist.email, {
        artistName: artist.name,
        artworkTitle: product.pavadinimas,
        orderId: product.id,
        payoutAmount: product.uzsakymas.pardavejoSuma,
        buyerName: product.uzsakymas.pirkejoVardas,
        courier: product.uzsakymas.kurjeris,
      });
    }

    return res.json({ success: true, product });
  } catch (error) {
    console.error("Stripe užsakymo patvirtinimo klaida:", error);
    return res.status(500).json({
      message: error?.message || "Nepavyko patvirtinti užsakymo po apmokėjimo",
    });
  }
});

router.patch("/:id/issiusta", protect, async (req, res) => {
  try {
    const productId = parseProductId(req.params.id);
    if (!productId) {
      return res.status(400).json({ message: "Netinkamas kūrinio ID" });
    }

    const product = await ProductModel.findOne({ id: productId });
    const user = await UserModel.findById(req.userId).select("-password");

    if (!product) {
      return res.status(404).json({ message: "Kūrinys nerastas" });
    }
    if (!user) {
      return res.status(404).json({ message: "Naudotojas nerastas" });
    }
    if (!isOwner(product, user)) {
      return res.status(403).json({ message: "Ne jūsų kūrinys" });
    }

    const sekimoKodas =
      typeof req.body?.sekimoKodas === "string"
        ? req.body.sekimoKodas.trim()
        : "";
    const currentOrder = product.uzsakymas
      ? product.uzsakymas.toObject?.() || product.uzsakymas
      : {};
    const existingMessages = Array.isArray(currentOrder.zinutes)
      ? currentOrder.zinutes
      : [];
    const now = new Date();

    existingMessages.push({
      siuntejoId: "",
      siuntejoVardas: "Sistema",
      tipas: "system",
      tekstas: `Siunta išsiųsta! Kurjeris: ${currentOrder.kurjeris || "Kurjeris"}${
        sekimoKodas ? ` • Sekimo kodas: ${sekimoKodas}` : ""
      }.`,
      data: now,
    });

    product.uzsakymas = {
      ...currentOrder,
      busena: "Išsiųsta",
      sekimoKodas,
      issiuntimoData: currentOrder.issiuntimoData || now,
      zinutes: existingMessages,
    };

    await product.save();

    if (product.uzsakymas.elPastas) {
      sendOrderShippedBuyerEmail(product.uzsakymas.elPastas, {
        buyerName: product.uzsakymas.pirkejoVardas,
        artworkTitle: product.pavadinimas,
        trackingCode: sekimoKodas,
        courier: product.uzsakymas.kurjeris,
      });
    }

    return res.json({ success: true, product });
  } catch {
    return res
      .status(500)
      .json({ message: "Nepavyko atnaujinti siuntos būsenos" });
  }
});

router.patch("/:id/gincas", protect, async (req, res) => {
  try {
    const productId = parseProductId(req.params.id);
    if (!productId) {
      return res.status(400).json({ message: "Netinkamas kūrinio ID" });
    }

    const priezastis =
      typeof req.body?.priezastis === "string"
        ? req.body.priezastis.trim()
        : "";
    if (!priezastis) {
      return res
        .status(400)
        .json({ message: "Nurodykite ginčo / problemos priežastį" });
    }

    const product = await ProductModel.findOne({ id: productId });
    const buyer = await UserModel.findById(req.userId).select("-password");

    if (!product || !buyer) {
      return res.status(404).json({ message: "Užsakymas nerastas" });
    }

    if (!isBuyerOfOrder(product, buyer)) {
      return res.status(403).json({
        message: "Atidaryti ginčą gali tik šį kūrinį įsigijęs pirkėjas",
      });
    }

    if (product.uzsakymas?.stripeTransferId) {
      return res.status(400).json({
        message: "Lėšos už šį užsakymą jau išmokėtos menininkui",
      });
    }

    const currentOrder = product.uzsakymas.toObject?.() || product.uzsakymas;
    const existingMessages = Array.isArray(currentOrder.zinutes)
      ? currentOrder.zinutes
      : [];
    const now = new Date();

    existingMessages.push({
      siuntejoId: "",
      siuntejoVardas: "Sistema",
      tipas: "system",
      tekstas: `Pirkėjas atidarė ginčą („${priezastis}“). Lėšų pervedimas menininkui sustabdytas.`,
      data: now,
    });

    product.uzsakymas = {
      ...currentOrder,
      gincasAktyvus: true,
      gincoPriezastis: priezastis,
      gincoData: now,
      busena: "Ginčas (Lėšos sustabdytos)",
      zinutes: existingMessages,
    };

    await product.save();

    const seller = product.autoriusId
      ? await UserModel.findById(product.autoriusId)
      : await UserModel.findOne({ name: product.autorius });

    if (seller?.email) {
      sendDisputeOpenedEmail(seller.email, {
        artworkTitle: product.pavadinimas,
        orderId: product.id,
        reason: priezastis,
      });
    }
    if (process.env.ADMIN_EMAIL) {
      sendDisputeOpenedEmail(process.env.ADMIN_EMAIL, {
        artworkTitle: product.pavadinimas,
        orderId: product.id,
        reason: priezastis,
      });
    }

    return res.json({
      success: true,
      message:
        "Ginčas užregistruotas. Lėšų pervedimas menininkui laikinai sustabdytas.",
      product,
    });
  } catch (error) {
    console.error("Ginčo atidarymo klaida:", error);
    return res
      .status(500)
      .json({ message: "Serverio klaida registruojant ginčą" });
  }
});

router.patch("/:id/patvirtinti-gavima", protect, async (req, res) => {
  try {
    const productId = parseProductId(req.params.id);
    if (!productId) {
      return res.status(400).json({ message: "Netinkamas kūrinio ID" });
    }

    const product = await ProductModel.findOne({ id: productId });
    const buyer = await UserModel.findById(req.userId).select("-password");

    if (!product) {
      return res.status(404).json({ message: "Kūrinys nerastas" });
    }
    if (!buyer) {
      return res.status(404).json({ message: "Naudotojas nerastas" });
    }
    if (!product.isParduotas || !product.uzsakymas) {
      return res.status(400).json({ message: "Šis kūrinys nėra užsakytas" });
    }

    if (!isBuyerOfOrder(product, buyer)) {
      return res.status(403).json({
        message: "Gavimą patvirtinti gali tik šį kūrinį įsigijęs pirkėjas",
      });
    }

    if (product.uzsakymas.stripeTransferId) {
      product.uzsakymas.busena = "Gauta (Išmokėta)";
      product.uzsakymas.gavimoData = product.uzsakymas.gavimoData || new Date();
      await product.save();
      return res.json({ success: true, product });
    }

    const seller = product.autoriusId
      ? await UserModel.findById(product.autoriusId)
      : await UserModel.findOne({ name: product.autorius });

    if (!seller || !seller.stripeAccountId) {
      return res.status(400).json({
        message:
          "Menininkas dar nėra prijungęs Stripe Connect paskyros išmokėjimams",
      });
    }

    const stripe = getStripeClient();
    if (!stripe) {
      return res.status(500).json({
        message: "Serverio konfigūracijoje trūksta STRIPE_SECRET_KEY",
      });
    }

    const payoutAmountEur = roundMoney(
      product.uzsakymas.pardavejoSuma ?? product.kaina,
    );
    const amountCents = Math.round(payoutAmountEur * 100);

    let transferId = "";
    if (amountCents > 0) {
      const transferParams = {
        amount: amountCents,
        currency: "eur",
        destination: seller.stripeAccountId,
        description: `Užsakymas #${product.id} (${product.pavadinimas})`,
      };
      if (product.uzsakymas.stripeTransferGroup) {
        transferParams.transfer_group = product.uzsakymas.stripeTransferGroup;
      }

      const transfer = await stripe.transfers.create(transferParams);
      transferId = transfer.id;
    }

    const currentOrder = product.uzsakymas.toObject?.() || product.uzsakymas;
    const existingMessages = Array.isArray(currentOrder.zinutes)
      ? currentOrder.zinutes
      : [];
    const now = new Date();

    existingMessages.push({
      siuntejoId: "",
      siuntejoVardas: "Sistema",
      tipas: "system",
      tekstas:
        "Pirkėjas patvirtino kūrinio gavimą! Užsakymas užbaigtas, o lėšos pervestos menininkui.",
      data: now,
    });

    product.uzsakymas = {
      ...currentOrder,
      busena: "Gauta (Išmokėta)",
      gavimoData: now,
      gincasAktyvus: false,
      stripeTransferId: transferId,
      zinutes: existingMessages,
    };

    await product.save();
    return res.json({
      success: true,
      message: "Gavimas patvirtintas, lėšos pervestos menininkui per Stripe.",
      transferId,
      product,
    });
  } catch (error) {
    console.error("Gavimo patvirtinimo / Stripe transfer klaida:", error);
    return res.status(500).json({
      message:
        error?.message || "Nepavyko patvirtinti gavimo ir atlikti pervedimo",
    });
  }
});

router.delete("/:id", protect, async (req, res) => {
  try {
    const productId = parseProductId(req.params.id);
    if (!productId) {
      return res.status(400).json({ message: "Netinkamas kūrinio ID" });
    }

    const product = await ProductModel.findOne({ id: productId });
    const user = await UserModel.findById(req.userId).select("-password");

    if (!product) {
      return res.status(404).json({ message: "Kūrinys nerastas" });
    }
    if (!user) {
      return res.status(404).json({ message: "Naudotojas nerastas" });
    }
    if (!isOwner(product, user)) {
      return res.status(403).json({ message: "Ne jūsų kūrinys" });
    }

    await ProductModel.findOneAndDelete({ id: productId });
    return res.json({ success: true, message: "Pašalinta" });
  } catch {
    return res.status(500).json({ message: "Nepavyko ištrinti" });
  }
});

export default router;
