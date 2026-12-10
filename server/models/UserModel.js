import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    password: {
      type: String,
      required: true,
    },
    profileImage: {
      type: String,
      trim: true,
      default: "",
    },
    telefonas: {
      type: String,
      trim: true,
      default: "",
    },
    siuntejoMiestas: {
      type: String,
      trim: true,
      default: "",
    },
    siuntejoAdresas: {
      type: String,
      trim: true,
      default: "",
    },
    siuntejoPastoKodas: {
      type: String,
      trim: true,
      default: "",
    },
    zanrai: {
      type: [String],
      default: [],
      set: (arr) =>
        Array.isArray(arr)
          ? [...new Set(arr.map((g) => String(g).trim()).filter(Boolean))]
          : [],
    },
    aprasymas: {
      type: String,
      trim: true,
      default: "",
    },
    iskeltasIki: {
      type: Date,
      default: null,
    },
    stripeAccountId: {
      type: String,
      trim: true,
      default: "",
    },
    stripeOnboardingComplete: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true },
);

const UserModel = mongoose.model("User", userSchema);
export default UserModel;
