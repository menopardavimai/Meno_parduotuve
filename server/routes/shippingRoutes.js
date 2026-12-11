import express from "express";
import ProductModel from "../models/ProductModel.js";
import UserModel from "../models/UserModel.js";
import { protect } from "../middleware/authMiddleware.js";
import { sendOrderShippedBuyerEmail } from "../utils/mailer.js";

const router = express.Router();

const SWOTZY_BASE_URL = "https://api.swotzy.com/v1";

const FALLBACK_PARCELSHOPS = [
  {
    id: "omniva_vln_1",
    carrier: "omniva",
    city: "Vilnius",
    name: "Omniva Vilniaus Akropolio paštomatas",
    address: "Ozo g. 25, Vilnius",
    postalCode: "07150",
  },
  {
    id: "omniva_vln_2",
    carrier: "omniva",
    city: "Vilnius",
    name: "Omniva Vilniaus Ozo g. LIDL paštomatas",
    address: "Ozo g. 18, Vilnius",
    postalCode: "07151",
  },
  {
    id: "omniva_vln_3",
    carrier: "omniva",
    city: "Vilnius",
    name: "Omniva Vilniaus Gedimino pr. 9 paštomatas",
    address: "Gedimino pr. 9, Vilnius",
    postalCode: "01103",
  },
  {
    id: "omniva_kns_1",
    carrier: "omniva",
    city: "Kaunas",
    name: "Omniva Kauno Akropolio paštomatas",
    address: "Karaliaus Mindaugo pr. 49, Kaunas",
    postalCode: "44333",
  },
  {
    id: "omniva_kns_2",
    carrier: "omniva",
    city: "Kaunas",
    name: "Omniva Kauno Megos paštomatas",
    address: "Islandijos pl. 32, Kaunas",
    postalCode: "47446",
  },
  {
    id: "omniva_kns_3",
    carrier: "omniva",
    city: "Kaunas",
    name: "Omniva Kauno Šilainių RIMI paštomatas",
    address: "Žemaičių pl. 23, Kaunas",
    postalCode: "48252",
  },
  {
    id: "omniva_klp_1",
    carrier: "omniva",
    city: "Klaipėda",
    name: "Omniva Klaipėdos Akropolio paštomatas",
    address: "Taikos pr. 61, Klaipėda",
    postalCode: "91182",
  },
  {
    id: "omniva_klp_2",
    carrier: "omniva",
    city: "Klaipėda",
    name: "Omniva Klaipėdos BIG paštomatas",
    address: "Taikos pr. 139, Klaipėda",
    postalCode: "94284",
  },
  {
    id: "omniva_sia_1",
    carrier: "omniva",
    city: "Šiauliai",
    name: "Omniva Šiaulių Akropolio paštomatas",
    address: "Aido g. 8, Šiauliai",
    postalCode: "78322",
  },
  {
    id: "omniva_pnv_1",
    carrier: "omniva",
    city: "Panevėžys",
    name: "Omniva Panevėžio RYO paštomatas",
    address: "Savitiškio g. 61, Panevėžys",
    postalCode: "37366",
  },

  {
    id: "dpd_vln_1",
    carrier: "dpd_pickup",
    city: "Vilnius",
    name: "DPD Pickup Vilniaus Panorama",
    address: "Saltoniškių g. 9, Vilnius",
    postalCode: "08105",
  },
  {
    id: "dpd_vln_2",
    carrier: "dpd_pickup",
    city: "Vilnius",
    name: "DPD Pickup Vilniaus Nordika",
    address: "Vikingų g. 3, Vilnius",
    postalCode: "02182",
  },
  {
    id: "dpd_kns_1",
    carrier: "dpd_pickup",
    city: "Kaunas",
    name: "DPD Pickup Kauno Savanorių Hyper Maxima",
    address: "Savanorių pr. 255, Kaunas",
    postalCode: "50154",
  },
  {
    id: "dpd_kns_2",
    carrier: "dpd_pickup",
    city: "Kaunas",
    name: "DPD Pickup Kauno Šilainių Maxima",
    address: "Šarkuvos g. 1A, Kaunas",
    postalCode: "48175",
  },
  {
    id: "dpd_klp_1",
    carrier: "dpd_pickup",
    city: "Klaipėda",
    name: "DPD Pickup Klaipėdos Studlendas",
    address: "H. Manto g. 90-1, Klaipėda",
    postalCode: "92295",
  },
  {
    id: "dpd_sia_1",
    carrier: "dpd_pickup",
    city: "Šiauliai",
    name: "DPD Pickup Šiaulių Tilžės g.",
    address: "Tilžės g. 109, Šiauliai",
    postalCode: "77166",
  },

  {
    id: "lp_vln_1",
    carrier: "lpexpress_pickup",
    city: "Vilnius",
    name: "LP Express / Unisend Vilniaus CUP",
    address: "Upės g. 9, Vilnius",
    postalCode: "09308",
  },
  {
    id: "lp_vln_2",
    carrier: "lpexpress_pickup",
    city: "Vilnius",
    name: "LP Express / Unisend Vilniaus Domus Pro",
    address: "Ukmergės g. 308, Vilnius",
    postalCode: "12110",
  },
  {
    id: "lp_kns_1",
    carrier: "lpexpress_pickup",
    city: "Kaunas",
    name: "LP Express / Unisend Kauno Urmas",
    address: "Pramonės pr. 16, Kaunas",
    postalCode: "51186",
  },
  {
    id: "lp_kns_2",
    carrier: "lpexpress_pickup",
    city: "Kaunas",
    name: "LP Express / Unisend Kauno Baltų pr. IKI",
    address: "Baltų pr. 51, Kaunas",
    postalCode: "48231",
  },
  {
    id: "lp_klp_1",
    carrier: "lpexpress_pickup",
    city: "Klaipėda",
    name: "LP Express / Unisend Klaipėdos Arena",
    address: "Dubysos g. 10, Klaipėda",
    postalCode: "93231",
  },
  {
    id: "lp_pnv_1",
    carrier: "lpexpress_pickup",
    city: "Panevėžys",
    name: "LP Express / Unisend Panevėžio Babilonas",
    address: "Klaipėdos g. 143A, Panevėžys",
    postalCode: "37371",
  },
];

