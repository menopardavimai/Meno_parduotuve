import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import "./DarboInfo.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";
const FALLBACK_ARTWORK_IMG =
  "https://placehold.co/500x500?text=Nera+Nuotraukos";

const DarboInfo = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [menininkas, setMenininkas] = useState(null);
  const [produktas, setProduktas] = useState(null);
  const [loading, setLoading] = useState(true);
  const [pagrindineFoto, setPagrindineFoto] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setProduktas(null);
    setMenininkas(null);
    setPagrindineFoto("");

    const loadProductAndArtist = async () => {
      try {
        const res = await fetch(`${API_URL}/api/products`, {
          signal: controller.signal,
        });
        if (!res.ok) {
          throw new Error(`Nepavyko gauti kūrinių (${res.status})`);
        }

        const rawData = await res.json();
        const productsList = Array.isArray(rawData)
          ? rawData
          : Array.isArray(rawData?.products)
            ? rawData.products
            : [];

        const surastasProduktas = productsList.find(
          (p) => String(p.id) === String(id) || String(p._id) === String(id),
        );

        if (controller.signal.aborted) return;

        setProduktas(surastasProduktas || null);

        if (surastasProduktas) {
          const photos = Array.isArray(surastasProduktas.nuotraukos)
            ? surastasProduktas.nuotraukos
            : [];
          if (photos.length > 0) {
            setPagrindineFoto(photos[0]);
          }

          if (surastasProduktas.autorius) {
            try {
              const authorRes = await fetch(
                `${API_URL}/api/users/search?vardas=${encodeURIComponent(
                  surastasProduktas.autorius,
                )}`,
                { signal: controller.signal },
              );
              if (!authorRes.ok) throw new Error("Autorius nerastas");
              const authorData = await authorRes.json();

              if (
                !controller.signal.aborted &&
                authorData &&
                !authorData.message
              ) {
                setMenininkas(authorData);
              }
            } catch {
              if (!controller.signal.aborted) {
                setMenininkas({
                  vardas: surastasProduktas.autorius,
                  zanras: "Menininkas",
                  nuotrauka: `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(
                    surastasProduktas.autorius,
                  )}`,
                });
              }
            }
          }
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

    loadProductAndArtist();

    return () => controller.abort();
  }, [id]);

  if (loading) {
    return <div className="product-info-status">Kraunama informacija...</div>;
  }

  if (!produktas) {
    return <div className="product-info-status">Kūrinys nerastas</div>;
  }

  const galleryPhotos = Array.isArray(produktas.nuotraukos)
    ? produktas.nuotraukos
    : [];
  const activePhoto =
    pagrindineFoto || galleryPhotos[0] || FALLBACK_ARTWORK_IMG;

  return (
    <div className="product-info-container">
      <div className="product-info-card">
        <div className="product-info-header-block">
          <div className="product-info-title">
            <h1>{produktas.pavadinimas}</h1>
          </div>

          <div className="product-info-main-img-wrap">
            <img
              src={activePhoto}
              alt={produktas.pavadinimas || "Meno kūrinys"}
              className="product-info-main-img"
              onError={(e) => {
                if (e.currentTarget.src !== FALLBACK_ARTWORK_IMG) {
                  e.currentTarget.src = FALLBACK_ARTWORK_IMG;
                }
              }}
            />
          </div>

          {galleryPhotos.length > 0 && (
            <div className="product-info-gallery">
              {galleryPhotos.map((url, index) => (
                <img
                  key={`${url}-${index}`}
                  src={url}
                  alt={`Nuotrauka ${index + 1}`}
                  className={`product-info-gallery-img ${
                    activePhoto === url
                      ? "product-info-gallery-img--active"
                      : ""
                  }`}
                  onClick={() => setPagrindineFoto(url)}
                  onError={(e) => {
                    if (e.currentTarget.src !== FALLBACK_ARTWORK_IMG) {
                      e.currentTarget.src = FALLBACK_ARTWORK_IMG;
                    }
                  }}
                />
              ))}
            </div>
          )}
        </div>

        <div>
          <div className="product-info-meta-block">
            <p className="product-info-author">
              Kūrinio autorius: {produktas.autorius}
            </p>
            <p className="product-info-price">
              {Number(produktas.kaina || 0).toFixed(2)} €
            </p>
            <p>
              Būsena:{" "}
              <strong>
                {produktas.isParduotas ? "Parduotas" : "Parduodamas"}
              </strong>
            </p>
            <p>Žanras: {produktas.kategorija}</p>
            {produktas.matmenys && <p>Matmenys: {produktas.matmenys}</p>}
            {produktas.metai && <p>Metai: {produktas.metai}</p>}
          </div>
          <div className="product-info-description">
            <p className="product-info-description-title">Aprašymas</p>
            <p className="product-info-description-text">{produktas.aprasas}</p>
          </div>
        </div>

        <button
          className="product-info-buy-btn"
          disabled={Boolean(produktas.isParduotas)}
          onClick={() =>
            navigate("/isigyti", {
              state: { produktas, pagrindineFoto: activePhoto },
            })
          }
        >
          {produktas.isParduotas ? "Kūrinys parduotas" : "Įsigyti"}
        </button>
      </div>

      {menininkas && (
        <div className="product-info-artist-box">
          <div className="product-info-artist-card">
            <div className="product-info-artist-details">
              <p className="product-info-artist-header">Kūrinio autorius</p>
              <h3 className="product-info-artist-name">{menininkas.vardas}</h3>
            </div>
            <div className="product-info-artist-img-frame">
              <img
                className="product-info-artist-img"
                src={
                  menininkas.nuotrauka ||
                  `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(
                    menininkas.vardas || "default",
                  )}`
                }
                alt={menininkas.vardas || "Menininkas"}
                onError={(e) => {
                  const fallbackAvatar =
                    "https://api.dicebear.com/7.x/bottts/svg?seed=err";
                  if (e.currentTarget.src !== fallbackAvatar) {
                    e.currentTarget.src = fallbackAvatar;
                  }
                }}
              />
            </div>
            {(menininkas.id || menininkas._id) && (
              <div className="product-info-artist-actions">
                <button
                  className="product-info-artist-btn"
                  onClick={() =>
                    navigate(`/menininkai/${menininkas.id || menininkas._id}`)
                  }
                >
                  Daugiau info
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default DarboInfo;
