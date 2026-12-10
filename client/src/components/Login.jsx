import { useState } from "react";
import "./Login.css";
import { useNavigate, Link } from "react-router-dom";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

const Login = ({ setUser, onLoginSuccess }) => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await fetch(`${API_URL}/api/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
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

      if (response.ok && data.success) {
        localStorage.setItem("token", data.token);
        localStorage.setItem("user", JSON.stringify(data.user));
        window.dispatchEvent(new Event("authChange"));

        if (setUser) setUser(data.user);
        if (onLoginSuccess) onLoginSuccess(data.user);
        navigate("/");
      } else {
        setError(data.message || `Prisijungti nepavyko (${response.status})`);
      }
    } catch (err) {
      setError(err.message || "Serverio klaida. Bandykite vėliau");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-module">
      <div className="login-content">
        <div className="login-header-zone">
          <h2 className="login-title">Prisijungimas</h2>
          <p className="login-subtitle">Sveiki sugrįžę į meno erdvę</p>
          {error && <p className="login-error-text">{error}</p>}
        </div>
        <form onSubmit={handleSubmit}>
          <div className="login-input-group">
            <label className="login-label">El. Paštas</label>
            <input
              id="login-email"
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
          <div className="login-input-group">
            <label className="login-label">Slaptažodis</label>
            <input
              id="login-password"
              name="password"
              autoComplete="current-password"
              className="login-input-field"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              placeholder="••••••••"
            />
            <div style={{ textAlign: "right", marginTop: "6px" }}>
              <Link
                to="/atstatyti-slaptazodi"
                style={{
                  fontSize: "0.86rem",
                  color: "var(--text-secondary)",
                  textDecoration: "underline",
                }}
              >
                Pamiršote slaptažodį?
              </Link>
            </div>
          </div>
          <div className="login-btn-zone">
            <button
              type="submit"
              className="login-submit-btn"
              disabled={loading}
            >
              {loading ? "Jungiamasi..." : "Prisijungti"}
            </button>
          </div>
        </form>
        <div className="login-no-account-zone">
          <div className="login-no-account-box">
            <p className="login-no-account-text">Neturite paskyros?</p>
            <p className="login-register-link">
              <span onClick={() => navigate("/register")}>
                Užsiregistruokite
              </span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
