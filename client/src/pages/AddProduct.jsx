import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { MENO_ZANRAI } from "../constants/genres";
import "./AddProduct.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

const AddProduct = ({ user }) => {
  const navigate = useNavigate();

  const [pavadinimas, setPavadinimas] = useState("");
  const [kaina, setKaina] = useState("");
  const [kategorija, setKategorija] = useState("Tapyba");
  const [matmenys, setMatmenys] = useState("");
  const [metai, setMetai] = useState(new Date().getFullYear());
  const [aprasas, setAprasas] = useState("");
  const [nuotraukos, setNuotraukos] = useState([]);
  const [klaida, setKlaida] = useState("");
  const [loading, setLoading] = useState(false);

  const handleFileChange = (e) => {
    const selectedFiles = Array.from(e.target.files);
    if (selectedFiles.length > 3) {
      setKlaida("Galite įkelti ne daugiau nei 3 nuotraukas.");
      return;
    }
    setKlaida("");
    setNuotraukos(selectedFiles);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setKlaida("");

    if (nuotraukos.length === 0) {
      setKlaida("Privalote įkelti bent vieną kūrinio nuotrauką.");
      return;
    }

    setLoading(true);

    try {
      const formData = new FormData();
      formData.append("pavadinimas", pavadinimas);
      formData.append("autorius", user.vardas);
      formData.append("kaina", kaina);
      formData.append("kategorija", kategorija);
      formData.append("matmenys", matmenys);
      if (metai) formData.append("metai", metai);
      formData.append("aprasas", aprasas);

      nuotraukos.forEach((file) => {
        formData.append("nuotraukos", file);
      });

      const response = await fetch(`${API_URL}/api/products`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
        body: formData,
      });

      const data = await response.json();

      if (data.success) {
        navigate("/menininku-darbai");
      } else {
        setKlaida(data.message || "Nepavyko įkelti kūrinio.");
      }
    } catch (err) {
      setKlaida("Serverio klaida. Bandykite vėliau.");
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
            <label>Kūrinio pavadinimas *</label>
            <input
              type="text"
              placeholder="Pvz., Rudens melancholija"
              value={pavadinimas}
              onChange={(e) => setPavadinimas(e.target.value)}
              required
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>Kaina (€) *</label>
              <input
                type="number"
                min="1"
                step="0.01"
                placeholder="150"
                value={kaina}
                onChange={(e) => setKaina(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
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

          <div className="form-row">
            <div className="form-group">
              <label>Matmenys (pvz., 60 × 80 cm)</label>
              <input
                type="text"
                placeholder="60 × 80 cm"
                value={matmenys}
                onChange={(e) => setMatmenys(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>Sukūrimo metai</label>
              <input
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
            <label>Kūrinio aprašymas *</label>
            <textarea
              rows="4"
              placeholder="Aprašykite kūrinio techniką, medžiagas, idėją..."
              value={aprasas}
              onChange={(e) => setAprasas(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label>Nuotraukos (iki 3 vnt.) *</label>
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={handleFileChange}
              className="file-upload-input"
              required
            />
            {nuotraukos.length > 0 && (
              <p className="files-selected-info">
                Pasirinkta failų: <strong>{nuotraukos.length}</strong>
              </p>
            )}
          </div>

          <div className="form-actions">
            <button
              type="button"
              className="btn-cancel-upload"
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