const isTestMode = () => {
  const flag = String(process.env.SWOTZY_TEST_MODE ?? "true").toLowerCase();
  return flag !== "false" || !process.env.SWOTZY_API_KEY;
};

const parseProductId = (rawId) => {
  const num = Number(rawId);
  return Number.isFinite(num) && num > 0 ? num : null;
};

const isOwner = (product, user) => {
  if (!product || !user) return false;
  if (product.autoriusId && String(product.autoriusId) === String(user._id)) {
    return true;
  }
  return (
    typeof product.autorius === "string" &&
    typeof user.name === "string" &&
    product.autorius.trim().toLowerCase() === user.name.trim().toLowerCase()
  );
};

const buildTestTrackingNumber = (carrierCode = "") => {
  const digits = String(Math.floor(100000000 + Math.random() * 900000000));
  if (carrierCode.includes("omniva")) return `CE${digits}LT`;
  if (carrierCode.includes("dpd")) return `0580${digits}`;
  if (carrierCode.includes("lpexpress")) return `UN${digits}LT`;
  if (carrierCode.includes("venipak")) return `V${digits}LT`;
  return `SW${digits}LT`;
};

const escapeHtml = (value = "") =>
  String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

router.get("/parcelshops", async (req, res) => {
  try {
    const carrier = String(req.query?.carrier || "")
      .trim()
      .toLowerCase();
    const city = String(req.query?.city || "")
      .trim()
      .toLowerCase();

    if (!isTestMode() && process.env.SWOTZY_API_KEY) {
      try {
        const swotzyCarrier = carrier.replace("_pickup", "");
        const url = new URL(`${SWOTZY_BASE_URL}/parcelshops`);
        url.searchParams.set("country", "LT");
        if (swotzyCarrier) url.searchParams.set("carrier", swotzyCarrier);

        const apiRes = await fetch(url.toString(), {
          headers: {
            Authorization: `Bearer ${process.env.SWOTZY_API_KEY}`,
            Accept: "application/json",
          },
        });

        if (apiRes.ok) {
          const raw = await apiRes.json();
          const list = Array.isArray(raw?.data)
            ? raw.data
            : Array.isArray(raw)
              ? raw
              : [];
          const normalized = list
            .map((item) => ({
              id: String(item.id || item.code || ""),
              carrier,
              city: String(item.city || ""),
              name: String(item.name || ""),
              address: String(item.address || item.street || ""),
              postalCode: String(item.postal_code || item.postalCode || ""),
            }))
            .filter((item) =>
              city ? item.city.toLowerCase().includes(city) : true,
            );
          return res.json({ success: true, parcelshops: normalized });
        }
      } catch (apiErr) {
        console.error(
          "Swotzy parcelshops API klaida, naudojamas rezervinis sąrašas:",
          apiErr,
        );
      }
    }

    const filtered = FALLBACK_PARCELSHOPS.filter((shop) => {
      const matchesCarrier = carrier ? shop.carrier === carrier : true;
      const matchesCity = city
        ? shop.city.toLowerCase().includes(city) ||
          shop.name.toLowerCase().includes(city)
        : true;
      return matchesCarrier && matchesCity;
    });

    return res.json({
      success: true,
      testMode: isTestMode(),
      parcelshops: filtered,
    });
  } catch (error) {
    console.error("Klaida gaunant paštomatus:", error);
    return res.status(500).json({ message: "Nepavyko gauti paštomatų sąrašo" });
  }
});

