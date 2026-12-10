import { useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import "../components/Login.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

const AtstatytiSlaptazodi = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get("token") || "";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  const handleRequestReset = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);

    try {
      const response = await fetch(`${API_URL}/api/auth/forgot-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });

      const data = await response.json().catch(() => ({}));
      if (response.ok) {
        setSuccess(
          data.message ||
            "Jei toks el. paštas registruotas sistemoje, išsiuntėme slaptažodžio atkūrimo nuorodą.",
        );
        setEmail("");
      } else {
        setError(data.message || "Nepavyko išsiųsti atkūrimo nuorodos.");
      }
    } catch {
      setError("Serverio klaida. Bandykite vėliau.");
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmReset = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (password.length < 6) {
      setError("Naujas slaptažodis turi būti bent 6 simbolių ilgio.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Įvesti slaptažodžiai nesutampa.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${API_URL}/api/auth/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });

      const data = await response.json().catch(() => ({}));
      if (response.ok) {
        setSuccess(
          "Slaptažodis sėkmingai pakeistas! Nukreipiame į prisijungimą...",
        );
        setTimeout(() => {
          navigate("/login");
        }, 2000);
      } else {
        setError(
          data.message ||
            "Atkūrimo nuoroda negalioja arba baigėsi jos galiojimo laikas.",
        );
      }
    } catch {
      setError("Serverio klaida. Bandykite vėliau.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-module">
      <div className="login-content">
        <div className="login-header-zone">
          <h2 className="login-title">
            {token ? "Naujas slaptažodis" : "Slaptažodžio atkūrimas"}
          </h2>
          <p className="login-subtitle">
            {token
              ? "Įveskite naują paskyros slaptažodį"
              : "Įveskite el. paštą, su kuriuo registravotės"}
          </p>
          {error && <p className="login-error-text">{error}</p>}
          {success && (
            <p
              style={{
                color: "#065f46",
                backgroundColor: "#ecfdf5",
                border: "1px solid #a7f3d0",
                padding: "10px 12px",
                borderRadius: "8px",
                fontSize: "0.9rem",
                marginTop: "10px",
              }}
            >
              {success}
            </p>
          )}
        </div>

        {!token ? (
          <form onSubmit={handleRequestReset}>
            <div className="login-input-group">
              <label className="login-label" htmlFor="reset-email">
                El. Paštas
              </label>
              <input
                id="reset-email"
                name="email"
                autoComplete="email"
                className="login-input-field"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="pvz@menas.lt"
              />
            </div>

            <div className="login-btn-zone">
              <button
                type="submit"
                className="login-submit-btn"
                disabled={loading}
              >
                {loading ? "Siunčiama..." : "Siųsti atkūrimo nuorodą"}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleConfirmReset}>
            <div className="login-input-group">
              <label className="login-label" htmlFor="reset-new-password">
                Naujas slaptažodis
              </label>
              <input
                id="reset-new-password"
                name="password"
                autoComplete="new-password"
                className="login-input-field"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                placeholder="Bent 6 simboliai"
              />
            </div>

            <div className="login-input-group">
              <label className="login-label" htmlFor="reset-confirm-password">
                Pakartokite slaptažodį
              </label>
              <input
                id="reset-confirm-password"
                name="confirmPassword"
                autoComplete="new-password"
                className="login-input-field"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                placeholder="••••••••"
              />
            </div>

            <div className="login-btn-zone">
              <button
                type="submit"
                className="login-submit-btn"
                disabled={loading}
              >
                {loading ? "Saugoma..." : "Išsaugoti naują slaptažodį"}
              </button>
            </div>
          </form>
        )}

        <div className="login-no-account-zone">
          <div className="login-no-account-box">
            <p className="login-no-account-text">Prisiminėte slaptažodį?</p>
            <p className="login-register-link">
              <span onClick={() => navigate("/login")}>
                Grįžti į prisijungimą
              </span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AtstatytiSlaptazodi;
