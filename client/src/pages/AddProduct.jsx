import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { MENO_ZANRAI } from "../constants/genres";
import {
  isNativeMobileApp,
  captureOrPickArtworkPhoto,
} from "../utils/mobileCamera";
import "./AddProduct.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";
const MAX_FILES = 3;
const MAX_FILE_SIZE_BYTES = 8 * 1024 * 1024;

const AddProduct = ({ user }) => {
  const navigate = useNavigate();
  const isNativeApp = isNativeMobileApp();

  const [pavadinimas, setPavadinimas] = useState("");
  const [kaina, setKaina] = useState("");
  const [kategorija, setKategorija] = useState("Tapyba");
  const [matmenys, setMatmenys] = useState("");
  const [metai, setMetai] = useState(new Date().getFullYear());
  const [aprasas, setAprasas] = useState("");
  const [nuotraukos, setNuotraukos] = useState([]);
  const [virselioIndeksas, setVirselioIndeksas] = useState(0);
  const [klaida, setKlaida] = useState("");
  const [loading, setLoading] = useState(false);

  const previewUrls = useMemo(
    () => nuotraukos.map((file) => URL.createObjectURL(file)),
    [nuotraukos],
  );

  useEffect(() => {
    return () => {
      previewUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [previewUrls]);

  const handleFileChange = (e) => {
    const selectedFiles = Array.from(e.target.files || []);
    if (selectedFiles.length === 0) return;

    const remainingSlots = MAX_FILES - nuotraukos.length;
    if (remainingSlots <= 0) {
      setKlaida(
        `Jau pasirinkote maksimalų nuotraukų skaičių (${MAX_FILES} vnt.).`,
      );
      e.target.value = "";
      return;
    }

    if (selectedFiles.length > remainingSlots) {
      setKlaida(
        `Galite įkelti ne daugiau nei ${MAX_FILES} nuotraukas (dar galite pridėti ${remainingSlots} vnt.).`,
      );
      e.target.value = "";
      return;
    }

    const invalidType = selectedFiles.find(
      (file) => !file.type.startsWith("image/"),
    );
    if (invalidType) {
      setKlaida(
        "Visi pasirinkti failai turi būti nuotraukos (JPG, PNG, WEBP ir pan.).",
      );
      e.target.value = "";
      return;
    }

    const tooLarge = selectedFiles.find(
      (file) => file.size > MAX_FILE_SIZE_BYTES,
    );
    if (tooLarge) {
      setKlaida("Kiekviena nuotrauka negali būti didesnė nei 8 MB.");
      e.target.value = "";
      return;
    }

    setKlaida("");
    setNuotraukos((prev) => [...prev, ...selectedFiles].slice(0, MAX_FILES));
    e.target.value = "";
  };

  const handleMobileCameraPick = async () => {
    if (nuotraukos.length >= MAX_FILES) {
      setKlaida(`Galite įkelti ne daugiau nei ${MAX_FILES} nuotraukas.`);
      return;
    }

    try {
      setKlaida("");
      const file = await captureOrPickArtworkPhoto();
      if (!file) return;

      if (file.size > MAX_FILE_SIZE_BYTES) {
        setKlaida("Kiekviena nuotrauka negali būti didesnė nei 8 MB.");
        return;
      }

      setNuotraukos((prev) => [...prev, file].slice(0, MAX_FILES));
    } catch {
      setKlaida(
        "Nepavyko pasiekti kameros arba galerijos. Patikrinkite programėlės leidimus telefono nustatymuose.",
      );
    }
  };

  const handleRemovePhoto = (indexToRemove) => {
    setNuotraukos((prev) => {
      const updated = prev.filter((_, idx) => idx !== indexToRemove);
      setVirselioIndeksas((prevCover) => {
        if (updated.length === 0) return 0;
        if (prevCover === indexToRemove) return 0;
        if (prevCover > indexToRemove) return prevCover - 1;
        return prevCover;
      });
      return updated;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setKlaida("");

    const token = localStorage.getItem("token");
    if (!token) {
      setKlaida("Norėdami įkelti kūrinį, pirmiausia prisijunkite.");
      return;
    }

    if (nuotraukos.length === 0) {
      setKlaida("Privalote įkelti bent vieną kūrinio nuotrauką.");
      return;
    }

    const authorName = user?.vardas || user?.name || "";
    if (!authorName.trim()) {
      setKlaida("Nepavyko nustatyti autoriaus vardo. Prisijunkite iš naujo.");
      return;
    }

    setLoading(true);

    try {
      const formData = new FormData();
      formData.append("pavadinimas", pavadinimas.trim());
      formData.append("autorius", authorName.trim());
      formData.append("kaina", String(kaina));
      formData.append("kategorija", kategorija);
      formData.append("matmenys", matmenys.trim());
      if (metai) formData.append("metai", String(metai));
      formData.append("aprasas", aprasas.trim());
      formData.append("virselioIndeksas", String(virselioIndeksas));

      nuotraukos.forEach((file) => {
        formData.append("nuotraukos", file);
      });

      const response = await fetch(`${API_URL}/api/products`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      const text = await response.text();
      let data = {};
      try {
        data = text ? JSON.parse(text) : {};
      } catch {
        throw new Error(
          `Serveris grąžino ne JSON (${response.status}): ${text.slice(0, 120)}`,
        );
      }

      if (response.ok && (data.success || data.product || data._id)) {
        navigate("/menininku-darbai");
      } else {
        setKlaida(
          data.message || `Nepavyko įkelti kūrinio (${response.status}).`,
        );
      }
    } catch (err) {
      setKlaida(err.message || "Serverio klaida. Bandykite vėliau.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="add-product-container">
      <div className="add-product-box">
        <h1>Įkelti naują kūrinį</h1>
        <p className="add-product-subtitle">
          Pristatykite savo darbą galerijos lankytojams
        </p>

        {klaida && <div className="add-product-error">{klaida}</div>}

        <form className="add-product-form" onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="prod-title">Kūrinio pavadinimas *</label>
            <input
              id="prod-title"
              type="text"
              placeholder="Pvz., Rudens melancholija"
              value={pavadinimas}
              onChange={(e) => setPavadinimas(e.target.value)}
              required
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="prod-price">Kaina (€) *</label>
              <input
                id="prod-price"
                type="number"
                min="0"
                step="0.01"
                placeholder="150"
                value={kaina}
                onChange={(e) => setKaina(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="prod-category">Žanras *</label>
              <select
                id="prod-category"
                value={kategorija}
                onChange={(e) => setKategorija(e.target.value)}
              >
                {MENO_ZANRAI.map((z) => (
                  <option key={z} value={z}>
                    {z}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="prod-dimensions">
                Matmenys (pvz., 60 × 80 cm)
              </label>
              <input
                id="prod-dimensions"
                type="text"
                placeholder="60 × 80 cm"
                value={matmenys}
                onChange={(e) => setMatmenys(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label htmlFor="prod-year">Sukūrimo metai</label>
              <input
                id="prod-year"
                type="number"
                min="1900"
                max={new Date().getFullYear()}
                placeholder="2026"
                value={metai}
                onChange={(e) => setMetai(e.target.value)}
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="prod-desc">Kūrinio aprašymas *</label>
            <textarea
              id="prod-desc"
              rows="4"
              placeholder="Aprašykite kūrinio techniką, medžiagas, idėją..."
              value={aprasas}
              onChange={(e) => setAprasas(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="prod-images">
              Nuotraukos (iki {MAX_FILES} vnt.) *
            </label>

            {isNativeApp
              ? nuotraukos.length < MAX_FILES && (
                  <button
                    type="button"
                    className="btn-mobile-camera"
                    onClick={handleMobileCameraPick}
                  >
                    Fotografuoti arba rinktis iš galerijos ({nuotraukos.length}/
                    {MAX_FILES})
                  </button>
                )
              : nuotraukos.length < MAX_FILES && (
                  <input
                    id="prod-images"
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleFileChange}
                    className="file-upload-input"
                    required={nuotraukos.length === 0}
                  />
                )}

            {nuotraukos.length > 0 && (
              <>
                <p className="files-selected-info">
                  Pasirinkta nuotraukų:{" "}
                  <strong>
                    {nuotraukos.length}/{MAX_FILES}
                  </strong>
                  {nuotraukos.length > 1 &&
                    " (paspauskite ant nuotraukos viršeliui parinkti)"}
                </p>
                <div className="add-product-previews">
                  {previewUrls.map((url, idx) => (
                    <div
                      key={`${url}-${idx}`}
                      className={`add-product-preview-card ${virselioIndeksas === idx ? "is-cover" : ""}`}
                      onClick={() => setVirselioIndeksas(idx)}
                    >
                      <img
                        src={url}
                        alt={`Peržiūra ${idx + 1}`}
                        className="add-product-preview-thumb"
                      />
                      {virselioIndeksas === idx && (
                        <span className="preview-cover-badge">Viršelis</span>
                      )}
                      <button
                        type="button"
                        className="preview-remove-btn"
                        aria-label={`Pašalinti nuotrauką ${idx + 1}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRemovePhoto(idx);
                        }}
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          <div className="form-actions">
            <button
              type="button"
              className="btn-cancel-upload"
              disabled={loading}
              onClick={() => navigate("/profilis")}
            >
              Atšaukti
            </button>
            <button
              type="submit"
              className="btn-submit-upload"
              disabled={loading}
            >
              {loading ? "Keliama..." : "Paskelbti kūrinį"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddProduct;
