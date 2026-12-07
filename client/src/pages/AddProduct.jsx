import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { MENO_ZANRAI } from "../constants/genres";
import "./AddProduct.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";
const MAX_FILES = 3;
const MAX_FILE_SIZE_BYTES = 8 * 1024 * 1024;

const AddProduct = ({ user }) => {
  const navigate = useNavigate();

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

    if (selectedFiles.length > MAX_FILES) {
      setKlaida(`Galite įkelti ne daugiau nei ${MAX_FILES} nuotraukas.`);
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
    setNuotraukos(selectedFiles);
    setVirselioIndeksas(0);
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
            <label htmlFor="prod-images">Nuotraukos (iki 3 vnt.) *</label>
            <input
              id="prod-images"
              type="file"
              accept="image/*"
              multiple
              onChange={handleFileChange}
              className="file-upload-input"
              required
            />
            {nuotraukos.length > 0 && (
              <>
                <p className="files-selected-info">
                  Pasirinkta failų: <strong>{nuotraukos.length}</strong>
                </p>
                <div className="add-product-previews">
                  {previewUrls.map((url, idx) => (
                    <img
                      key={`${url}-${idx}`}
                      src={url}
                      alt={`Peržiūra ${idx + 1}`}
                      className="add-product-preview-thumb"
                    />
                  ))}
                </div>
              </>
            )}
          </div>

          {nuotraukos.length > 1 && (
            <div className="form-group">
              <label htmlFor="prod-cover">Viršelio nuotrauka</label>
              <select
                id="prod-cover"
                value={virselioIndeksas}
                onChange={(e) => setVirselioIndeksas(Number(e.target.value))}
              >
                {nuotraukos.map((file, idx) => (
                  <option key={`${file.name}-${idx}`} value={idx}>
                    Nuotrauka #{idx + 1} ({file.name})
                  </option>
                ))}
              </select>
            </div>
          )}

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
