import React, { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useFetch } from "../hooks/useFetch";
import "./Menininkai.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

const getImageUrl = (imgPath) => {
  if (!imgPath || typeof imgPath !== "string") return "";
  const trimmed = imgPath.trim();
  if (!trimmed) return "";
  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("blob:")
  ) {
    return trimmed;
  }
  return `${API_URL}${trimmed.startsWith("/") ? "" : "/"}${trimmed}`;
};

const extractUsers = (raw) => {
  if (Array.isArray(raw)) return raw;
  if (raw && typeof raw === "object") {
    for (const key of ["users", "menininkai", "data"]) {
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

const Menininkai = () => {
  const {
    data: rawMenininkai,
    loading,
    error,
  } = useFetch(`${API_URL}/api/users`);
  const navigate = useNavigate();

  const [pasirinktasZanras, setPasirinktasZanras] = useState("Visi");
  const [paieska, setPaieska] = useState("");

  const menininkaiList = useMemo(
    () => extractUsers(rawMenininkai),
    [rawMenininkai],
  );

  const zanrai = useMemo(
    () => [
      "Visi",
      ...new Set(
        menininkaiList
          .flatMap((m) => (Array.isArray(m?.zanrai) ? m.zanrai : []))
          .filter(Boolean),
      ),
    ],
    [menininkaiList],
  );

  const filtruotiMenininkai = useMemo(() => {
    const paieskosFraze = paieska.trim().toLowerCase();

    return menininkaiList
      .filter((m) => {
        const mZanrai = Array.isArray(m?.zanrai) ? m.zanrai : [];
        const atitinkaZanra =
          pasirinktasZanras === "Visi" || mZanrai.includes(pasirinktasZanras);
        const artistName = m?.name || m?.vardas || "";
        const atitinkaPaieska =
          !paieskosFraze ||
          artistName.toLowerCase().includes(paieskosFraze) ||
          m?.aprasymas?.toLowerCase().includes(paieskosFraze);

        return atitinkaZanra && atitinkaPaieska;
      })
      .sort((a, b) => {
        const aPromo = isPromotedActive(a?.iskeltasIki);
        const bPromo = isPromotedActive(b?.iskeltasIki);
        if (aPromo !== bPromo) return aPromo ? -1 : 1;
        return 0;
      });
  }, [menininkaiList, pasirinktasZanras, paieska]);

  if (loading) {
    return <div className="menininkai-status">Kraunami menininkai...</div>;
  }

  if (error) {
    return <div className="menininkai-status">Klaida: {error}</div>;
  }

  return (
    <div className="menininkai-container">
      <div className="menininkai-header">
        <h1>Mūsų menininkai</h1>
        <p className="menininkai-subtitle">
          Susipažinkite su kūrėjais, jų stiliumi ir istorijomis
        </p>
      </div>

      <div className="menininkai-controls">
        <div className="search-box">
          <input
            type="text"
            placeholder="Ieškoti menininko pagal vardą..."
            value={paieska}
            onChange={(e) => setPaieska(e.target.value)}
            className="search-input"
          />
          {paieska && (
            <button
              type="button"
              className="clear-search"
              onClick={() => setPaieska("")}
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
              onClick={() => setPasirinktasZanras(zanras)}
            >
              {zanras}
            </button>
          ))}
        </div>
      </div>

      {filtruotiMenininkai.length === 0 ? (
        <div className="no-results">
          <p>Pagal jūsų kriterijus menininkų nerasta.</p>
          <button
            type="button"
            className="reset-btn"
            onClick={() => {
              setPasirinktasZanras("Visi");
              setPaieska("");
            }}
          >
            Išvalyti filtrus
          </button>
        </div>
      ) : (
        <div className="menininkai-grid">
          {filtruotiMenininkai.map((m, index) => {
            const artistId = m._id || m.id;
            const artistName = m.name || m.vardas || "Menininkas";
            const fallbackAvatar = `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(
              artistName,
            )}`;
            const avatarSrc =
              getImageUrl(m.profileImage || m.nuotrauka) || fallbackAvatar;
            const promoted = isPromotedActive(m?.iskeltasIki);

            return (
              <div
                key={artistId || `artist-${index}`}
                className="menininkas-card"
              >
                <div className="menininkas-card-top">
                  <img
                    src={avatarSrc}
                    alt={artistName}
                    className="menininkas-avatar"
                    onError={(e) => {
                      if (e.currentTarget.src !== fallbackAvatar) {
                        e.currentTarget.src = fallbackAvatar;
                      }
                    }}
                  />
                  {Array.isArray(m.zanrai) && m.zanrai.length > 0 && (
                    <div className="menininkas-genres">
                      {m.zanrai.slice(0, 3).map((z, idx) => (
                        <span key={`${z}-${idx}`} className="genre-tag">
                          {z}
                        </span>
                      ))}
                      {m.zanrai.length > 3 && (
                        <span className="genre-tag">
                          +{m.zanrai.length - 3}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className="menininkas-card-body">
                  <h3>
                    {artistName} {promoted ? "★" : ""}
                  </h3>
                  {m.aprasymas && (
                    <p className="menininkas-bio">
                      {m.aprasymas.length > 95
                        ? `${m.aprasymas.slice(0, 95)}...`
                        : m.aprasymas}
                    </p>
                  )}
                </div>

                <div className="menininkas-card-footer">
                  <button
                    type="button"
                    className="btn-artist-profile"
                    onClick={() =>
                      artistId && navigate(`/menininkai/${artistId}`)
                    }
                  >
                    Peržiūrėti profilį →
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default Menininkai;
