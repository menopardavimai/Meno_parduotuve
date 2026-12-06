import express from "express";
import fs from "fs";
import bcrypt from "bcryptjs";
import multer from "multer";
import path from "path";
import UserModel from "../models/UserModel.js";

const router = express.Router();
const UPLOAD_DIR = "uploads";
const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOAD_DIR);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || "").toLowerCase();
    const safeExt = ext && ext.length <= 8 ? ext : ".jpg";
    cb(null, `${Date.now()}-${Math.round(Math.random() * 1e9)}${safeExt}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: MAX_FILE_SIZE },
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
    const noriSavaitesMenininko =
      req.body?.noriSavaitesMenininko === true ||
      req.body?.noriSavaitesMenininko === "true";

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

    const profileImageUrl = req.file
      ? `/uploads/${req.file.filename}`
      : `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(name)}`;

    const newUser = new UserModel({
      name,
      email,
      password: hashedPassword,
      profileImage: profileImageUrl,
      telefonas,
      zanrai: parsedZanrai,
      aprasymas,
      noriSavaitesMenininko,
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
