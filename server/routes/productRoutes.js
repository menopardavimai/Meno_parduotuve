import express from "express";
import ProductModel from "../models/ProductModel.js";
import UserModel from "../models/UserModel.js";
import { protect } from "../middleware/authMiddleware.js";
import { uploadBufferToCloudinary } from "../utils/cloudinary.js";
import multer from "multer";

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
});

const isOwner = (product, user) => {
  if (!product || !user) return false;
  if (product.autoriusId && String(product.autoriusId) === String(user._id)) {
    return true;
  }
  return product.autorius?.toLowerCase() === user.name?.toLowerCase();
};

router.get("/", async (req, res) => {
  try {
    const produktai = await ProductModel.find();
    res.json(produktai);
  } catch (error) {
    res.status(500).json({ message: "Nepavyko gauti produktų" });
  }
});

router.post("/", protect, upload.array("nuotraukos", 3), async (req, res) => {
  try {
    const {
      pavadinimas,
      kaina,
      kategorija,
      matmenys,
      metai,
      aprasas,
      virselioIndeksas,
    } = req.body;

    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ message: "Būtina įkelti nuotrauką" });
    }

    const user = await UserModel.findById(req.userId);
    if (!user) {
      return res.status(404).json({ message: "Naudotojas nerastas" });
    }

    const uploadedResults = await Promise.all(
      req.files.map((file) =>
        uploadBufferToCloudinary(file.buffer, "meno-erdve/kuriniai"),
      ),
    );
    let nuotraukuNuorodos = uploadedResults.map((resObj) => resObj.secure_url);

    const pasirinktasIdx = Number(virselioIndeksas) || 0;
    if (pasirinktasIdx > 0 && pasirinktasIdx < nuotraukuNuorodos.length) {
      const virselioFoto = nuotraukuNuorodos.splice(pasirinktasIdx, 1)[0];
      nuotraukuNuorodos.unshift(virselioFoto);
    }

    const naujaPreke = new ProductModel({
      id: Date.now(),
      pavadinimas,
      kaina: Number(kaina),
      autorius: user.name,
      autoriusId: user._id,
      kategorija,
      matmenys: matmenys || "",
      metai: metai ? Number(metai) : undefined,
      aprasas,
      nuotraukos: nuotraukuNuorodos,
    });

    await naujaPreke.save();
    res.status(201).json({ success: true, preke: naujaPreke });
  } catch (error) {
    console.error("Kūrinio įkėlimo klaida:", error);
    res.status(500).json({ message: "Serverio klaida įkeliant" });
  }
});

router.put("/:id", protect, upload.array("nuotraukos", 3), async (req, res) => {
  try {
    const product = await ProductModel.findOne({ id: Number(req.params.id) });
    const user = await UserModel.findById(req.userId);

    if (!product) return res.status(404).json({ message: "Kūrinys nerastas" });
    if (!isOwner(product, user)) {
      return res.status(403).json({ message: "Ne jūsų kūrinys" });
    }

    const {
      pavadinimas,
      kaina,
      aprasas,
      kategorija,
      matmenys,
      metai,
      esamosNuotraukos,
      virselioIndeksas,
    } = req.body;

    let galutinesNuorodos = [];
    if (esamosNuotraukos) {
      galutinesNuorodos =
        typeof esamosNuotraukos === "string"
          ? [esamosNuotraukos]
          : esamosNuotraukos;
    }

    if (req.files && req.files.length > 0) {
      const uploadedResults = await Promise.all(
        req.files.map((file) =>
          uploadBufferToCloudinary(file.buffer, "meno-erdve/kuriniai"),
        ),
      );
      const naujosNuorodos = uploadedResults.map((resObj) => resObj.secure_url);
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

    const pasirinktasIdx = Number(virselioIndeksas) || 0;
    if (pasirinktasIdx > 0 && pasirinktasIdx < galutinesNuorodos.length) {
      const virselioFoto = galutinesNuorodos.splice(pasirinktasIdx, 1)[0];
      galutinesNuorodos.unshift(virselioFoto);
    }

    const updatedProduct = await ProductModel.findOneAndUpdate(
      { id: Number(req.params.id) },
      {
        pavadinimas,
        kaina: Number(kaina),
        aprasas,
        kategorija,
        matmenys: matmenys !== undefined ? matmenys : product.matmenys,
        metai: metai ? Number(metai) : product.metai,
        autoriusId: product.autoriusId || user._id,
        nuotraukos: galutinesNuorodos,
      },
      { new: true },
    );

    res.json({ success: true, product: updatedProduct });
  } catch (error) {
    console.error("Kūrinio atnaujinimo klaida:", error);
    res.status(500).json({ message: "Nepavyko atnaujinti kūrinio" });
  }
});

router.patch("/:id/pirkti", async (req, res) => {
  try {
    const product = await ProductModel.findOne({ id: Number(req.params.id) });
    if (!product) {
      return res.status(404).json({ message: "Kūrinys nerastas" });
    }
    if (product.isParduotas) {
      return res.status(400).json({ message: "Šis kūrinys jau parduotas" });
    }

    const { pirkejas } = req.body;

    product.isParduotas = true;
    product.uzsakymas = {
      pirkejoVardas: pirkejas?.vardas || "",
      elPastas: pirkejas?.elPastas || "",
      telefonas: pirkejas?.telefonas || "",
      adresas: pirkejas?.adresas || "",
      kurjeris: pirkejas?.kurjeris || "",
      pristatymoKaina: Number(pirkejas?.pristatymoKaina) || 0,
      bendraSuma: Number(pirkejas?.bendraSuma) || product.kaina,
      busena: "Laukiama išsiuntimo",
      sekimoKodas: "",
      data: new Date(),
    };

    await product.save();
    res.json({ success: true, product });
  } catch (error) {
    res.status(500).json({ message: "Serverio klaida atliekant pirkimą" });
  }
});

router.patch("/:id/issiusta", protect, async (req, res) => {
  try {
    const product = await ProductModel.findOne({ id: Number(req.params.id) });
    const user = await UserModel.findById(req.userId);

    if (!product) {
      return res.status(404).json({ message: "Kūrinys nerastas" });
    }
    if (!isOwner(product, user)) {
      return res.status(403).json({ message: "Ne jūsų kūrinys" });
    }

    product.uzsakymas.busena = "Išsiųsta";
    product.uzsakymas.sekimoKodas = req.body.sekimoKodas || "";

    await product.save();
    res.json({ success: true, product });
  } catch (error) {
    res.status(500).json({ message: "Nepavyko atnaujinti siuntos būsenos" });
  }
});

router.delete("/:id", protect, async (req, res) => {
  try {
    const product = await ProductModel.findOne({ id: Number(req.params.id) });
    const user = await UserModel.findById(req.userId);
    if (!product) {
      return res.status(404).json({ message: "Kūrinys nerastas" });
    }
    if (!isOwner(product, user)) {
      return res.status(403).json({ message: "Ne jūsų kūrinys" });
    }

    await ProductModel.findOneAndDelete({ id: Number(req.params.id) });
    res.json({ success: true, message: "Pašalinta" });
  } catch (error) {
    res.status(500).json({ message: "Nepavyko ištrinti" });
  }
});

export default router;
