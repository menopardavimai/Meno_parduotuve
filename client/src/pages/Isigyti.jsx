import React, { useState, useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import "./Isigyti.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";
const FALLBACK_ARTWORK_IMG =
  "https://placehold.co/500x500?text=Nera+Nuotraukos";

const BUYER_PROTECTION_PERCENT = 0.05;
const BUYER_PROTECTION_FIXED = 0.7;

const KURJERIAI = Object.freeze([
  {
    id: "dpd",
    pavadinimas: "DPD kurjeris į namus",
    aprasymas: "Saugus pristatymas tiesiai į rankas (1–2 d. d.)",
    kaina: 4.5,
  },
  {
    id: "omniva",
    pavadinimas: "Omniva paštomatas",
    aprasymas: "Tinka mažesnio formato kūriniams (1–2 d. d.)",
    kaina: 2.99,
  },
  {
    id: "venipak",
    pavadinimas: "Venipak kurjeris (trapūs siuntiniai)",
    aprasymas: "Speciali priežiūra trapiems meno kūriniams",
    kaina: 5.5,
  },
  {
    id: "lpexpress",
    pavadinimas: "LP Express kurjeris",
    aprasymas: "Pristatymas visoje Lietuvoje (1–3 d. d.)",
    kaina: 3.99,
  },
]);

const getStoredUserEmail = () => {
  try {
    const raw = localStorage.getItem("user");
    if (!raw) return "";
    const parsed = JSON.parse(raw);
    return typeof parsed?.email === "string" ? parsed.email.trim() : "";
  } catch {
    return "";
  }
};

const Isigyti = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const redirectTimerRef = useRef(null);

  const [pirkimoSekme, setPirkimoSekme] = useState(false);
  const [klaida, setKlaida] = useState("");
  const [loading, setLoading] = useState(false);
  const [pasirinktasKurjeris, setPasirinktasKurjeris] = useState(KURJERIAI[0]);

  const { produktas, pagrindineFoto } = location.state || {};

  const [pirkejas, setPirkejas] = useState(() => ({
    vardas: "",
    elPastas: getStoredUserEmail(),
    telefonas: "",
    adresas: "",
  }));

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  if (!produktas) {
    return (
      <div className="checkout-status">
        <h1>Įsigyti kūrinį</h1>
        <p>Informacija apie kūrinį nerasta.</p>
      </div>
    );
  }

  const productId = produktas.id || produktas._id;
  const basePrice = Number((Number(produktas.kaina) || 0).toFixed(2));
  const shippingPrice = Number(
    (Number(pasirinktasKurjeris.kaina) || 0).toFixed(2),
  );
  const buyerProtectionFee = Number(
    (basePrice * BUYER_PROTECTION_PERCENT + BUYER_PROTECTION_FIXED).toFixed(2),
  );
  const galutineKainaNum = Number(
    (basePrice + shippingPrice + buyerProtectionFee).toFixed(2),
  );
  const galutineKaina = galutineKainaNum.toFixed(2);
  const previewSrc =
    pagrindineFoto || produktas.nuotraukos?.[0] || FALLBACK_ARTWORK_IMG;

  const handleOrderSubmit = async (e) => {
    e.preventDefault();
    setKlaida("");

    if (!productId) {
      setKlaida("Trūksta kūrinio identifikatoriaus.");
      return;
    }

    setLoading(true);

    try {
      // TODO: Vėliau prieš užregistruojant užsakymą prijungti tikrą Stripe PaymentIntent mokėjimą.
      const response = await fetch(
        `${API_URL}/api/products/${productId}/pirkti`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            pirkejas: {
              vardas: pirkejas.vardas.trim(),
              elPastas: pirkejas.elPastas.trim(),
              telefonas: pirkejas.telefonas.trim(),
              adresas: pirkejas.adresas.trim(),
              kurjeris: pasirinktasKurjeris.pavadinimas,
              pristatymoKaina: shippingPrice,
              pirkejoApsaugosMokestis: buyerProtectionFee,
              pardavejoSuma: basePrice,
              bendraSuma: galutineKainaNum,
            },
          }),
        },
      );

      const text = await response.text();
      let data = {};
      try {
        data = text ? JSON.parse(text) : {};
      } catch {
        data = {};
      }

      if (response.ok && data.success !== false) {
        setPirkimoSekme(true);
        redirectTimerRef.current = setTimeout(() => {
          navigate("/");
        }, 4000);
      } else {
        setKlaida(
          data.message || "Nepavyko užregistruoti užsakymo. Bandykite vėliau.",
        );
      }
    } catch (error) {
      console.error(error);
      setKlaida("Serverio klaida. Bandykite vėliau.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="isigyti-page-wrapper">
      {pirkimoSekme && (
        <div className="order-success-overlay">
          <div className="order-success-card">
            <h2>Užsakymas patvirtintas</h2>
            <p>
              Kūrinys <strong>{produktas.pavadinimas}</strong> sėkmingai
              užsakytas.
            </p>
            <p className="sub-text">
              Lėšos ({galutineKaina} €) sulaikytos sistemoje (simuliuotas Stripe
              Connect escrow), kol patvirtinsite kūrinio gavimą. Autorius (
              {produktas.autorius}) gavo užsakymo informaciją.
            </p>
          </div>
        </div>
      )}

      <div className="isigyti-box">
        <div className="isigyti-box-logo">
          <h1>Kūrinio užsakymas</h1>
        </div>

        <div className="isigyti-info-buy">
          <div className="isigyti-box-info">
            <div className="isigyti-photo-wrapper">
              <img
                className="isigyti-product-photo"
                src={previewSrc}
                alt={produktas.pavadinimas || "Meno kūrinys"}
                onError={(e) => {
                  if (e.currentTarget.src !== FALLBACK_ARTWORK_IMG) {
                    e.currentTarget.src = FALLBACK_ARTWORK_IMG;
                  }
                }}
              />
            </div>

            <div className="isigyti-summary">
              <h3>{produktas.pavadinimas}</h3>
              <p className="summary-author">Autorius: {produktas.autorius}</p>

              <div className="summary-lines">
                <div className="summary-line">
                  <span>Kūrinio kaina (pardavėjui)</span>
                  <span>{basePrice.toFixed(2)} €</span>
                </div>
                <div className="summary-line">
                  <span>Pristatymas ({pasirinktasKurjeris.pavadinimas})</span>
                  <span>{shippingPrice.toFixed(2)} €</span>
                </div>
                <div className="summary-line">
                  <span>Pirkėjo apsaugos mokestis</span>
                  <span>{buyerProtectionFee.toFixed(2)} €</span>
                </div>
                <div className="summary-line summary-total">
                  <span>Iš viso mokėti</span>
                  <span>{galutineKaina} €</span>
                </div>
              </div>
            </div>
          </div>

          <div className="Isigyti-buyer-info">
            {klaida && <div className="add-product-error">{klaida}</div>}

            <form className="checkout-form" onSubmit={handleOrderSubmit}>
              <h3>1. Pristatymo būdas</h3>
              <div className="courier-options">
                {KURJERIAI.map((k) => (
                  <label
                    key={k.id}
                    className={`courier-card ${
                      pasirinktasKurjeris.id === k.id ? "selected" : ""
                    }`}
                  >
                    <input
                      type="radio"
                      name="kurjeris"
                      checked={pasirinktasKurjeris.id === k.id}
                      onChange={() => setPasirinktasKurjeris(k)}
                    />
                    <div className="courier-details">
                      <span className="courier-name">{k.pavadinimas}</span>
                      <span className="courier-desc">{k.aprasymas}</span>
                    </div>
                    <span className="courier-price">
                      +{k.kaina.toFixed(2)} €
                    </span>
                  </label>
                ))}
              </div>

              <h3>2. Gavėjo duomenys</h3>
              <div className="form-group">
                <label htmlFor="vardas">Vardas, Pavardė *</label>
                <input
                  type="text"
                  id="vardas"
                  placeholder="Jonė Jonaitė"
                  required
                  value={pirkejas.vardas}
                  onChange={(e) =>
                    setPirkejas({ ...pirkejas, vardas: e.target.value })
                  }
                />
              </div>

              <div className="form-group">
                <label htmlFor="elPastas">El. pašto adresas *</label>
                <input
                  type="email"
                  id="elPastas"
                  placeholder="jone@pavyzdys.lt"
                  required
                  value={pirkejas.elPastas}
                  onChange={(e) =>
                    setPirkejas({ ...pirkejas, elPastas: e.target.value })
                  }
                />
              </div>

              <div className="form-group">
                <label htmlFor="telefonas">Telefono numeris *</label>
                <input
                  type="tel"
                  id="telefonas"
                  placeholder="+37060000000"
                  required
                  value={pirkejas.telefonas}
                  onChange={(e) =>
                    setPirkejas({ ...pirkejas, telefonas: e.target.value })
                  }
                />
              </div>

              <div className="form-group">
                <label htmlFor="adresas">
                  Pristatymo adresas arba paštomatas *
                </label>
                <input
                  type="text"
                  id="adresas"
                  placeholder="Vilniaus g. 10-2, Vilnius"
                  required
                  value={pirkejas.adresas}
                  onChange={(e) =>
                    setPirkejas({ ...pirkejas, adresas: e.target.value })
                  }
                />
              </div>

              <button type="submit" className="checkout-btn" disabled={loading}>
                {loading
                  ? "Tvirtinamas užsakymas..."
                  : `Patvirtinti užsakymą (${galutineKaina} €)`}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Isigyti;
