import React, { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import "./Isigyti.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

const KURJERIAI = [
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
];

const Isigyti = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [pirkimoSekme, setPirkimoSekme] = useState(false);
  const [loading, setLoading] = useState(false);
  const [pasirinktasKurjeris, setPasirinktasKurjeris] = useState(KURJERIAI[0]);
  const { produktas, pagrindineFoto } = location.state || {};

  const [pirkejas, setPirkejas] = useState({
    vardas: "",
    elPastas: "",
    telefonas: "",
    adresas: "",
  });

  if (!produktas) {
    return (
      <div className="checkout-status">
        <h1>Įsigyti kūrinį</h1>
        <p>Informacija apie kūrinį nerasta.</p>
      </div>
    );
  }

  const galutineKaina = (
    Number(produktas.kaina) + pasirinktasKurjeris.kaina
  ).toFixed(2);

  const handleOrderSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const response = await fetch(
        `${API_URL}/api/products/${produktas.id}/pirkti`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            pirkejas: {
              ...pirkejas,
              kurjeris: pasirinktasKurjeris.pavadinimas,
              pristatymoKaina: pasirinktasKurjeris.kaina,
              bendraSuma: galutineKaina,
            },
          }),
        },
      );

      if (response.ok) {
        setPirkimoSekme(true);
        setTimeout(() => {
          navigate("/");
        }, 4000);
      } else {
        alert("Nepavyko užregistruoti užsakymo. Bandykite vėliau.");
      }
    } catch (error) {
      console.error(error);
      alert("Serverio klaida.");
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
              Siunta bus perduota kurjeriui ({pasirinktasKurjeris.pavadinimas}).
              Autorius ({produktas.autorius}) gavo jūsų užsakymo informaciją.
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
                src={
                  pagrindineFoto ||
                  "https://placehold.co/500x500?text=Nėra+Nuotraukos"
                }
                alt={produktas.pavadinimas}
              />
            </div>

            <div className="isigyti-summary">
              <h3>{produktas.pavadinimas}</h3>
              <p className="summary-author">Autorius: {produktas.autorius}</p>

              <div className="summary-lines">
                <div className="summary-line">
                  <span>Kūrinio kaina</span>
                  <span>{Number(produktas.kaina).toFixed(2)} €</span>
                </div>
                <div className="summary-line">
                  <span>Pristatymas ({pasirinktasKurjeris.pavadinimas})</span>
                  <span>{pasirinktasKurjeris.kaina.toFixed(2)} €</span>
                </div>
                <div className="summary-line summary-total">
                  <span>Iš viso mokėti</span>
                  <span>{galutineKaina} €</span>
                </div>
              </div>
            </div>
          </div>

          <div className="Isigyti-buyer-info">
            <form className="checkout-form" onSubmit={handleOrderSubmit}>
              <h3>1. Pristatymo būdas</h3>
              <div className="courier-options">
                {KURJERIAI.map((k) => (
                  <label
                    key={k.id}
                    className={`courier-card ${pasirinktasKurjeris.id === k.id ? "selected" : ""}`}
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
