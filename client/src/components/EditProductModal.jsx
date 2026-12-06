import React, { useState, useEffect } from "react";
import { MENO_ZANRAI } from "../constants/genres";
import "./EditProductModal.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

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
    setEsamosNuotraukos(product.nuotraukos || []);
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
    if (esamosNuotraukos.length + pasirinkti.length > 3) {
      setKlaida("Iš viso galima turėti ne daugiau nei 3 nuotraukas.");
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
    if (bendrasNuotraukuSkaicius > 3) {
      setKlaida("Maksimaliai leidžiamos 3 nuotraukos.");
      return;
    }

    const productId = product.id || product._id;
    if (!productId) {
      setKlaida("Nerastas kūrinio identifikatorius.");
      return;
    }

    setSaving(true);
    try {
      const formData = new FormData();
      formData.append("pavadinimas", pavadinimas);
      formData.append("kaina", kaina);
      formData.append("kategorija", kategorija);
      formData.append("matmenys", matmenys);
      if (metai) formData.append("metai", metai);
      formData.append("aprasas", aprasas);
      formData.append("virselioIndeksas", virselioIndeksas);

      esamosNuotraukos.forEach((url) => {
        formData.append("esamosNuotraukos", url);
      });

      naujiFailai.forEach((file) => {
        formData.append("nuotraukos", file);
      });

      const response = await fetch(`${API_URL}/api/products/${productId}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`,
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
            <label>Pavadinimas *</label>
            <input
              type="text"
              value={pavadinimas}
              onChange={(e) => setPavadinimas(e.target.value)}
              required
            />
          </div>

          <div className="edit-form-row">
            <div className="edit-form-group">
              <label>Kaina (€) *</label>
              <input
                type="number"
                min="1"
                step="0.01"
                value={kaina}
                onChange={(e) => setKaina(e.target.value)}
                required
              />
            </div>

            <div className="edit-form-group">
              <label>Žanras *</label>
              <select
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
              <label>Matmenys</label>
              <input
                type="text"
                placeholder="Pvz., 50 × 70 cm"
                value={matmenys}
                onChange={(e) => setMatmenys(e.target.value)}
              />
            </div>

            <div className="edit-form-group">
              <label>Metai</label>
              <input
                type="number"
                min="1900"
                max={new Date().getFullYear()}
                value={metai}
                onChange={(e) => setMetai(e.target.value)}
              />
            </div>
          </div>

          <div className="edit-form-group">
            <label>Aprašymas *</label>
            <textarea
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
                  <div key={url + idx} className="edit-photo-thumb">
                    <img src={url} alt={`Nuotrauka ${idx + 1}`} />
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
            <label>
              Pridėti naujų nuotraukų (galima iki {3 - esamosNuotraukos.length}{" "}
              vnt.)
            </label>
            <input
              type="file"
              accept="image/*"
              multiple
              disabled={esamosNuotraukos.length >= 3}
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
              <label>Viršelio nuotrauka</label>
              <select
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
