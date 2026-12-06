import express from "express";
import multer from "multer";
import ProductModel from "../models/ProductModel.js";
import UserModel from "../models/UserModel.js";
import { protect } from "../middleware/authMiddleware.js";
import { uploadBufferToCloudinary } from "../utils/cloudinary.js";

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

const applyCoverIndex = (urls, coverIndexRaw) => {
  const list = [...urls];
  const idx = Number(coverIndexRaw);
  if (Number.isInteger(idx) && idx > 0 && idx < list.length) {
    const [selected] = list.splice(idx, 1);
    list.unshift(selected);
  }
  return list;
};

router.get("/", async (req, res) => {
  try {
    const produktai = await ProductModel.find().sort({ id: -1 });
    return res.json(produktai);
  } catch {
    return res.status(500).json({ message: "Nepavyko gauti produktų" });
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

router.patch("/:id/pirkti", async (req, res) => {
  try {
    const productId = parseProductId(req.params.id);
    if (!productId) {
      return res.status(400).json({ message: "Netinkamas kūrinio ID" });
    }

    const product = await ProductModel.findOne({ id: productId });
    if (!product) {
      return res.status(404).json({ message: "Kūrinys nerastas" });
    }
    if (product.isParduotas) {
      return res.status(400).json({ message: "Šis kūrinys jau parduotas" });
    }

    const pirkejas = req.body?.pirkejas || {};
    const shippingFeeRaw = Number(pirkejas.pristatymoKaina);
    const pristatymoKaina =
      Number.isFinite(shippingFeeRaw) && shippingFeeRaw >= 0
        ? shippingFeeRaw
        : 0;
    const basePrice = Number(product.kaina) || 0;
    const bendraSuma = basePrice + pristatymoKaina;

    product.isParduotas = true;
    product.uzsakymas = {
      pirkejoVardas:
        typeof pirkejas.vardas === "string" ? pirkejas.vardas.trim() : "",
      elPastas:
        typeof pirkejas.elPastas === "string"
          ? pirkejas.elPastas.trim().toLowerCase()
          : "",
      telefonas:
        typeof pirkejas.telefonas === "string" ? pirkejas.telefonas.trim() : "",
      adresas:
        typeof pirkejas.adresas === "string" ? pirkejas.adresas.trim() : "",
      kurjeris:
        typeof pirkejas.kurjeris === "string" ? pirkejas.kurjeris.trim() : "",
      pristatymoKaina,
      bendraSuma,
      busena: "Laukiama išsiuntimo",
      sekimoKodas: "",
      data: new Date(),
    };

    await product.save();
    return res.json({ success: true, product });
  } catch {
    return res
      .status(500)
      .json({ message: "Serverio klaida atliekant pirkimą" });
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

    product.uzsakymas = {
      ...(product.uzsakymas
        ? product.uzsakymas.toObject?.() || product.uzsakymas
        : {}),
      busena: "Išsiųsta",
      sekimoKodas,
    };

    await product.save();
    return res.json({ success: true, product });
  } catch {
    return res
      .status(500)
      .json({ message: "Nepavyko atnaujinti siuntos būsenos" });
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
