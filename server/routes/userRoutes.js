import express from "express";
import multer from "multer";
import UserModel from "../models/UserModel.js";
import ProductModel from "../models/ProductModel.js";
import { protect } from "../middleware/authMiddleware.js";
import { uploadBufferToCloudinary } from "../utils/cloudinary.js";

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

router.get("/", async (req, res) => {
  try {
    const users = await UserModel.find({}).select("-password");
    res.json(users);
  } catch (error) {
    res.status(500).json({ message: "Klaida gaunant vartotojus" });
  }
});

router.get("/search", async (req, res) => {
  try {
    const { vardas } = req.query;
    if (!vardas) {
      return res.status(400).json({ message: "Nenurodytas vardas" });
    }

    const user = await UserModel.findOne({
      name: { $regex: new RegExp(`^${vardas}$`, "i") },
    }).select("-password");

    if (!user) {
      return res.status(404).json({ message: "Autorius nerastas" });
    }

    res.json({
      id: user._id,
      vardas: user.name,
      elPastas: user.email,
      telefonas: user.telefonas || "",
      zanrai: user.zanrai || [],
      aprasymas: user.aprasymas || "",
      nuotrauka: user.profileImage,
      noriSavaitesMenininko: user.noriSavaitesMenininko || false,
    });
  } catch (error) {
    res.status(500).json({ message: "Serverio klaida ieškant autoriaus" });
  }
});

router.put("/:id", protect, upload.single("profileImage"), async (req, res) => {
  try {
    if (String(req.userId) !== String(req.params.id)) {
      return res
        .status(403)
        .json({ success: false, message: "Galite redaguoti tik savo profilį" });
    }

    const { name, email, telefonas, zanrai, aprasymas, noriSavaitesMenininko } =
      req.body;

    const user = await UserModel.findById(req.params.id);
    if (!user) {
      return res
        .status(404)
        .json({ success: false, message: "Vartotojas nerastas" });
    }

    const senasVardas = user.name;

    if (email && email !== user.email) {
      const emailTaken = await UserModel.findOne({ email });
      if (emailTaken) {
        return res.status(400).json({
          success: false,
          message: "Šis el. paštas jau naudojamas kito vartotojo",
        });
      }
      user.email = email;
    }

    if (name) user.name = name;
    if (telefonas !== undefined) user.telefonas = telefonas;
    if (aprasymas !== undefined) user.aprasymas = aprasymas;

    if (noriSavaitesMenininko !== undefined) {
      user.noriSavaitesMenininko =
        noriSavaitesMenininko === true || noriSavaitesMenininko === "true";
    }

    if (zanrai !== undefined) {
      try {
        user.zanrai = typeof zanrai === "string" ? JSON.parse(zanrai) : zanrai;
      } catch {
        user.zanrai = [zanrai];
      }
    }

    if (req.file) {
      const uploaded = await uploadBufferToCloudinary(
        req.file.buffer,
        "meno-erdve/profiliai",
      );
      user.profileImage = uploaded.secure_url;
    }

    await user.save();

    if (name && name !== senasVardas) {
      await ProductModel.updateMany(
        {
          $or: [
            { autoriusId: user._id },
            { autorius: new RegExp(`^${senasVardas}$`, "i") },
          ],
        },
        { $set: { autorius: user.name, autoriusId: user._id } },
      );
    }

    res.json({
      success: true,
      user: {
        id: user._id,
        vardas: user.name,
        email: user.email,
        profileImage: user.profileImage,
        telefonas: user.telefonas || "",
        zanrai: user.zanrai || [],
        aprasymas: user.aprasymas || "",
        noriSavaitesMenininko: user.noriSavaitesMenininko || false,
      },
    });
  } catch (error) {
    console.error("Profilio atnaujinimo klaida:", error);
    res
      .status(500)
      .json({ success: false, message: "Nepavyko atnaujinti profilio" });
  }
});

export default router;