router.post("/label/:productId", protect, async (req, res) => {
  try {
    const productId = parseProductId(req.params.productId);
    if (!productId) {
      return res.status(400).json({ message: "Netinkamas kūrinio ID" });
    }

    const product = await ProductModel.findOne({ id: productId });
    const seller = await UserModel.findById(req.userId).select("-password");

    if (!product) {
      return res.status(404).json({ message: "Kūrinys nerastas" });
    }
    if (!seller) {
      return res.status(404).json({ message: "Naudotojas nerastas" });
    }
    if (!isOwner(product, seller)) {
      return res.status(403).json({ message: "Ne jūsų kūrinys" });
    }
    if (!product.isParduotas || !product.uzsakymas) {
      return res.status(400).json({ message: "Šis kūrinys dar neparduotas" });
    }

    if (
      !seller.siuntejoMiestas ||
      !seller.siuntejoAdresas ||
      !seller.siuntejoPastoKodas
    ) {
      return res.status(400).json({
        message:
          "Prieš generuojant lipduką, kairėje pusėje „Profilio informacija“ skiltyje užpildykite savo siuntėjo miestą, adresą ir pašto kodą.",
      });
    }

    const order = product.uzsakymas.toObject?.() || product.uzsakymas;
    const carrierCode = order.kurjerioKodas || "omniva";

    const swotzyPayload = {
      carrier: carrierCode.replace("_pickup", ""),
      service:
        carrierCode.includes("pickup") || carrierCode === "omniva"
          ? "parcelshop"
          : "courier",
      parcelshop_id: order.pastomatoId || undefined,
      sender: {
        name: seller.name,
        email: seller.email,
        phone: seller.telefonas || "+37060000000",
        country: "LT",
        city: seller.siuntejoMiestas,
        address: seller.siuntejoAdresas,
        postal_code: seller.siuntejoPastoKodas,
      },
      receiver: {
        name: order.pirkejoVardas,
        email: order.elPastas,
        phone: order.telefonas,
        country: "LT",
        address: order.adresas,
      },
      parcels: [
        {
          weight: 1.5,
          reference: `MENO-${product.id}`,
        },
      ],
    };

    if (!isTestMode() && process.env.SWOTZY_API_KEY) {
      const apiRes = await fetch(`${SWOTZY_BASE_URL}/shipments`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.SWOTZY_API_KEY}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(swotzyPayload),
      });

      const apiData = await apiRes.json().catch(() => ({}));
      if (!apiRes.ok) {
        return res.status(apiRes.status).json({
          message:
            apiData?.message ||
            "Swotzy API atmetė siuntos registraciją. Patikrinkite adresus.",
        });
      }

      const shipment = apiData?.data || apiData;
      const tracking =
        shipment.tracking_number || shipment.trackingNumber || "";
      const labelPdf = shipment.label_url || shipment.labelUrl || "";

      const existingMessages = Array.isArray(order.zinutes)
        ? [...order.zinutes]
        : [];
      const now = new Date();

      existingMessages.push({
        siuntejoId: "",
        siuntejoVardas: "Sistema",
        tipas: "system",
        tekstas: `Siunta išsiųsta (${order.kurjeris || "Kurjeris"})${
          tracking ? `! Sekimo kodas: ${tracking}.` : "."
        }`,
        data: now,
      });

      product.uzsakymas = {
        ...order,
        sekimoKodas: tracking,
        swotzyShipmentId: String(shipment.id || ""),
        lipdukoUrl: labelPdf,
        busena: "Išsiųsta",
        issiuntimoData: order.issiuntimoData || now,
        zinutes: existingMessages,
      };
      await product.save();

      if (product.uzsakymas.elPastas) {
        sendOrderShippedBuyerEmail(product.uzsakymas.elPastas, {
          buyerName: product.uzsakymas.pirkejoVardas,
          artworkTitle: product.pavadinimas,
          trackingCode: tracking,
          courier: product.uzsakymas.kurjeris,
        });
      }

      return res.json({
        success: true,
        testMode: false,
        message: "Siuntos lipdukas sėkmingai sugeneruotas per Swotzy!",
        trackingNumber: tracking,
        labelUrl: labelPdf,
        product,
      });
    }

    const trackingNumber =
      order.sekimoKodas || buildTestTrackingNumber(carrierCode);
    const previewEndpoint = `/api/shipping/label/${product.id}/preview`;

    const existingMessages = Array.isArray(order.zinutes)
      ? [...order.zinutes]
      : [];
    const now = new Date();

    existingMessages.push({
      siuntejoId: "",
      siuntejoVardas: "Sistema",
      tipas: "system",
      tekstas: `Siunta išsiųsta (${order.kurjeris || "Kurjeris"})! Sekimo kodas: ${trackingNumber}.`,
      data: now,
    });

    product.uzsakymas = {
      ...order,
      sekimoKodas: trackingNumber,
      swotzyShipmentId: order.swotzyShipmentId || `sw_test_${Date.now()}`,
      lipdukoUrl: previewEndpoint,
      busena: "Išsiųsta",
      issiuntimoData: order.issiuntimoData || now,
      zinutes: existingMessages,
    };

    await product.save();

    if (product.uzsakymas.elPastas) {
      sendOrderShippedBuyerEmail(product.uzsakymas.elPastas, {
        buyerName: product.uzsakymas.pirkejoVardas,
        artworkTitle: product.pavadinimas,
        trackingCode: trackingNumber,
        courier: product.uzsakymas.kurjeris,
      });
    }

    return res.json({
      success: true,
      testMode: true,
      message: `Testinis siuntos lipdukas sugeneruotas (${trackingNumber})!`,
      trackingNumber,
      labelUrl: previewEndpoint,
      product,
    });
  } catch (error) {
    console.error("Lipduko generavimo klaida:", error);
    return res
      .status(500)
      .json({ message: "Serverio klaida generuojant siuntos lipduką" });
  }
});

