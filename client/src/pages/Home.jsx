import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { useFetch } from "../hooks/useFetch";
import "./Home.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

const getWeekNumber = (date = new Date()) => {
  const startOfYear = new Date(date.getFullYear(), 0, 1);
  const pastDaysOfYear = (date - startOfYear) / 86400000;
  return Math.ceil((pastDaysOfYear + startOfYear.getDay() + 1) / 7);
};

const Home = () => {
  const navigate = useNavigate();

  const { data: allDarbai, loading: darbaiLoading } = useFetch(
    `${API_URL}/api/products`,
  );
  const { data: allMenininkai, loading: menininkaiLoading } = useFetch(
    `${API_URL}/api/users`,
  );

  const naujausiDarbai = allDarbai ? allDarbai.slice(-8).reverse() : [];
  const menininkai = allMenininkai ? allMenininkai.slice(0, 4) : [];

  const kandidatai = (allMenininkai || []).filter(
    (m) => m.noriSavaitesMenininko === true,
  );
  const savaitesMenininkaiPool =
    kandidatai.length > 0 ? kandidatai : allMenininkai || [];

  const savaitesMenininkas =
    savaitesMenininkaiPool.length > 0
      ? savaitesMenininkaiPool[getWeekNumber() % savaitesMenininkaiPool.length]
      : null;

  const savaitesMenininkoDarbai =
    savaitesMenininkas && allDarbai
      ? allDarbai
          .filter(
            (d) =>
              d.autorius &&
              savaitesMenininkas.name &&
              d.autorius.toLowerCase() ===
                savaitesMenininkas.name.toLowerCase(),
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
                    `https://api.dicebear.com/7.x/bottts/svg?seed=${savaitesMenininkas.name}`
                  }
                  alt={savaitesMenininkas.name}
                  className="spotlight-avatar"
                />
                <div>
                  <h2>{savaitesMenininkas.name}</h2>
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

              <Link
                to={`/menininkai/${savaitesMenininkas._id}`}
                className="spotlight-link"
              >
                Peržiūrėti visą profilį →
              </Link>
            </div>

            <div className="spotlight-works">
              {savaitesMenininkoDarbai.length > 0 ? (
                savaitesMenininkoDarbai.map((darbas) => (
                  <div
                    key={darbas.id}
                    className="spotlight-work-card"
                    onClick={() => navigate(`/menininku-darbai/${darbas.id}`)}
                  >
                    <div className="spotlight-work-img">
                      <img
                        src={
                          darbas.nuotraukos?.[0] ||
                          "https://placehold.co/400x400?text=Nėra+Nuotraukos"
                        }
                        alt={darbas.pavadinimas}
                      />
                    </div>
                    <div className="spotlight-work-meta">
                      <h4>{darbas.pavadinimas}</h4>
                      <span>{darbas.kaina} €</span>
                    </div>
                  </div>
                ))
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
            Visi kūriniai ({allDarbai ? allDarbai.length : 0}) →
          </Link>
        </div>

        {darbaiLoading ? (
          <div className="loading-state">Kraunami naujausi darbai...</div>
        ) : (
          <div className="featured-grid">
            {naujausiDarbai.map((darbas) => (
              <div
                key={darbas.id}
                className="featured-card"
                onClick={() => navigate(`/menininku-darbai/${darbas.id}`)}
              >
                <div className="card-image-wrapper">
                  <img
                    src={
                      darbas.nuotraukos?.[0] ||
                      "https://placehold.co/500x500?text=Nėra+Nuotraukos"
                    }
                    alt={darbas.pavadinimas}
                  />
                  {darbas.isParduotas ? (
                    <span className="home-sold-badge">Parduota</span>
                  ) : (
                    darbas.kategorija && (
                      <span className="card-category">{darbas.kategorija}</span>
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
            ))}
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
            {menininkai.map((m) => (
              <div
                key={m._id}
                className="artist-mini-card"
                onClick={() => navigate(`/menininkai/${m._id}`)}
              >
                <img
                  src={
                    m.profileImage ||
                    `https://api.dicebear.com/7.x/bottts/svg?seed=${m.name}`
                  }
                  alt={m.name}
                  className="artist-mini-avatar"
                />
                <h4>{m.name}</h4>
                <p className="artist-mini-genre">
                  {Array.isArray(m.zanrai) && m.zanrai.length > 0
                    ? m.zanrai.slice(0, 2).join(", ")
                    : "Menininkas"}
                </p>
              </div>
            ))}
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
