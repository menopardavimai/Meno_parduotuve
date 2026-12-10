import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import mongoose from "mongoose";
import fs from "fs";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { authRoutes } from "./routes/auth.js";
import productRoutes from "./routes/productRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import UserModel from "./models/UserModel.js";
import shippingRoutes from "./routes/shippingRoutes.js";
dotenv.config();
app.use("/api/shipping", shippingRoutes);
fs.mkdirSync("uploads", { recursive: true });

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || "super_slaptas";
app.use("/api/shipping", shippingRoutes);

app.use(cors());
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
        zanrai: user.zanrai || [],
        aprasymas: user.aprasymas || "",
        iskeltasIki: user.iskeltasIki || null,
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
