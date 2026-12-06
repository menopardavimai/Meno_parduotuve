import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { useFetch } from "../hooks/useFetch";
import "./Home.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";
const FALLBACK_ARTWORK_IMG =
  "https://placehold.co/500x500?text=Nera+Nuotraukos";

const getWeekNumber = (date = new Date()) => {
  const startOfYear = new Date(date.getFullYear(), 0, 1);
  const pastDaysOfYear = (date - startOfYear) / 86400000;
  return Math.ceil((pastDaysOfYear + startOfYear.getDay() + 1) / 7);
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

const Home = () => {
  const navigate = useNavigate();

  const { data: rawDarbai, loading: darbaiLoading } = useFetch(
    `${API_URL}/api/products`,
  );
  const { data: rawMenininkai, loading: menininkaiLoading } = useFetch(
    `${API_URL}/api/users`,
  );

  const allDarbai = extractList(rawDarbai, ["products", "darbai", "data"]);
  const allMenininkai = extractList(rawMenininkai, [
    "users",
    "menininkai",
    "data",
  ]);

  const naujausiDarbai = allDarbai.slice(-8).reverse();
  const menininkai = allMenininkai.slice(0, 4);

  const kandidatai = allMenininkai.filter(
    (m) => m?.noriSavaitesMenininko === true,
  );
  const savaitesMenininkaiPool =
    kandidatai.length > 0 ? kandidatai : allMenininkai;

  const savaitesMenininkas =
    savaitesMenininkaiPool.length > 0
      ? savaitesMenininkaiPool[getWeekNumber() % savaitesMenininkaiPool.length]
      : null;

  const spotlightArtistName =
    savaitesMenininkas?.name || savaitesMenininkas?.vardas || "";
  const spotlightArtistId = savaitesMenininkas?._id || savaitesMenininkas?.id;

  const savaitesMenininkoDarbai =
    savaitesMenininkas && spotlightArtistName
      ? allDarbai
          .filter(
            (d) =>
              typeof d?.autorius === "string" &&
              d.autorius.trim().toLowerCase() ===
                spotlightArtistName.trim().toLowerCase(),
          )
          .slice(0, 3)
      : [];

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

      {!menininkaiLoading && savaitesMenininkas && (
        <section className="home-section">
          <div className="artist-spotlight">
            <div className="spotlight-profile">
              <span className="spotlight-label">Savaitės menininkas</span>
              <div className="spotlight-header">
                <img
                  src={
                    savaitesMenininkas.profileImage ||
                    savaitesMenininkas.nuotrauka ||
                    `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(
                      spotlightArtistName || "artist",
                    )}`
                  }
                  alt={spotlightArtistName || "Menininkas"}
                  className="spotlight-avatar"
                  onError={(e) => {
                    const fallback = `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(
                      spotlightArtistName || "artist",
                    )}`;
                    if (e.currentTarget.src !== fallback) {
                      e.currentTarget.src = fallback;
                    }
                  }}
                />
                <div>
                  <h2>{spotlightArtistName}</h2>
                  {Array.isArray(savaitesMenininkas.zanrai) &&
                    savaitesMenininkas.zanrai.length > 0 && (
                      <p className="spotlight-genres">
                        {savaitesMenininkas.zanrai.join(" · ")}
                      </p>
                    )}
                </div>
              </div>

              <p className="spotlight-bio">
                {savaitesMenininkas.aprasymas ||
                  "Kūrėjas dalijasi savo autentiškais darbais ir kviečia susipažinti su kūryba iš arčiau."}
              </p>

              {spotlightArtistId && (
                <Link
                  to={`/menininkai/${spotlightArtistId}`}
                  className="spotlight-link"
                >
                  Peržiūrėti visą profilį →
                </Link>
              )}
            </div>

            <div className="spotlight-works">
              {savaitesMenininkoDarbai.length > 0 ? (
                savaitesMenininkoDarbai.map((darbas, index) => {
                  const workId = darbas.id || darbas._id;
                  const workImg =
                    darbas.nuotraukos?.[0] || FALLBACK_ARTWORK_IMG;

                  return (
                    <div
                      key={workId || `spotlight-${index}`}
                      className="spotlight-work-card"
                      onClick={() =>
                        workId && navigate(`/menininku-darbai/${workId}`)
                      }
                    >
                      <div className="spotlight-work-img">
                        <img
                          src={workImg}
                          alt={darbas.pavadinimas || "Meno kūrinys"}
                          onError={(e) => {
                            if (e.currentTarget.src !== FALLBACK_ARTWORK_IMG) {
                              e.currentTarget.src = FALLBACK_ARTWORK_IMG;
                            }
                          }}
                        />
                      </div>
                      <div className="spotlight-work-meta">
                        <h4>{darbas.pavadinimas}</h4>
                        <span>{darbas.kaina} €</span>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="spotlight-empty">
                  <p>Šis menininkas netrukus įkels naujų darbų.</p>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      <section className="home-section">
        <div className="section-header">
          <div>
            <h2>Naujausi kūriniai</h2>
            <p className="section-subtitle">
              Ką tik įkelti originalūs darbai, paruošti siuntimui
            </p>
          </div>
          <Link to="/menininku-darbai" className="view-all-link">
            Visi kūriniai ({allDarbai.length}) →
          </Link>
        </div>

        {darbaiLoading ? (
          <div className="loading-state">Kraunami naujausi darbai...</div>
        ) : (
          <div className="featured-grid">
            {naujausiDarbai.map((darbas, index) => {
              const workId = darbas.id || darbas._id;
              const workImg = darbas.nuotraukos?.[0] || FALLBACK_ARTWORK_IMG;

              return (
                <div
                  key={workId || `featured-${index}`}
                  className={`featured-card ${
                    darbas.isParduotas ? "featured-card--sold" : ""
                  }`}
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
                      <span className="card-price">{darbas.kaina} €</span>
                      <span className="card-shipping">
                        {darbas.isParduotas ? "Parduota" : "📦 Kurjeriu"}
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
              Susipažinkite su platformos menininkais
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
              const artistAvatar =
                m.profileImage ||
                m.nuotrauka ||
                `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(
                  artistName,
                )}`;

              return (
                <div
                  key={artistId || `artist-${index}`}
                  className="artist-mini-card"
                  onClick={() =>
                    artistId && navigate(`/menininkai/${artistId}`)
                  }
                >
                  <img
                    src={artistAvatar}
                    alt={artistName}
                    className="artist-mini-avatar"
                    onError={(e) => {
                      const fallback = `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(
                        artistName,
                      )}`;
                      if (e.currentTarget.src !== fallback) {
                        e.currentTarget.src = fallback;
                      }
                    }}
                  />
                  <h4>{artistName}</h4>
                  <p className="artist-mini-genre">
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
