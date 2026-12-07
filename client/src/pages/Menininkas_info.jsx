import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import "./Menininkas_info.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";
const FALLBACK_ARTWORK_IMG =
  "https://placehold.co/500x500?text=Nera+Nuotraukos";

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

const MenininkasInfo = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [menininkas, setMenininkas] = useState(null);
  const [darbai, setDarbai] = useState([]);
  const [loading, setLoading] = useState(true);
  const [rodytiKontaktus, setRodytiKontaktus] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setMenininkas(null);
    setDarbai([]);
    setRodytiKontaktus(false);

    const loadArtistAndWorks = async () => {
      try {
        const [usersRes, productsRes] = await Promise.all([
          fetch(`${API_URL}/api/users`, { signal: controller.signal }),
          fetch(`${API_URL}/api/products`, { signal: controller.signal }),
        ]);

        if (!usersRes.ok || !productsRes.ok) {
          throw new Error("Nepavyko gauti duomenų iš serverio.");
        }

        const [rawUsers, rawProducts] = await Promise.all([
          usersRes.json(),
          productsRes.json(),
        ]);

        if (controller.signal.aborted) return;

        const usersList = extractList(rawUsers, [
          "users",
          "menininkai",
          "data",
        ]);
        const productsList = extractList(rawProducts, [
          "products",
          "darbai",
          "data",
        ]);

        const surastas = usersList.find(
          (u) => String(u?._id) === String(id) || String(u?.id) === String(id),
        );

        setMenininkas(surastas || null);

        if (surastas) {
          const artistName = (surastas.name || surastas.vardas || "")
            .trim()
            .toLowerCase();
          const menininkoDarbai = artistName
            ? productsList
                .filter(
                  (p) =>
                    typeof p?.autorius === "string" &&
                    p.autorius.trim().toLowerCase() === artistName,
                )
                .sort((a, b) => {
                  const aPromo =
                    !a?.isParduotas && isPromotedActive(a?.iskeltasIki);
                  const bPromo =
                    !b?.isParduotas && isPromotedActive(b?.iskeltasIki);
                  if (aPromo !== bPromo) return aPromo ? -1 : 1;
                  return (Number(b?.id) || 0) - (Number(a?.id) || 0);
                })
            : [];
          setDarbai(menininkoDarbai);
        }
      } catch (err) {
        if (err.name !== "AbortError" && !controller.signal.aborted) {
          console.error("Klaida kraunant duomenis:", err);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    loadArtistAndWorks();

    return () => controller.abort();
  }, [id]);

  if (loading) {
    return <div className="artist-info-status">Kraunama informacija...</div>;
  }

  if (!menininkas) {
    return <div className="artist-info-status">Menininkas nerastas</div>;
  }

  const artistName = menininkas.name || menininkas.vardas || "Menininkas";
  const fallbackAvatar = `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(
    artistName,
  )}`;
  const avatarSrc =
    menininkas.profileImage || menininkas.nuotrauka || fallbackAvatar;

  return (
    <div className="artist-info-container">
      <div className="artist-info-card">
        <img
          src={avatarSrc}
          alt={artistName}
          className="artist-info-avatar"
          onError={(e) => {
            if (e.currentTarget.src !== fallbackAvatar) {
              e.currentTarget.src = fallbackAvatar;
            }
          }}
        />

        <div className="artist-info-details">
          <h1>{artistName}</h1>

          {Array.isArray(menininkas.zanrai) && menininkas.zanrai.length > 0 && (
            <div className="artist-info-genres">
              {menininkas.zanrai.map((z, idx) => (
                <span key={`${z}-${idx}`} className="artist-genre-badge">
                  {z}
                </span>
              ))}
            </div>
          )}

          {menininkas.aprasymas && (
            <p className="artist-info-bio">{menininkas.aprasymas}</p>
          )}

          <button
            type="button"
            className="artist-contact-btn"
            onClick={() => setRodytiKontaktus((prev) => !prev)}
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
            {darbai.map((darbas, index) => {
              const workId = darbas.id || darbas._id;
              const workImg = darbas.nuotraukos?.[0] || FALLBACK_ARTWORK_IMG;

              return (
                <div
                  key={workId || `work-${index}`}
                  className="artist-work-card"
                  onClick={() =>
                    workId && navigate(`/menininku-darbai/${workId}`)
                  }
                >
                  <div className="work-img-wrap">
                    <img
                      src={workImg}
                      alt={darbas.pavadinimas || "Meno kūrinys"}
                      onError={(e) => {
                        if (e.currentTarget.src !== FALLBACK_ARTWORK_IMG) {
                          e.currentTarget.src = FALLBACK_ARTWORK_IMG;
                        }
                      }}
                    />
                    {darbas.kategorija && (
                      <span className="work-category">{darbas.kategorija}</span>
                    )}
                  </div>
                  <div className="work-card-info">
                    <h3>{darbas.pavadinimas}</h3>
                    <p className="work-price">
                      {darbas.isParduotas
                        ? "Parduotas"
                        : `${Number(darbas.kaina || 0).toFixed(2)} €`}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default MenininkasInfo;
