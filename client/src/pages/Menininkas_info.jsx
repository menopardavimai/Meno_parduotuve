import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import "./Menininkas_info.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

const MenininkasInfo = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [menininkas, setMenininkas] = useState(null);
  const [darbai, setDarbai] = useState([]);
  const [loading, setLoading] = useState(true);
  const [rodytiKontaktus, setRodytiKontaktus] = useState(false);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      fetch(`${API_URL}/api/users`).then((res) => res.json()),
      fetch(`${API_URL}/api/products`).then((res) => res.json()),
    ])
      .then(([usersData, productsData]) => {
        const surastas = usersData.find((u) => u._id === id);
        setMenininkas(surastas);

        if (surastas) {
          const menininkoDarbai = productsData.filter(
            (p) =>
              p.autorius &&
              surastas.name &&
              p.autorius.toLowerCase() === surastas.name.toLowerCase(),
          );
          setDarbai(menininkoDarbai);
        }
      })
      .catch((err) => console.error("Klaida kraunant duomenis:", err))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading)
    return <div className="artist-info-status">Kraunama informacija...</div>;
  if (!menininkas)
    return <div className="artist-info-status">Menininkas nerastas</div>;

  return (
    <div className="artist-info-container">
      <div className="artist-info-card">
        <img
          src={
            menininkas.profileImage ||
            `https://api.dicebear.com/7.x/bottts/svg?seed=${menininkas.name}`
          }
          alt={menininkas.name}
          className="artist-info-avatar"
        />

        <div className="artist-info-details">
          <h1>{menininkas.name}</h1>

          {Array.isArray(menininkas.zanrai) && menininkas.zanrai.length > 0 && (
            <div className="artist-info-genres">
              {menininkas.zanrai.map((z, idx) => (
                <span key={idx} className="artist-genre-badge">
                  {z}
                </span>
              ))}
            </div>
          )}

          {menininkas.aprasymas && (
            <p className="artist-info-bio">{menininkas.aprasymas}</p>
          )}

          <button
            className="artist-contact-btn"
            onClick={() => setRodytiKontaktus(!rodytiKontaktus)}
          >
            {rodytiKontaktus ? "Slėpti kontaktus" : "Susisiekti su menininku"}
          </button>

          {rodytiKontaktus && (
            <div className="artist-contacts-box">
              {menininkas.email && (
                <p>
                  <strong>El. paštas:</strong>{" "}
                  <a href={`mailto:${menininkas.email}`}>{menininkas.email}</a>
                </p>
              )}
              {menininkas.telefonas && (
                <p>
                  <strong>Telefonas:</strong>{" "}
                  <a href={`tel:${menininkas.telefonas}`}>
                    {menininkas.telefonas}
                  </a>
                </p>
              )}
              {!menininkas.email && !menininkas.telefonas && (
                <p>Kontaktinė informacija nenurodyta.</p>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="artist-works-section">
        <h2>Menininko kūriniai ({darbai.length})</h2>
        {darbai.length === 0 ? (
          <p className="no-works-text">
            Šis menininkas dar nėra įkėlęs kūrinių.
          </p>
        ) : (
          <div className="artist-works-grid">
            {darbai.map((darbas) => (
              <div
                key={darbas.id}
                className="artist-work-card"
                onClick={() => navigate(`/menininku-darbai/${darbas.id}`)}
              >
                <div className="work-img-wrap">
                  <img
                    src={
                      darbas.nuotraukos?.[0] ||
                      "https://placehold.co/500x500?text=Nėra+Nuotraukos"
                    }
                    alt={darbas.pavadinimas}
                  />
                  {darbas.kategorija && (
                    <span className="work-category">{darbas.kategorija}</span>
                  )}
                </div>
                <div className="work-card-info">
                  <h3>{darbas.pavadinimas}</h3>
                  <p className="work-price">{darbas.kaina} €</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default MenininkasInfo;
