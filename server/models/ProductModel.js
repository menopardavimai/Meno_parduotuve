import mongoose from "mongoose";

const messageSchema = new mongoose.Schema(
  {
    siuntejoId: { type: String, default: "" },
    siuntejoVardas: { type: String, trim: true, default: "Sistema" },
    tipas: { type: String, enum: ["user", "system"], default: "user" },
    tekstas: { type: String, required: true, trim: true },
    data: { type: Date, default: Date.now },
  },
  { _id: true },
);

const orderSchema = new mongoose.Schema(
  {
    pirkejoVardas: { type: String, trim: true, default: "" },
    elPastas: { type: String, trim: true, lowercase: true, default: "" },
    telefonas: { type: String, trim: true, default: "" },
    adresas: { type: String, trim: true, default: "" },
    kurjeris: { type: String, trim: true, default: "" },
    kurjerioKodas: { type: String, trim: true, default: "" },
    pastomatoId: { type: String, trim: true, default: "" },
    pastomatoPavadinimas: { type: String, trim: true, default: "" },
    pristatymoKaina: { type: Number, min: 0, default: 0 },
    pirkejoApsaugosMokestis: { type: Number, min: 0, default: 0 },
    pardavejoSuma: { type: Number, min: 0, default: 0 },
    bendraSuma: { type: Number, min: 0, default: 0 },
    busena: { type: String, trim: true, default: "Laukiama išsiuntimo" },
    sekimoKodas: { type: String, trim: true, default: "" },
    issiuntimoData: { type: Date, default: null },
    gavimoData: { type: Date, default: null },
    gincasAktyvus: { type: Boolean, default: false },
    gincoPriezastis: { type: String, trim: true, default: "" },
    gincoData: { type: Date, default: null },
    automatiskaiIsmoketa: { type: Boolean, default: false },
    swotzyShipmentId: { type: String, trim: true, default: "" },
    lipdukoUrl: { type: String, trim: true, default: "" },
    stripeSessionId: { type: String, trim: true, default: "" },
    stripePaymentIntentId: { type: String, trim: true, default: "" },
    stripeTransferGroup: { type: String, trim: true, default: "" },
    stripeTransferId: { type: String, trim: true, default: "" },
    zinutes: { type: [messageSchema], default: [] },
    data: { type: Date },
  },
  { _id: false },
);

const productSchema = new mongoose.Schema(
  {
    id: { type: Number, required: true, unique: true, min: 1 },
    pavadinimas: { type: String, required: true, trim: true },
    kaina: { type: Number, required: true, min: 0 },
    autorius: { type: String, required: true, trim: true },
    autoriusId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    kategorija: { type: String, required: true, trim: true },
    matmenys: { type: String, trim: true, default: "" },
    metai: { type: Number },
    aprasas: { type: String, required: true, trim: true },
    nuotraukos: {
      type: [String],
      required: true,
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: "Reikalinga bent viena nuotrauka.",
      },
    },
    isParduotas: { type: Boolean, default: false },
    iskeltasIki: { type: Date, default: null },
    uzsakymas: {
      type: orderSchema,
      default: () => ({}),
    },
  },
  {
    timestamps: true,
  },
);

const ProductModel = mongoose.model("Product", productSchema);
export default ProductModel;
