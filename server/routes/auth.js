import express from "express";
import bcrypt from "bcryptjs";
import multer from "multer";
import path from "path";
import UserModel from "../models/UserModel.js";

const router = express.Router();

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, "uploads/");
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + path.extname(file.originalname));
  },
});

const upload = multer({ storage });

router.post("/register", upload.single("profileImage"), async (req, res) => {
  try {
    const {
      name,
      email,
      password,
      telefonas,
      zanrai,
      aprasymas,
      noriSavaitesMenininko,
    } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "Visi privalomi laukai turi būti užpildyti",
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

    let parsedZanrai = [];
    if (zanrai) {
      try {
        parsedZanrai = typeof zanrai === "string" ? JSON.parse(zanrai) : zanrai;
      } catch {
        parsedZanrai = [zanrai];
      }
    }

    const profileImageUrl = req.file
      ? `http://localhost:5000/uploads/${req.file.filename}`
      : `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(name)}`;

    const newUser = new UserModel({
      name,
      email,
      password: hashedPassword,
      profileImage: profileImageUrl,
      telefonas: telefonas || "",
      zanrai: parsedZanrai,
      aprasymas: aprasymas || "",
      noriSavaitesMenininko:
        noriSavaitesMenininko === true || noriSavaitesMenininko === "true",
    });

    await newUser.save();

    return res.status(201).json({
      success: true,
      message: "Registracija sėkminga!",
    });
  } catch (error) {
    console.error("Registracijos klaida:", error);
    return res.status(500).json({
      success: false,
      message: "Serverio klaida registruojantis",
    });
  }
});

export { router as authRoutes };
