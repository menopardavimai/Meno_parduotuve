import Stripe from "stripe";
import ProductModel from "../models/ProductModel.js";
import UserModel from "../models/UserModel.js";

const roundMoney = (num) => Number((Number(num) || 0).toFixed(2));
let isJobRunning = false;

export const runAutoReleasePayouts = async () => {
  if (isJobRunning) return;
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) return;

  isJobRunning = true;
  try {
    const releaseDays = Math.max(
      1,
      Number(process.env.AUTO_RELEASE_DAYS) || 10,
    );
    const cutoffDate = new Date(Date.now() - releaseDays * 24 * 60 * 60 * 1000);

    const eligibleProducts = await ProductModel.find({
      isParduotas: true,
      "uzsakymas.busena": "Išsiųsta",
      "uzsakymas.gincasAktyvus": { $ne: true },
      "uzsakymas.stripeTransferId": { $in: ["", null] },
      "uzsakymas.issiuntimoData": { $ne: null, $lte: cutoffDate },
    });

    if (eligibleProducts.length === 0) return;

    const stripe = new Stripe(secretKey);

    for (const product of eligibleProducts) {
      try {
        const seller = product.autoriusId
          ? await UserModel.findById(product.autoriusId)
          : await UserModel.findOne({ name: product.autorius });

        if (!seller || !seller.stripeAccountId) {
          continue;
        }

        const payoutAmountEur = roundMoney(
          product.uzsakymas.pardavejoSuma ?? product.kaina,
        );
        const amountCents = Math.round(payoutAmountEur * 100);

        let transferId = "";
        if (amountCents > 0) {
          const transferParams = {
            amount: amountCents,
            currency: "eur",
            destination: seller.stripeAccountId,
            description: `Automatinis išmokėjimas už užsakymą #${product.id} (${product.pavadinimas})`,
          };
          if (product.uzsakymas.stripeTransferGroup) {
            transferParams.transfer_group =
              product.uzsakymas.stripeTransferGroup;
          }

          const transfer = await stripe.transfers.create(transferParams);
          transferId = transfer.id;
        }

        const currentOrder =
          product.uzsakymas.toObject?.() || product.uzsakymas;
        const existingMessages = Array.isArray(currentOrder.zinutes)
          ? [...currentOrder.zinutes]
          : [];
        const now = new Date();

        existingMessages.push({
          siuntejoId: "",
          siuntejoVardas: "Sistema",
          tipas: "system",
          tekstas: `Praėjo ${releaseDays} d. nuo siuntos išsiuntimo ir pretenzijų nebuvo pateikta – užsakymas automatiškai užbaigtas, o lėšos pervestos menininkui.`,
          data: now,
        });

        product.uzsakymas = {
          ...currentOrder,
          busena: "Gauta (Automatiškai išmokėta)",
          gavimoData: now,
          automatiskaiIsmoketa: true,
          stripeTransferId: transferId,
          zinutes: existingMessages,
        };

        await product.save();

        console.log(
          `Auto-release: užsakymas #${product.id} išmokėtas menininkui (${transferId}).`,
        );
      } catch (itemErr) {
        console.error(
          `Auto-release klaida užsakymui #${product.id}:`,
          itemErr.message,
        );
      }
    }
  } finally {
    isJobRunning = false;
  }
};

export const startAutoReleaseScheduler = () => {
  setTimeout(() => {
    runAutoReleasePayouts();
  }, 15 * 1000);

  const SIX_HOURS_MS = 6 * 60 * 60 * 1000;
  setInterval(() => {
    runAutoReleasePayouts();
  }, SIX_HOURS_MS);
};
