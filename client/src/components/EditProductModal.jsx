import React, { useState, useEffect } from "react";
import { MENO_ZANRAI } from "../constants/genres";
import "./EditProductModal.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";
const MAX_PHOTOS = 3;
const MAX_FILE_SIZE_BYTES = 8 * 1024 * 1024;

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

const EditProductModal = ({ product, onClose, onSaved }) => {
  const [pavadinimas, setPavadinimas] = useState("");
  const [kaina, setKaina] = useState("");
  const [kategorija, setKategorija] = useState("Tapyba");
  const [matmenys, setMatmenys] = useState("");
  const [metai, setMetai] = useState("");
  const [aprasas, setAprasas] = useState("");

  const [esamosNuotraukos, setEsamosNuotraukos] = useState([]);
  const [naujiFailai, setNaujiFailai] = useState([]);
  const [virselioIndeksas, setVirselioIndeksas] = useState(0);

  const [klaida, setKlaida] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!product) return;
    setPavadinimas(product.pavadinimas || "");
    setKaina(product.kaina ?? "");
    setKategorija(product.kategorija || "Tapyba");
    setMatmenys(product.matmenys || "");
    setMetai(product.metai || "");
    setAprasas(product.aprasas || "");
    setEsamosNuotraukos(
      Array.isArray(product.nuotraukos) ? product.nuotraukos : [],
    );
    setNaujiFailai([]);
    setVirselioIndeksas(0);
    setKlaida("");
  }, [product]);

  if (!product) return null;

  const bendrasNuotraukuSkaicius = esamosNuotraukos.length + naujiFailai.length;

  const handleRemoveExisting = (idxToRemove) => {
    const atnaujintos = esamosNuotraukos.filter(
      (_, idx) => idx !== idxToRemove,
    );
    setEsamosNuotraukos(atnaujintos);
    if (virselioIndeksas >= atnaujintos.length + naujiFailai.length) {
      setVirselioIndeksas(0);
    }
  };

  const handleNewFilesChange = (e) => {
    const pasirinkti = Array.from(e.target.files || []);
    if (pasirinkti.length === 0) return;

    if (esamosNuotraukos.length + pasirinkti.length > MAX_PHOTOS) {
      setKlaida(
        `Iš viso galima turėti ne daugiau nei ${MAX_PHOTOS} nuotraukas.`,
      );
      e.target.value = "";
      return;
    }

    const invalidType = pasirinkti.find(
      (file) => !file.type.startsWith("image/"),
    );
    if (invalidType) {
      setKlaida("Visi pasirinkti failai turi būti nuotraukos.");
      e.target.value = "";
      return;
    }

    const tooLarge = pasirinkti.find((file) => file.size > MAX_FILE_SIZE_BYTES);
    if (tooLarge) {
      setKlaida("Kiekviena nuotrauka negali būti didesnė nei 8 MB.");
      e.target.value = "";
      return;
    }

    setKlaida("");
    setNaujiFailai(pasirinkti);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setKlaida("");

    if (bendrasNuotraukuSkaicius === 0) {
      setKlaida("Būtina palikti bent vieną nuotrauką.");
      return;
    }
    if (bendrasNuotraukuSkaicius > MAX_PHOTOS) {
      setKlaida(`Maksimaliai leidžiamos ${MAX_PHOTOS} nuotraukos.`);
      return;
    }

    const productId = product.id || product._id;
    if (!productId) {
      setKlaida("Nerastas kūrinio identifikatorius.");
      return;
    }

    const token = localStorage.getItem("token");
    if (!token) {
      setKlaida("Sesija baigėsi. Prisijunkite iš naujo.");
      return;
    }

    setSaving(true);
    try {
      const formData = new FormData();
      formData.append("pavadinimas", pavadinimas.trim());
      formData.append("kaina", String(kaina));
      formData.append("kategorija", kategorija);
      formData.append("matmenys", matmenys.trim());
      if (metai) formData.append("metai", String(metai));
      formData.append("aprasas", aprasas.trim());
      formData.append("virselioIndeksas", String(virselioIndeksas));

      esamosNuotraukos.forEach((url) => {
        formData.append("esamosNuotraukos", url);
      });

      naujiFailai.forEach((file) => {
        formData.append("nuotraukos", file);
      });

      const response = await fetch(`${API_URL}/api/products/${productId}`, {
        method: "PUT",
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
          `Serverio klaida (${response.status}): ${text.slice(0, 120)}`,
        );
      }

      if (response.ok && data.success && data.product) {
        onSaved(data.product);
        onClose();
      } else {
        setKlaida(
          data.message || `Nepavyko atnaujinti kūrinio (${response.status}).`,
        );
      }
    } catch (err) {
      setKlaida(err.message || "Serverio klaida redaguojant kūrinį.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="edit-modal-backdrop" onClick={onClose}>
      <div className="edit-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="edit-modal-header">
          <h2>Redaguoti kūrinį</h2>
          <button
            type="button"
            className="edit-modal-close"
            onClick={onClose}
            aria-label="Uždaryti"
          >
            ✕
          </button>
        </div>

        {klaida && <div className="edit-modal-error">{klaida}</div>}

        <form onSubmit={handleSubmit} className="edit-modal-form">
          <div className="edit-form-group">
            <label htmlFor="edit-prod-title">Pavadinimas *</label>
            <input
              id="edit-prod-title"
              type="text"
              value={pavadinimas}
              onChange={(e) => setPavadinimas(e.target.value)}
              required
            />
          </div>

          <div className="edit-form-row">
            <div className="edit-form-group">
              <label htmlFor="edit-prod-price">Kaina (€) *</label>
              <input
                id="edit-prod-price"
                type="number"
                min="0"
                step="0.01"
                value={kaina}
                onChange={(e) => setKaina(e.target.value)}
                required
              />
            </div>

            <div className="edit-form-group">
              <label htmlFor="edit-prod-category">Žanras *</label>
              <select
                id="edit-prod-category"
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

          <div className="edit-form-row">
            <div className="edit-form-group">
              <label htmlFor="edit-prod-dimensions">Matmenys</label>
              <input
                id="edit-prod-dimensions"
                type="text"
                placeholder="Pvz., 50 × 70 cm"
                value={matmenys}
                onChange={(e) => setMatmenys(e.target.value)}
              />
            </div>

            <div className="edit-form-group">
              <label htmlFor="edit-prod-year">Metai</label>
              <input
                id="edit-prod-year"
                type="number"
                min="1900"
                max={new Date().getFullYear()}
                value={metai}
                onChange={(e) => setMetai(e.target.value)}
              />
            </div>
          </div>

          <div className="edit-form-group">
            <label htmlFor="edit-prod-desc">Aprašymas *</label>
            <textarea
              id="edit-prod-desc"
              rows="4"
              value={aprasas}
              onChange={(e) => setAprasas(e.target.value)}
              required
            />
          </div>

          <div className="edit-form-group">
            <label>Esamos nuotraukos ({esamosNuotraukos.length})</label>
            {esamosNuotraukos.length === 0 ? (
              <p className="edit-muted-hint">
                Esamų nuotraukų neliko – būtinai pridėkite naują.
              </p>
            ) : (
              <div className="edit-photos-grid">
                {esamosNuotraukos.map((url, idx) => (
                  <div key={`${url}-${idx}`} className="edit-photo-thumb">
                    <img src={getImageUrl(url)} alt={`Nuotrauka ${idx + 1}`} />
                    <button
                      type="button"
                      className="edit-photo-remove"
                      onClick={() => handleRemoveExisting(idx)}
                      title="Pašalinti nuotrauką"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="edit-form-group">
            <label htmlFor="edit-prod-new-photos">
              Pridėti naujų nuotraukų (galima iki{" "}
              {Math.max(0, MAX_PHOTOS - esamosNuotraukos.length)} vnt.)
            </label>
            <input
              id="edit-prod-new-photos"
              type="file"
              accept="image/*"
              multiple
              disabled={esamosNuotraukos.length >= MAX_PHOTOS}
              onChange={handleNewFilesChange}
            />
            {naujiFailai.length > 0 && (
              <p className="edit-muted-hint">
                Pasirinkta naujų failų: <strong>{naujiFailai.length}</strong>
              </p>
            )}
          </div>

          {bendrasNuotraukuSkaicius > 1 && (
            <div className="edit-form-group">
              <label htmlFor="edit-prod-cover">Viršelio nuotrauka</label>
              <select
                id="edit-prod-cover"
                value={virselioIndeksas}
                onChange={(e) => setVirselioIndeksas(Number(e.target.value))}
              >
                {Array.from({ length: bendrasNuotraukuSkaicius }).map(
                  (_, i) => (
                    <option key={i} value={i}>
                      {i < esamosNuotraukos.length
                        ? `Esama nuotrauka #${i + 1}`
                        : `Nauja nuotrauka #${i - esamosNuotraukos.length + 1}`}
                    </option>
                  ),
                )}
              </select>
            </div>
          )}

          <div className="edit-modal-actions">
            <button
              type="button"
              className="btn-edit-cancel"
              onClick={onClose}
              disabled={saving}
            >
              Atšaukti
            </button>
            <button type="submit" className="btn-edit-save" disabled={saving}>
              {saving ? "Saugoma..." : "Išsaugoti pakeitimus"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default EditProductModal;
