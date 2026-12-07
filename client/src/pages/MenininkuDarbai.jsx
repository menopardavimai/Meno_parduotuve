import React, { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useFetch } from "../hooks/useFetch";
import "./MenininkuDarbai.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";
const FALLBACK_ARTWORK_IMG =
  "https://placehold.co/500x500?text=Nera+Nuotraukos";

const extractProducts = (raw) => {
  if (Array.isArray(raw)) return raw;
  if (raw && typeof raw === "object") {
    for (const key of ["products", "darbai", "data"]) {
      if (Array.isArray(raw[key])) return raw[key];
    }
  }
  return [];
};

const isPromotedActive = (until) => {
  if (!until) return false;
  const ts = new Date(until).getTime();
  return Number.isFinite(ts) && ts > Date.now();
};

const getSortTimestamp = (item) => {
  if (item?.createdAt) {
    const parsed = Date.parse(item.createdAt);
    if (!Number.isNaN(parsed)) return parsed;
  }
  const numId = Number(item?.id);
  return Number.isNaN(numId) ? 0 : numId;
};

const MenininkuDarbai = () => {
  const {
    data: rawDarbai,
    loading,
    error,
  } = useFetch(`${API_URL}/api/products`);
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const urlZanras = searchParams.get("zanras") || "Visi";
  const urlPaieska = searchParams.get("paieska") || "";

  const [pasirinktasZanras, setPasirinktasZanras] = useState(urlZanras);
  const [paieska, setPaieska] = useState(urlPaieska);
  const [rikiavimas, setRikiavimas] = useState("naujausi");
  const [sleptiParduotus, setSleptiParduotus] = useState(false);

  useEffect(() => {
    setPasirinktasZanras(searchParams.get("zanras") || "Visi");
    setPaieska(searchParams.get("paieska") || "");
  }, [searchParams]);

  const handleZanrasChange = (zanras) => {
    setPasirinktasZanras(zanras);
    const params = new URLSearchParams(searchParams);
    if (zanras === "Visi") {
      params.delete("zanras");
    } else {
      params.set("zanras", zanras);
    }
    setSearchParams(params);
  };

  const handlePaieskaChange = (reiksme) => {
    setPaieska(reiksme);
    const params = new URLSearchParams(searchParams);
    if (!reiksme.trim()) {
      params.delete("paieska");
    } else {
      params.set("paieska", reiksme);
    }
    setSearchParams(params);
  };

  if (loading) {
    return <div className="darbai-status">Kraunami menininkų darbai...</div>;
  }

  if (error) {
    return <div className="darbai-status">Klaida: {error}</div>;
  }

  const darbaiList = extractProducts(rawDarbai);

  const zanrai = [
    "Visi",
    ...new Set(darbaiList.map((d) => d?.kategorija).filter(Boolean)),
  ];

  const filtruotiDarbai = darbaiList
    .filter((darbas) => {
      const atitinkaZanra =
        pasirinktasZanras === "Visi" ||
        darbas?.kategorija === pasirinktasZanras;
      const paieskosFraze = paieska.trim().toLowerCase();
      const atitinkaPaieska =
        !paieskosFraze ||
        darbas?.pavadinimas?.toLowerCase().includes(paieskosFraze) ||
        darbas?.autorius?.toLowerCase().includes(paieskosFraze);
      const atitinkaBusena = !sleptiParduotus || !darbas?.isParduotas;

      return atitinkaZanra && atitinkaPaieska && atitinkaBusena;
    })
    .sort((a, b) => {
      const aPromo = !a?.isParduotas && isPromotedActive(a?.iskeltasIki);
      const bPromo = !b?.isParduotas && isPromotedActive(b?.iskeltasIki);
      if (aPromo !== bPromo) return aPromo ? -1 : 1;

      if (rikiavimas === "kaina-asc")
        return Number(a?.kaina) - Number(b?.kaina);
      if (rikiavimas === "kaina-desc")
        return Number(b?.kaina) - Number(a?.kaina);
      return getSortTimestamp(b) - getSortTimestamp(a);
    });

  return (
    <div className="darbai-container">
      <div className="darbai-header">
        <h1>Menininkų darbai</h1>
        <p className="darbai-subtitle">
          Atraskite unikalius ir rankų darbo meno kūrinius
        </p>
      </div>

      <div className="darbai-controls">
        <div className="search-box">
          <input
            type="text"
            placeholder="Ieškoti pagal kūrinį arba autorių..."
            value={paieska}
            onChange={(e) => handlePaieskaChange(e.target.value)}
            className="search-input"
          />
          {paieska && (
            <button
              type="button"
              className="clear-search"
              onClick={() => handlePaieskaChange("")}
            >
              ✕
            </button>
          )}
        </div>

        <div className="genre-filters">
          {zanrai.map((zanras) => (
            <button
              type="button"
              key={zanras}
              className={`genre-btn ${
                pasirinktasZanras === zanras ? "active" : ""
              }`}
              onClick={() => handleZanrasChange(zanras)}
            >
              {zanras}
            </button>
          ))}
        </div>

        <div className="darbai-extra-bar">
          <label className="hide-sold-toggle">
            <input
              type="checkbox"
              checked={sleptiParduotus}
              onChange={(e) => setSleptiParduotus(e.target.checked)}
            />
            <span>Rodyti tik laisvus kūrinius</span>
          </label>

          <select
            value={rikiavimas}
            onChange={(e) => setRikiavimas(e.target.value)}
            className="sort-select"
          >
            <option value="naujausi">Rikiuoti: Naujausi</option>
            <option value="kaina-asc">Kaina: nuo mažiausios</option>
            <option value="kaina-desc">Kaina: nuo didžiausios</option>
          </select>
        </div>
      </div>

      {filtruotiDarbai.length === 0 ? (
        <div className="no-results">
          <p>Pagal jūsų paieškos kriterijus darbų nerasta.</p>
          <button
            type="button"
            className="reset-btn"
            onClick={() => {
              setPasirinktasZanras("Visi");
              setPaieska("");
              setRikiavimas("naujausi");
              setSleptiParduotus(false);
              setSearchParams({});
            }}
          >
            Išvalyti filtrus
          </button>
        </div>
      ) : (
        <div className="darbai-grid">
          {filtruotiDarbai.map((darbas, index) => {
            const workId = darbas.id || darbas._id;
            const workImg = darbas.nuotraukos?.[0] || FALLBACK_ARTWORK_IMG;
            const promoted =
              !darbas.isParduotas && isPromotedActive(darbas.iskeltasIki);

            return (
              <div
                key={workId || `work-${index}`}
                className="darbas-card"
                onClick={() =>
                  workId && navigate(`/menininku-darbai/${workId}`)
                }
              >
                <div className="darbas-img-wrapper">
                  <img
                    src={workImg}
                    alt={darbas.pavadinimas || "Meno kūrinys"}
                    onError={(e) => {
                      if (e.currentTarget.src !== FALLBACK_ARTWORK_IMG) {
                        e.currentTarget.src = FALLBACK_ARTWORK_IMG;
                      }
                    }}
                  />
                  {darbas.isParduotas ? (
                    <span className="darbas-sold-badge">Parduota</span>
                  ) : promoted ? (
                    <span className="darbas-badge">★ Iškeltas</span>
                  ) : (
                    darbas.kategorija && (
                      <span className="darbas-badge">{darbas.kategorija}</span>
                    )
                  )}
                </div>

                <div className="darbas-info">
                  <h3>{darbas.pavadinimas}</h3>
                  <p className="darbas-author">
                    {darbas.autorius}
                    {darbas.matmenys ? ` · ${darbas.matmenys}` : ""}
                  </p>
                  <div className="darbas-footer">
                    <span className="darbas-price">
                      {Number(darbas.kaina || 0).toFixed(2)} €
                    </span>
                    <span className="darbas-more">Plačiau →</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default MenininkuDarbai;
