import mongoose from "mongoose";

const productSchema = new mongoose.Schema({
  id: { type: Number, required: true, unique: true },
  pavadinimas: { type: String, required: true },
  kaina: { type: Number, required: true },
  autorius: { type: String, required: true },
  autoriusId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  kategorija: { type: String, required: true },
  matmenys: { type: String, default: "" },
  metai: { type: Number },
  aprasas: { type: String, required: true },
  nuotraukos: { type: [String], required: true },
  isParduotas: { type: Boolean, default: false },
  uzsakymas: {
    pirkejoVardas: { type: String, default: "" },
    elPastas: { type: String, default: "" },
    telefonas: { type: String, default: "" },
    adresas: { type: String, default: "" },
    kurjeris: { type: String, default: "" },
    pristatymoKaina: { type: Number, default: 0 },
    bendraSuma: { type: Number, default: 0 },
    busena: { type: String, default: "Laukiama išsiuntimo" },
    sekimoKodas: { type: String, default: "" },
    data: { type: Date },
  },
});

const ProductModel = mongoose.model("Product", productSchema);
export default ProductModel;
