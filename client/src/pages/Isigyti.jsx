import React, { useState, useEffect, useRef } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import "./Isigyti.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";
const FALLBACK_ARTWORK_IMG =
  "https://placehold.co/500x500?text=Nera+Nuotraukos";

const BUYER_PROTECTION_PERCENT = 0.05;
const BUYER_PROTECTION_FIXED = 0.7;

const KURJERIAI = Object.freeze([
  {
    id: "omniva",
    pavadinimas: "Omniva paštomatas",
    aprasymas: "Atsiėmimas pasirinktame Omniva paštomate (1–2 d. d.)",
    kaina: 2.99,
    isParcelshop: true,
  },
  {
    id: "dpd_pickup",
    pavadinimas: "DPD Pickup paštomatas",
    aprasymas: "Atsiėmimas DPD Pickup paštomate (1–2 d. d.)",
    kaina: 2.99,
    isParcelshop: true,
  },
  {
    id: "lpexpress_pickup",
    pavadinimas: "LP Express / Unisend paštomatas",
    aprasymas: "Atsiėmimas LP Express paštomate (1–2 d. d.)",
    kaina: 2.89,
    isParcelshop: true,
  },
  {
    id: "dpd",
    pavadinimas: "DPD kurjeris į namus",
    aprasymas: "Saugus pristatymas tiesiai į rankas (1–2 d. d.)",
    kaina: 4.5,
    isParcelshop: false,
  },
  {
    id: "venipak",
    pavadinimas: "Venipak kurjeris (trapūs siuntiniai)",
    aprasymas: "Speciali priežiūra trapiems meno kūriniams",
    kaina: 5.5,
    isParcelshop: false,
  },
  {
    id: "lpexpress",
    pavadinimas: "LP Express kurjeris",
    aprasymas: "Pristatymas visoje Lietuvoje (1–3 d. d.)",
    kaina: 3.99,
    isParcelshop: false,
  },
]);

