import express from "express";
import multer from "multer";
import Stripe from "stripe";
import UserModel from "../models/UserModel.js";
import ProductModel from "../models/ProductModel.js";
import { protect } from "../middleware/authMiddleware.js";
import { uploadBufferToCloudinary } from "../utils/cloudinary.js";

const router = express.Router();
const MAX_AVATAR_SIZE = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

const PROFILE_PROMO_PLANS = {
  7: 5,
  14: 9,
};

const getStripeClient = () => {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) return null;
  return new Stripe(secretKey);
};

const getFrontendUrl = () => {
  const raw = process.env.FRONTEND_URL || "http://localhost:5173";
  return raw.replace(/\/+$/, "");
};

const serializeUser = (user) => ({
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
});

const escapeRegExp = (value = "") =>
  String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_AVATAR_SIZE, files: 1 },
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

router.get("/", async (req, res) => {
  try {
    const users = await UserModel.find({}).select("-password");
    return res.json(users);
  } catch {
    return res.status(500).json({ message: "Klaida gaunant vartotojus" });
  }
});

router.get("/search", async (req, res) => {
  try {
    const rawName =
      typeof req.query?.vardas === "string" ? req.query.vardas.trim() : "";
    if (!rawName) {
      return res.status(400).json({ message: "Nenurodytas vardas" });
    }

    const safePattern = new RegExp(`^${escapeRegExp(rawName)}$`, "i");
    const user = await UserModel.findOne({ name: safePattern }).select(
      "-password",
    );

    if (!user) {
      return res.status(404).json({ message: "Autorius nerastas" });
    }

    return res.json({
      id: user._id,
      vardas: user.name,
      elPastas: user.email,
      telefonas: user.telefonas || "",
      zanrai: user.zanrai || [],
      aprasymas: user.aprasymas || "",
      nuotrauka: user.profileImage,
      iskeltasIki: user.iskeltasIki || null,
    });
  } catch {
    return res
      .status(500)
      .json({ message: "Serverio klaida ieškant autoriaus" });
  }
});

router.post("/:id/stripe/onboard", protect, async (req, res) => {
  try {
    if (String(req.userId) !== String(req.params.id)) {
      return res.status(403).json({
        success: false,
        message: "Galite prijungti tik savo Stripe paskyrą",
      });
    }

    const stripe = getStripeClient();
    if (!stripe) {
      return res.status(500).json({
        success: false,
        message: "Serverio konfigūracijoje trūksta STRIPE_SECRET_KEY",
      });
    }

    const user = await UserModel.findById(req.params.id);
    if (!user) {
      return res
        .status(404)
        .json({ success: false, message: "Vartotojas nerastas" });
    }

    let accountId = user.stripeAccountId;
    if (!accountId) {
      const account = await stripe.accounts.create({
        type: "express",
        country: "LT",
        email: user.email,
        capabilities: {
          transfers: { requested: true },
        },
        business_profile: {
          name: user.name,
        },
        metadata: {
          userId: String(user._id),
        },
      });
      accountId = account.id;
      user.stripeAccountId = accountId;
      user.stripeOnboardingComplete = Boolean(
        account.details_submitted && account.payouts_enabled,
      );
      await user.save();
    }

    const frontendUrl = getFrontendUrl();
    const accountLink = await stripe.accountLinks.create({
      account: accountId,
      refresh_url: `${frontendUrl}/profilis?stripe=refresh`,
      return_url: `${frontendUrl}/profilis?stripe=return`,
      type: "account_onboarding",
    });

    return res.json({
      success: true,
      url: accountLink.url,
      stripeAccountId: accountId,
      user: serializeUser(user),
    });
  } catch (error) {
    console.error("Stripe Connect onboarding klaida:", error);
    return res.status(500).json({
      success: false,
      message: error?.message || "Nepavyko sukurti Stripe Connect nuorodos",
    });
  }
});

router.get("/:id/stripe/status", protect, async (req, res) => {
  try {
    if (String(req.userId) !== String(req.params.id)) {
      return res.status(403).json({
        success: false,
        message: "Neturite teisės peržiūrėti šios paskyros būsenos",
      });
    }

    const user = await UserModel.findById(req.params.id);
    if (!user) {
      return res
        .status(404)
        .json({ success: false, message: "Vartotojas nerastas" });
    }

    if (!user.stripeAccountId) {
      return res.json({
        success: true,
        stripeAccountId: "",
        stripeOnboardingComplete: false,
        user: serializeUser(user),
      });
    }

    const stripe = getStripeClient();
    if (!stripe) {
      return res.status(500).json({
        success: false,
        message: "Serverio konfigūracijoje trūksta STRIPE_SECRET_KEY",
      });
    }

    const account = await stripe.accounts.retrieve(user.stripeAccountId);
    const isComplete = Boolean(
      account.details_submitted && account.capabilities?.transfers === "active",
    );

    if (user.stripeOnboardingComplete !== isComplete) {
      user.stripeOnboardingComplete = isComplete;
      await user.save();
    }

    return res.json({
      success: true,
      stripeAccountId: user.stripeAccountId,
      stripeOnboardingComplete: isComplete,
      detailsSubmitted: Boolean(account.details_submitted),
      payoutsEnabled: Boolean(account.payouts_enabled),
      user: serializeUser(user),
    });
  } catch (error) {
    console.error("Stripe paskyros būsenos klaida:", error);
    return res.status(500).json({
      success: false,
      message: "Nepavyko patikrinti Stripe paskyros būsenos",
    });
  }
});