router.get("/label/:productId/preview", protect, async (req, res) => {
  try {
    const productId = parseProductId(req.params.productId);
    if (!productId) {
      return res.status(400).send("Netinkamas kūrinio ID");
    }

    const product = await ProductModel.findOne({ id: productId });
    const seller = await UserModel.findById(req.userId).select("-password");

    if (!product || !seller || !isOwner(product, seller)) {
      return res.status(403).send("Neturite prieigos prie šio lipduko");
    }

    const order = product.uzsakymas || {};
    const html = `<!DOCTYPE html>
<html lang="lt">
<head>
  <meta charset="UTF-8" />
  <title>Siuntos lipdukas #${product.id}</title>
  <style>
    body { font-family: Arial, sans-serif; background: #f3f4f6; padding: 24px; }
    .label { width: 380px; margin: 0 auto; background: #fff; border: 2px solid #111; padding: 18px; }
    .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #111; padding-bottom: 10px; margin-bottom: 12px; }
    .badge { background: #111; color: #fff; padding: 4px 8px; font-weight: bold; font-size: 12px; }
    .test-banner { background: #fef3c7; border: 1px dashed #d97706; color: #92400e; padding: 6px 10px; font-size: 12px; margin-bottom: 12px; text-align: center; }
    .block { border-bottom: 1px solid #d1d5db; padding: 10px 0; font-size: 13px; line-height: 1.45; }
    .block strong { display: block; font-size: 11px; text-transform: uppercase; color: #4b5563; margin-bottom: 3px; }
    .barcode { text-align: center; padding-top: 14px; }
    .bars { height: 48px; background: repeating-linear-gradient(90deg, #111 0px, #111 2px, #fff 2px, #fff 5px, #111 5px, #111 9px, #fff 9px, #fff 11px); margin-bottom: 6px; }
    .tracking { font-family: monospace; font-size: 16px; font-weight: bold; letter-spacing: 2px; }
    .print-btn { display: block; width: 380px; margin: 16px auto 0; padding: 10px; background: #111; color: #fff; border: none; cursor: pointer; font-size: 14px; }
    @media print { .print-btn { display: none; } body { background: #fff; padding: 0; } }
  </style>
</head>
<body>
  <div class="label">
    <div class="header">
      <div><strong>SWOTZY / MENO ERDVĖ</strong><br/><small>${escapeHtml(order.kurjeris || "Kurjeris")}</small></div>
      <span class="badge">LT → LT</span>
    </div>
    <div class="test-banner">TESTINIS LIPDUKAS (Paruošta Swotzy integracijai)</div>
    <div class="block">
      <strong>Siuntėjas (Menininkas)</strong>
      ${escapeHtml(seller.name)}<br/>
      ${escapeHtml(seller.siuntejoAdresas || "")}, ${escapeHtml(seller.siuntejoMiestas || "")} ${escapeHtml(seller.siuntejoPastoKodas || "")}<br/>
      Tel.: ${escapeHtml(seller.telefonas || "-")}
    </div>
    <div class="block">
      <strong>Gavėjas (Pirkėjas)</strong>
      ${escapeHtml(order.pirkejoVardas || "")}<br/>
      ${order.pastomatoPavadinimas ? `Paštomatas: <b>${escapeHtml(order.pastomatoPavadinimas)}</b><br/>` : ""}
      ${escapeHtml(order.adresas || "")}<br/>
      Tel.: ${escapeHtml(order.telefonas || "")}
    </div>
    <div class="block">
      <strong>Siuntos turinys</strong>
      Kūrinys #${product.id}: ${escapeHtml(product.pavadinimas)}
    </div>
    <div class="barcode">
      <div class="bars"></div>
      <div class="tracking">${escapeHtml(order.sekimoKodas || "TEST000000LT")}</div>
    </div>
  </div>
  <button class="print-btn" onclick="window.print()">Spausdinti lipduką</button>
</body>
</html>`;

    res.setHeader("Content-Type", "text/html; charset=utf-8");
    return res.send(html);
  } catch (error) {
    console.error("Lipduko peržiūros klaida:", error);
    return res.status(500).send("Nepavyko sugeneruoti lipduko peržiūros");
  }
});

export default router;
