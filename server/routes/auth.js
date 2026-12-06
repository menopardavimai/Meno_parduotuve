import express from "express";
import bcrypt from "bcryptjs";
import multer from "multer";
import UserModel from "../models/UserModel.js";
import { uploadBufferToCloudinary } from "../utils/cloudinary.js";

const router = express.Router();
const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE, files: 1 },
  fileFilter: (req, file, cb) => {
    if (ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Leidžiami tik JPG, PNG, WEBP arba GIF paveikslėliai."));
    }
  },
});

const uploadProfileImage = (req, res, next) => {
  upload.single("profileImage")(req, res, (err) => {
    if (err) {
      return res.status(400).json({
        success: false,
        message: err.message || "Nepavyko įkelti profilio nuotraukos.",
      });
    }
    return next();
  });
};

const parseGenres = (zanrai) => {
  if (!zanrai) return [];
  if (Array.isArray(zanrai)) {
    return zanrai.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof zanrai === "string") {
    try {
      const parsed = JSON.parse(zanrai);
      if (Array.isArray(parsed)) {
        return parsed.map((item) => String(item).trim()).filter(Boolean);
      }
      return parsed ? [String(parsed).trim()] : [];
    } catch {
      return zanrai.trim() ? [zanrai.trim()] : [];
    }
  }
  return [];
};

router.post("/register", uploadProfileImage, async (req, res) => {
  try {
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    const email =
      typeof req.body?.email === "string"
        ? req.body.email.trim().toLowerCase()
        : "";
    const password =
      typeof req.body?.password === "string" ? req.body.password : "";
    const telefonas =
      typeof req.body?.telefonas === "string" ? req.body.telefonas.trim() : "";
    const aprasymas =
      typeof req.body?.aprasymas === "string" ? req.body.aprasymas.trim() : "";

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "Visi privalomi laukai turi būti užpildyti",
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: "Slaptažodis turi būti bent 6 simbolių ilgio",
      });
    }

    const existingUser = await UserModel.findOne({ email });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: "Toks el. paštas jau užregistruotas",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const parsedZanrai = parseGenres(req.body?.zanrai);

    let profileImageUrl = `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(
      name,
    )}`;

    if (req.file?.buffer) {
      const uploaded = await uploadBufferToCloudinary(
        req.file.buffer,
        "meno-erdve/profiliai",
      );
      if (uploaded?.secure_url) {
        profileImageUrl = uploaded.secure_url;
      }
    }

    const newUser = new UserModel({
      name,
      email,
      password: hashedPassword,
      profileImage: profileImageUrl,
      telefonas,
      zanrai: parsedZanrai,
      aprasymas,
    });

    await newUser.save();

    return res.status(201).json({
      success: true,
      message: "Registracija sėkminga!",
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(400).json({
        success: false,
        message: "Toks el. paštas jau užregistruotas",
      });
    }
    console.error("Registracijos klaida:", error);
    return res.status(500).json({
      success: false,
      message: "Serverio klaida registruojantis",
    });
  }
});

export { router as authRoutes };