const getStoredUser = () => {
  try {
    const raw = localStorage.getItem("user");
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
};

const Isigyti = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const redirectTimerRef = useRef(null);

  const [storedUser] = useState(() => getStoredUser());
  const [pirkimoSekme, setPirkimoSekme] = useState(false);
  const [patvirtintasProduktas, setPatvirtintasProduktas] = useState(null);
  const [klaida, setKlaida] = useState("");
  const [loading, setLoading] = useState(false);
  const [pasirinktasKurjeris, setPasirinktasKurjeris] = useState(KURJERIAI[0]);
  const [fetchedProduktas, setFetchedProduktas] = useState(null);

  const [pastomatai, setPastomatai] = useState([]);
  const [pastomatoPaieska, setPastomatoPaieska] = useState("");
  const [pasirinktasPastomatasId, setPasirinktasPastomatasId] = useState("");
  const [kraunamiPastomatai, setKraunamiPastomatai] = useState(false);

  const stateData = location.state || {};
  const produktas = stateData.produktas || fetchedProduktas;
  const pagrindineFoto = stateData.pagrindineFoto;

  const [pirkejas, setPirkejas] = useState(() => ({
    vardas: (storedUser?.vardas || storedUser?.name || "").trim(),
    elPastas: (storedUser?.email || "").trim(),
    telefonas: (storedUser?.telefonas || "").trim(),
    adresas: "",
  }));

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!pasirinktasKurjeris.isParcelshop) {
      setPastomatai([]);
      setPasirinktasPastomatasId("");
      return;
    }

    const controller = new AbortController();
    const fetchParcelshops = async () => {
      setKraunamiPastomatai(true);
      try {
        const params = new URLSearchParams({
          carrier: pasirinktasKurjeris.id,
        });
        if (pastomatoPaieska.trim()) {
          params.set("city", pastomatoPaieska.trim());
        }
        const res = await fetch(
          `${API_URL}/api/shipping/parcelshops?${params.toString()}`,
          { signal: controller.signal },
        );
        if (!res.ok) return;
        const data = await res.json();
        if (!controller.signal.aborted && Array.isArray(data.parcelshops)) {
          setPastomatai(data.parcelshops);
          if (data.parcelshops.length > 0) {
            const first = data.parcelshops[0];
            setPasirinktasPastomatasId(first.id);
            setPirkejas((prev) => ({
              ...prev,
              adresas: `${first.name} (${first.address})`,
            }));
          } else {
            setPasirinktasPastomatasId("");
          }
        }
      } catch (err) {
        if (err.name !== "AbortError") {
          console.error("Klaida gaunant paštomatus:", err);
        }
      } finally {
        if (!controller.signal.aborted) {
          setKraunamiPastomatai(false);
        }
      }
    };

    fetchParcelshops();
    return () => controller.abort();
  }, [pasirinktasKurjeris, pastomatoPaieska]);

  useEffect(() => {
    const urlProductId = searchParams.get("productId");
    const sessionId = searchParams.get("session_id");
    const canceled = searchParams.get("canceled");

    if (canceled === "1") {
      setKlaida("Mokėjimas atšauktas.");
    }

    if (!urlProductId) return;

    let cancelled = false;

    const handleStripeReturn = async () => {
      try {
        const listRes = await fetch(`${API_URL}/api/products`);
        if (listRes.ok && !cancelled) {
          const rawList = await listRes.json();
          const arr = Array.isArray(rawList)
            ? rawList
            : Array.isArray(rawList?.products)
              ? rawList.products
              : [];
          const found = arr.find(
            (item) =>
              String(item?.id) === String(urlProductId) ||
              String(item?._id) === String(urlProductId),
          );
          if (found) {
            setFetchedProduktas(found);
          }
        }

        if (sessionId && !cancelled) {
          setLoading(true);
          const confirmRes = await fetch(
            `${API_URL}/api/products/${urlProductId}/stripe/confirm-order`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ sessionId }),
            },
          );
          const confirmData = await confirmRes.json().catch(() => ({}));
          if (!cancelled) {
            if (confirmRes.ok && confirmData.success) {
              setPatvirtintasProduktas(confirmData.product || null);
              setPirkimoSekme(true);
              setSearchParams({}, { replace: true });
              redirectTimerRef.current = setTimeout(() => {
                navigate(getStoredUser() ? "/profilis" : "/prisijungti");
              }, 4500);
            } else {
              setKlaida(
                confirmData.message ||
                  "Nepavyko patvirtinti Stripe apmokėjimo.",
              );
            }
          }
        }
      } catch (err) {
        if (!cancelled) {
          console.error(err);
          setKlaida("Serverio klaida tikrinant Stripe mokėjimą.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    handleStripeReturn();

    return () => {
      cancelled = true;
    };
  }, [searchParams, setSearchParams, navigate]);

  if (!produktas) {
    return (
      <div className="checkout-status">
        <h1>Įsigyti kūrinį</h1>
        <p>
          {loading
            ? "Tikrinamas Stripe mokėjimas..."
            : klaida || "Informacija apie kūrinį nerasta."}
        </p>
      </div>
    );
  }

  const activeProduktas = patvirtintasProduktas || produktas;
  const productId = activeProduktas.id || activeProduktas._id;
  const basePrice = Number((Number(activeProduktas.kaina) || 0).toFixed(2));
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
    pagrindineFoto || activeProduktas.nuotraukos?.[0] || FALLBACK_ARTWORK_IMG;

  const selectedLockerObj = pastomatai.find(
    (p) => String(p.id) === String(pasirinktasPastomatasId),
  );

  const handleOrderSubmit = async (e) => {
    e.preventDefault();
    setKlaida("");

    if (!productId) {
      setKlaida("Trūksta kūrinio identifikatoriaus.");
      return;
    }

    if (pasirinktasKurjeris.isParcelshop && !selectedLockerObj) {
      setKlaida("Pasirinkite paštomatą iš sąrašo.");
      return;
    }

    setLoading(true);

    try {
      const finalAddress = pasirinktasKurjeris.isParcelshop
        ? `${selectedLockerObj.name} (${selectedLockerObj.address})`
        : pirkejas.adresas.trim();

      const response = await fetch(
        `${API_URL}/api/products/${productId}/stripe/checkout-session`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            pirkejas: {
              vardas: pirkejas.vardas.trim(),
              elPastas: pirkejas.elPastas.trim(),
              telefonas: pirkejas.telefonas.trim(),
              adresas: finalAddress,
              kurjeris: pasirinktasKurjeris.pavadinimas,
              kurjerioKodas: pasirinktasKurjeris.id,
              pastomatoId: selectedLockerObj?.id || "",
              pastomatoPavadinimas: selectedLockerObj?.name || "",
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

      if (response.ok && data.url) {
        window.location.href = data.url;
      } else {
        setKlaida(
          data.message ||
            "Nepavyko sukurti Stripe mokėjimo sesijos. Bandykite vėliau.",
        );
        setLoading(false);
      }
    } catch (error) {
      console.error(error);
      setKlaida("Serverio klaida. Bandykite vėliau.");
      setLoading(false);
    }
  };

  return (
    <div className="isigyti-page-wrapper">
      {pirkimoSekme && (
        <div className="order-success-overlay">
          <div className="order-success-card">
            <h2>Mokėjimas patvirtintas</h2>
            <p>
              Kūrinys <strong>{activeProduktas.pavadinimas}</strong> sėkmingai
              apmokėtas ir užsakytas.
            </p>
            <p className="sub-text">
              {storedUser
                ? `Lėšos sulaikytos Stripe sistemoje, kol patvirtinsite kūrinio gavimą savo profilyje. Autorius (${activeProduktas.autorius}) gavo užsakymo informaciją.`
                : `Lėšos sulaikytos Stripe sistemoje, kol patvirtinsite kūrinio gavimą. Norėdami matyti siuntos sekimą, susirašinėti su autoriumi (${activeProduktas.autorius}) ir patvirtinti gavimą, prisijunkite arba užsiregistruokite su tuo pačiu el. paštu, kurį nurodėte pirkdami.`}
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
                alt={activeProduktas.pavadinimas || "Meno kūrinys"}
                onError={(e) => {
                  if (e.currentTarget.src !== FALLBACK_ARTWORK_IMG) {
                    e.currentTarget.src = FALLBACK_ARTWORK_IMG;
                  }
                }}
              />
            </div>

            <div className="isigyti-summary">
              <h3>{activeProduktas.pavadinimas}</h3>
              <p className="summary-author">
                Autorius: {activeProduktas.autorius}
              </p>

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
                      onChange={() => {
                        setPasirinktasKurjeris(k);
                        if (!k.isParcelshop) {
                          setPirkejas((prev) => ({ ...prev, adresas: "" }));
                        }
                      }}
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

              {pasirinktasKurjeris.isParcelshop && (
                <div className="form-group">
                  <label htmlFor="pastomatas-search">
                    Pasirinkite paštomatą *
                  </label>
                  <input
                    id="pastomatas-search"
                    type="text"
                    placeholder="Filtruoti pagal miestą (pvz., Vilnius, Kaunas)..."
                    value={pastomatoPaieska}
                    onChange={(e) => setPastomatoPaieska(e.target.value)}
                    style={{ marginBottom: "8px" }}
                  />
                  <select
                    value={pasirinktasPastomatasId}
                    onChange={(e) => {
                      const chosenId = e.target.value;
                      setPasirinktasPastomatasId(chosenId);
                      const found = pastomatai.find(
                        (item) => String(item.id) === String(chosenId),
                      );
                      if (found) {
                        setPirkejas((prev) => ({
                          ...prev,
                          adresas: `${found.name} (${found.address})`,
                        }));
                      }
                    }}
                    required
                  >
                    {kraunamiPastomatai ? (
                      <option value="">Kraunami paštomatai...</option>
                    ) : pastomatai.length === 0 ? (
                      <option value="">Paštomatų pagal paiešką nerasta</option>
                    ) : (
                      pastomatai.map((shop) => (
                        <option key={shop.id} value={shop.id}>
                          {shop.city} — {shop.name} ({shop.address})
                        </option>
                      ))
                    )}
                  </select>
                </div>
              )}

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
                <small
                  style={{
                    display: "block",
                    marginTop: "6px",
                    color: "var(--text-secondary, #4b5563)",
                    fontSize: "0.84rem",
                    lineHeight: "1.4",
                  }}
                >
                  {storedUser?.email ? (
                    <>
                      Užsakymas bus susietas su jūsų paskyra (
                      <strong>{storedUser.email}</strong>), kurioje matysite
                      siuntos eigą ir susirašinėjimą su autoriumi.
                    </>
                  ) : (
                    "Šiuo el. paštu susiesime jūsų užsakymą – vėliau užsiregistravę ar prisijungę su juo, savo profilyje matysite siuntos eigą, sekimo kodą ir susirašinėjimą."
                  )}
                </small>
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

              {!pasirinktasKurjeris.isParcelshop && (
                <div className="form-group">
                  <label htmlFor="adresas">Pristatymo adresas *</label>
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
              )}

              <button type="submit" className="checkout-btn" disabled={loading}>
                {loading
                  ? "Nukreipiama į Stripe..."
                  : `Mokėti per Stripe (${galutineKaina} €)`}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Isigyti;
