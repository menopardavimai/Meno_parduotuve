import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { MENO_ZANRAI } from "../constants/genres";
import "./Register.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

const Register = () => {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [telefonas, setTelefonas] = useState("");
  const [zanrai, setZanrai] = useState([]);
  const [aprasymas, setAprasymas] = useState("");
  const [noriSavaitesMenininko, setNoriSavaitesMenininko] = useState(false);
  const [profileImage, setProfileImage] = useState(null);
  const [imagePreview, setImagePreview] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const navigate = useNavigate();

  const toggleZanras = (zanras) => {
    if (zanrai.includes(zanras)) {
      setZanrai(zanrai.filter((z) => z !== zanras));
    } else {
      setZanrai([...zanrai, zanras]);
    }
  };

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setProfileImage(file);
      setImagePreview(URL.createObjectURL(file));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const formData = new FormData();
      formData.append("name", name);
      formData.append("email", email);
      formData.append("password", password);
      formData.append("telefonas", telefonas);
      formData.append("zanrai", JSON.stringify(zanrai));
      formData.append("aprasymas", aprasymas);
      formData.append("noriSavaitesMenininko", noriSavaitesMenininko);

      if (profileImage) {
        formData.append("profileImage", profileImage);
      }

      const response = await fetch(`${API_URL}/api/auth/register`, {
        method: "POST",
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

      if (response.ok && data.success) {
        navigate("/login");
      } else {
        setError(data.message || `Registracijos klaida (${response.status})`);
      }
    } catch (err) {
      console.error("Registracijos klaida:", err);
      setError(err.message || "Serverio klaida. Bandykite vėliau.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="register-wrapper">
      <div className="register-content">
        <div className="register-header">
          <h2>Sukurti paskyrą</h2>
          <p>Prisijunkite prie menininkų ir meno mylėtojų bendruomenės</p>
        </div>

        {error && <div className="register-error">{error}</div>}

        <form className="register-form" onSubmit={handleSubmit}>
          <div className="register-avatar-section">
            <img
              src={
                imagePreview ||
                `https://api.dicebear.com/7.x/bottts/svg?seed=${name || "artist"}`
              }
              alt="Profilio peržiūra"
              className="register-avatar-preview"
            />
            <label className="register-avatar-label">
              Pasirinkti profilio nuotrauką
              <input
                type="file"
                accept="image/*"
                onChange={handleImageChange}
                hidden
              />
            </label>
          </div>

          <div className="form-group">
            <label>Vardas arba slapyvardis *</label>
            <input
              type="text"
              placeholder="Pvz., Aistė Kazlauskaitė"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label>El. paštas *</label>
            <input
              type="email"
              placeholder="vardas@pavyzdys.lt"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label>Slaptažodis *</label>
            <input
              type="password"
              placeholder="Sukurkite slaptažodį"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label>Telefono numeris</label>
            <input
              type="tel"
              placeholder="+37060000000"
              value={telefonas}
              onChange={(e) => setTelefonas(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label>Kūrybos žanrai (jei esate menininkas)</label>
            <div className="register-genres-grid">
              {MENO_ZANRAI.map((z) => (
                <label key={z} className="register-genre-item">
                  <input
                    type="checkbox"
                    checked={zanrai.includes(z)}
                    onChange={() => toggleZanras(z)}
                  />
                  <span>{z}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="form-group">
            <label>Trumpas prisistatymas</label>
            <textarea
              rows="3"
              placeholder="Papasakokite apie save arba savo kūrybą..."
              value={aprasymas}
              onChange={(e) => setAprasymas(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label className="spotlight-checkbox-card">
              <input
                type="checkbox"
                checked={noriSavaitesMenininko}
                onChange={(e) => setNoriSavaitesMenininko(e.target.checked)}
              />
              <div>
                <strong>Dalyvauti „Savaitės menininko“ rubrikoje</strong>
                <p>
                  Esu kūrėjas (-a) ir noriu, kad mano profilis bei darbai būtų
                  pristatyti pagrindiniame puslapyje.
                </p>
              </div>
            </label>
          </div>

          <button type="submit" className="register-btn" disabled={loading}>
            {loading ? "Kuriama paskyra..." : "Registruotis"}
          </button>
        </form>

        <p className="register-footer-text">
          Jau turite paskyrą? <Link to="/login">Prisijunkite</Link>
        </p>
      </div>
    </div>
  );
};

export default Register;
