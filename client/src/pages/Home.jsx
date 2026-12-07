import React, { useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useFetch } from "../hooks/useFetch";
import "./Home.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";
const FALLBACK_ARTWORK_IMG =
  "https://placehold.co/500x500?text=Nera+Nuotraukos";

const getImageUrl = (imgPath, fallback = "") => {
  if (!imgPath || typeof imgPath !== "string") return fallback;
  const trimmed = imgPath.trim();
  if (!trimmed) return fallback;
  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("blob:")
  ) {
    return trimmed;
  }
  return `${API_URL}${trimmed.startsWith("/") ? "" : "/"}${trimmed}`;
};

const extractList = (raw, keys) => {
  if (Array.isArray(raw)) return raw;
  if (raw && typeof raw === "object") {
    for (const key of keys) {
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

const shuffleArray = (list) => {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

const Home = () => {
  const navigate = useNavigate();

  const { data: rawDarbai, loading: darbaiLoading } = useFetch(
    `${API_URL}/api/products`,
  );
  const { data: rawMenininkai, loading: menininkaiLoading } = useFetch(
    `${API_URL}/api/users`,
  );

  const allDarbai = useMemo(
    () => extractList(rawDarbai, ["products", "darbai", "data"]),
    [rawDarbai],
  );
  const allMenininkai = useMemo(
    () => extractList(rawMenininkai, ["users", "menininkai", "data"]),
    [rawMenininkai],
  );

  const rodytiniDarbai = useMemo(() => {
    const available = allDarbai.filter((d) => !d?.isParduotas);
    const sold = allDarbai.filter((d) => Boolean(d?.isParduotas));

    const promotedAvailable = shuffleArray(
      available.filter((d) => isPromotedActive(d?.iskeltasIki)),
    );
    const regularAvailable = shuffleArray(
      available.filter((d) => !isPromotedActive(d?.iskeltasIki)),
    );

    return [...promotedAvailable, ...regularAvailable, ...sold].slice(0, 8);
  }, [allDarbai]);

  const menininkai = useMemo(() => {
    const promotedArtists = shuffleArray(
      allMenininkai.filter((m) => isPromotedActive(m?.iskeltasIki)),
    );
    const regularArtists = shuffleArray(
      allMenininkai.filter((m) => !isPromotedActive(m?.iskeltasIki)),
    );

    return [...promotedArtists, ...regularArtists].slice(0, 6);
  }, [allMenininkai]);

  return (
    <div className="home-container">
      <section className="hero-minimal">
        <div className="hero-minimal-inner">
          <span className="hero-tag">Tiesiogiai iš kūrėjų studijų</span>
          <h1>Atraskite ir įsigykite originalų meną be tarpininkų</h1>
          <p>
            Paprasta platforma menininkams parduoti savo kūrinius, o meno
            mylėtojams – rasti vienetinius darbus su patogiu pristatymu per
            kurjerius.
          </p>
          <div className="hero-actions">
            <Link to="/menininku-darbai" className="btn-solid">
              Naršyti kūrinius
            </Link>
            <Link to="/ikelti-preke" className="btn-outline">
              Įkelti savo darbą
            </Link>
          </div>
        </div>
      </section>

      <section className="home-section">
        <div className="section-header">
          <div>
            <h2>Kūriniai</h2>
            <p className="section-subtitle">
              Iškelti ir atsitiktine tvarka atrinkti originalūs darbai
            </p>
          </div>
          <Link to="/menininku-darbai" className="view-all-link">
            Visi kūriniai ({allDarbai.length}) →
          </Link>
        </div>

        {darbaiLoading ? (
          <div className="loading-state">Kraunami kūriniai...</div>
        ) : (
          <div className="featured-grid">
            {rodytiniDarbai.map((darbas, index) => {
              const workId = darbas.id || darbas._id;
              const workImg = getImageUrl(
                darbas.nuotraukos?.[0],
                FALLBACK_ARTWORK_IMG,
              );
              const promoted =
                !darbas.isParduotas && isPromotedActive(darbas.iskeltasIki);

              return (
                <div
                  key={workId || `featured-${index}`}
                  className={`featured-card ${
                    darbas.isParduotas ? "featured-card--sold" : ""
                  } ${promoted ? "featured-card--promoted" : ""}`}
                  onClick={() =>
                    workId && navigate(`/menininku-darbai/${workId}`)
                  }
                >
                  <div className="card-image-wrapper">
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
                      <span className="home-sold-badge">Parduota</span>
                    ) : promoted ? (
                      <span className="home-promo-badge">★ Iškeltas</span>
                    ) : (
                      darbas.kategorija && (
                        <span className="card-category">
                          {darbas.kategorija}
                        </span>
                      )
                    )}
                  </div>
                  <div className="card-details">
                    <div className="card-top-row">
                      <span className="card-price">
                        {Number(darbas.kaina || 0).toFixed(2)} €
                      </span>
                      <span className="card-shipping">
                        {darbas.isParduotas
                          ? "Parduota"
                          : promoted
                            ? "★ Iškeltas"
                            : "📦 Kurjeriu"}
                      </span>
                    </div>
                    <h3>{darbas.pavadinimas}</h3>
                    <p className="card-author">
                      {darbas.autorius}
                      {darbas.matmenys ? ` · ${darbas.matmenys}` : ""}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="home-section">
        <div className="section-header">
          <div>
            <h2>Kūrėjai</h2>
            <p className="section-subtitle">
              Iškelti ir atsitiktine tvarka rodomi platformos menininkai
            </p>
          </div>
          <Link to="/menininkai" className="view-all-link">
            Visi menininkai →
          </Link>
        </div>

        {menininkaiLoading ? (
          <div className="loading-state">Kraunami menininkai...</div>
        ) : (
          <div className="artists-mini-grid">
            {menininkai.map((m, index) => {
              const artistId = m._id || m.id;
              const artistName = m.name || m.vardas || "Menininkas";
              const fallbackAvatar = `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(
                artistName,
              )}`;
              const artistAvatar = getImageUrl(
                m.profileImage || m.nuotrauka,
                fallbackAvatar,
              );
              const promoted = isPromotedActive(m?.iskeltasIki);

              return (
                <div
                  key={artistId || `artist-${index}`}
                  className={`artist-mini-card ${
                    promoted ? "artist-mini-card--promoted" : ""
                  }`}
                  onClick={() =>
                    artistId && navigate(`/menininkai/${artistId}`)
                  }
                >
                  <img
                    src={artistAvatar}
                    alt={artistName}
                    className="artist-mini-avatar"
                    onError={(e) => {
                      if (e.currentTarget.src !== fallbackAvatar) {
                        e.currentTarget.src = fallbackAvatar;
                      }
                    }}
                  />
                  <h4>{artistName}</h4>
                  <p className="artist-mini-genre">
                    {promoted ? "★ Iškeltas kūrėjas · " : ""}
                    {Array.isArray(m.zanrai) && m.zanrai.length > 0
                      ? m.zanrai.slice(0, 2).join(", ")
                      : "Menininkas"}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="home-section">
        <div className="cta-minimal">
          <div>
            <h2>Turite sukūrę darbų?</h2>
            <p>
              Įkelkite kūrinius per kelias minutes, nustatykite kainą ir
              išsiųskite pirkėjui patogiu kurjeriu.
            </p>
          </div>
          <Link to="/register" className="btn-solid">
            Pradėti parduoti
          </Link>
        </div>
      </section>
    </div>
  );
};

export default Home;