router.patch("/:id/iskelti", protect, async (req, res) => {
  try {
    if (String(req.userId) !== String(req.params.id)) {
      return res
        .status(403)
        .json({ success: false, message: "Galite iškelti tik savo profilį" });
    }

    const dienos = Number(req.body?.dienos);
    if (!Object.prototype.hasOwnProperty.call(PROFILE_PROMO_PLANS, dienos)) {
      return res.status(400).json({
        success: false,
        message: "Pasirinkite galiojantį iškėlimo laikotarpį (7 arba 14 d.)",
      });
    }

    const user = await UserModel.findById(req.params.id);
    if (!user) {
      return res
        .status(404)
        .json({ success: false, message: "Vartotojas nerastas" });
    }

    const now = new Date();
    const baseDate =
      user.iskeltasIki && new Date(user.iskeltasIki) > now
        ? new Date(user.iskeltasIki)
        : now;

    user.iskeltasIki = new Date(
      baseDate.getTime() + dienos * 24 * 60 * 60 * 1000,
    );
    await user.save();

    return res.json({
      success: true,
      message: `Profilis sėkmingai iškeltas ${dienos} d. (${PROFILE_PROMO_PLANS[dienos]} € simuliuotas mokėjimas)`,
      iskeltasIki: user.iskeltasIki,
      user: serializeUser(user),
    });
  } catch {
    return res.status(500).json({
      success: false,
      message: "Nepavyko aktyvuoti profilio iškėlimo",
    });
  }
});

router.put("/:id", protect, uploadProfileImage, async (req, res) => {
  try {
    if (String(req.userId) !== String(req.params.id)) {
      return res
        .status(403)
        .json({ success: false, message: "Galite redaguoti tik savo profilį" });
    }

    const user = await UserModel.findById(req.params.id);
    if (!user) {
      return res
        .status(404)
        .json({ success: false, message: "Vartotojas nerastas" });
    }

    const senasVardas = user.name;
    const nextName =
      typeof req.body?.name === "string" ? req.body.name.trim() : "";
    const nextEmail =
      typeof req.body?.email === "string"
        ? req.body.email.trim().toLowerCase()
        : "";

    if (nextEmail && nextEmail !== user.email) {
      const emailTaken = await UserModel.findOne({
        email: nextEmail,
        _id: { $ne: user._id },
      });
      if (emailTaken) {
        return res.status(400).json({
          success: false,
          message: "Šis el. paštas jau naudojamas kito vartotojo",
        });
      }
      user.email = nextEmail;
    }

    if (nextName) {
      user.name = nextName;
    }

    if (req.body?.telefonas !== undefined) {
      user.telefonas =
        typeof req.body.telefonas === "string" ? req.body.telefonas.trim() : "";
    }

    if (req.body?.siuntejoMiestas !== undefined) {
      user.siuntejoMiestas =
        typeof req.body.siuntejoMiestas === "string"
          ? req.body.siuntejoMiestas.trim()
          : "";
    }

    if (req.body?.siuntejoAdresas !== undefined) {
      user.siuntejoAdresas =
        typeof req.body.siuntejoAdresas === "string"
          ? req.body.siuntejoAdresas.trim()
          : "";
    }

    if (req.body?.siuntejoPastoKodas !== undefined) {
      user.siuntejoPastoKodas =
        typeof req.body.siuntejoPastoKodas === "string"
          ? req.body.siuntejoPastoKodas.trim()
          : "";
    }

    if (req.body?.aprasymas !== undefined) {
      user.aprasymas =
        typeof req.body.aprasymas === "string" ? req.body.aprasymas.trim() : "";
    }

    if (req.body?.zanrai !== undefined) {
      user.zanrai = parseGenres(req.body.zanrai);
    }

    if (req.file) {
      const uploaded = await uploadBufferToCloudinary(
        req.file.buffer,
        "meno-erdve/profiliai",
      );
      if (uploaded?.secure_url) {
        user.profileImage = uploaded.secure_url;
      }
    }

    await user.save();

    if (nextName && nextName !== senasVardas) {
      const oldNamePattern = new RegExp(`^${escapeRegExp(senasVardas)}$`, "i");
      await ProductModel.updateMany(
        {
          $or: [{ autoriusId: user._id }, { autorius: oldNamePattern }],
        },
        { $set: { autorius: user.name, autoriusId: user._id } },
      );
    }

    return res.json({
      success: true,
      user: serializeUser(user),
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(400).json({
        success: false,
        message: "Šis el. paštas jau naudojamas kito vartotojo",
      });
    }
    console.error("Profilio atnaujinimo klaida:", error);
    return res
      .status(500)
      .json({ success: false, message: "Nepavyko atnaujinti profilio" });
  }
});

export default router;
