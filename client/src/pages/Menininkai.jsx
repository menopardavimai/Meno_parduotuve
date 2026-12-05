import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useFetch } from "../hooks/useFetch";
import "./Menininkai.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

const Menininkai = () => {
  const { data: menininkai, loading, error } = useFetch(`${API_URL}/api/users`);
  const navigate = useNavigate();

  const [pasirinktasZanras, setPasirinktasZanras] = useState("Visi");
  const [paieska, setPaieska] = useState("");

  if (loading)
    return <div className="menininkai-status">Kraunami menininkai...</div>;
  if (error) return <div className="menininkai-status">Klaida: {error}</div>;

  const zanrai = [
    "Visi",
    ...new Set(
      (menininkai || [])
        .flatMap((m) => (Array.isArray(m.zanrai) ? m.zanrai : []))
        .filter(Boolean),
    ),
  ];

  const filtruotiMenininkai = (menininkai || []).filter((m) => {
    const mZanrai = Array.isArray(m.zanrai) ? m.zanrai : [];
    const atitinkaZanra =
      pasirinktasZanras === "Visi" || mZanrai.includes(pasirinktasZanras);
    const paieskosFraze = paieska.toLowerCase();
    const atitinkaPaieska =
      !paieska.trim() ||
      m.name?.toLowerCase().includes(paieskosFraze) ||
      m.aprasymas?.toLowerCase().includes(paieskosFraze);

    return atitinkaZanra && atitinkaPaieska;
  });

  return (
    <div className="menininkai-container">
      <div className="menininkai-header">
        <h1>Mūsų menininkai</h1>
        <p className="menininkai-subtitle">
          Susipažinkite su kūrėjais, jų stiliumi ir istorijomis
        </p>
      </div>

      <div className="menininkai-controls">
        <div className="search-box">
          <input
            type="text"
            placeholder="Ieškoti menininko pagal vardą..."
            value={paieska}
            onChange={(e) => setPaieska(e.target.value)}
            className="search-input"
          />
          {paieska && (
            <button className="clear-search" onClick={() => setPaieska("")}>
              ✕
            </button>
          )}
        </div>

        <div className="genre-filters">
          {zanrai.map((zanras) => (
            <button
              key={zanras}
              className={`genre-btn ${pasirinktasZanras === zanras ? "active" : ""}`}
              onClick={() => setPasirinktasZanras(zanras)}
            >
              {zanras}
            </button>
          ))}
        </div>
      </div>

      {filtruotiMenininkai.length === 0 ? (
        <div className="no-results">
          <p>Pagal jūsų kriterijus menininkų nerasta.</p>
          <button
            className="reset-btn"
            onClick={() => {
              setPasirinktasZanras("Visi");
              setPaieska("");
            }}
          >
            Išvalyti filtrus
          </button>
        </div>
      ) : (
        <div className="menininkai-grid">
          {filtruotiMenininkai.map((m) => (
            <div key={m._id} className="menininkas-card">
              <div className="menininkas-card-top">
                <img
                  src={
                    m.profileImage ||
                    `https://api.dicebear.com/7.x/bottts/svg?seed=${m.name}`
                  }
                  alt={m.name}
                  className="menininkas-avatar"
                />
                {Array.isArray(m.zanrai) && m.zanrai.length > 0 && (
                  <div className="menininkas-genres">
                    {m.zanrai.slice(0, 3).map((z, idx) => (
                      <span key={idx} className="genre-tag">
                        {z}
                      </span>
                    ))}
                    {m.zanrai.length > 3 && (
                      <span className="genre-tag">+{m.zanrai.length - 3}</span>
                    )}
                  </div>
                )}
              </div>

              <div className="menininkas-card-body">
                <h3>{m.name}</h3>
                {m.aprasymas && (
                  <p className="menininkas-bio">
                    {m.aprasymas.length > 95
                      ? `${m.aprasymas.slice(0, 95)}...`
                      : m.aprasymas}
                  </p>
                )}
              </div>

              <div className="menininkas-card-footer">
                <button
                  className="btn-artist-profile"
                  onClick={() => navigate(`/menininkai/${m._id}`)}
                >
                  Peržiūrėti profilį →
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default Menininkai;
