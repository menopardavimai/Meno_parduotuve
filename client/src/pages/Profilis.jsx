import React, { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { MENO_ZANRAI } from "../constants/genres";
import EditProductModal from "../components/EditProductModal";
import "./Profilis.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

const Profilis = () => {
  const navigate = useNavigate();

  const [user, setUser] = useState(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [telefonas, setTelefonas] = useState("");
  const [zanrai, setZanrai] = useState([]);
  const [aprasymas, setAprasas] = useState("");
  const [noriSavaitesMenininko, setNoriSavaitesMenininko] = useState(false);
  const [profileImageFile, setProfileImageFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");

  const [manoDarbai, setManoDarbai] = useState([]);
  const [pirktiDarbai, setPirktiDarbai] = useState([]);
  const [redaguojamasDarbas, setRedaguojamasDarbas] = useState(null);

  const [sekimoKodai, setSekimoKodai] = useState({});
  const [zinute, setZinute] = useState({ tekstas: "", tipas: "" });
  const [loading, setLoading] = useState(false);

  const getImageUrl = (imgPath) => {
    if (!imgPath) return "";
    if (imgPath.startsWith("http://") || imgPath.startsWith("https://")) {
      return imgPath;
    }
    return `${API_URL}${imgPath.startsWith("/") ? "" : "/"}${imgPath}`;
  };

  useEffect(() => {
    const storedUser = localStorage.getItem("user");
    const token = localStorage.getItem("token");

    if (!storedUser || !token) {
      navigate("/prisijungti");
      return;
    }

    const parsedUser = JSON.parse(storedUser);
    setUser(parsedUser);
    setName(parsedUser.vardas || parsedUser.name || "");
    setEmail(parsedUser.email || "");
    setTelefonas(parsedUser.telefonas || "");
    setZanrai(parsedUser.zanrai || []);
    setAprasas(parsedUser.aprasymas || "");
    setNoriSavaitesMenininko(parsedUser.noriSavaitesMenininko || false);
    setPreviewUrl(parsedUser.profileImage || "");

    const fetchProducts = async () => {
      try {
        const res = await fetch(`${API_URL}/api/products`);
        if (res.ok) {
          const allProducts = await res.json();
          const userId = parsedUser.id || parsedUser._id;
          const userName = (parsedUser.vardas || parsedUser.name || "")
            .trim()
            .toLowerCase();
          const userEmail = (parsedUser.email || "").trim().toLowerCase();

          const mine = allProducts.filter((p) => {
            if (
              p.autoriusId &&
              userId &&
              String(p.autoriusId) === String(userId)
            ) {
              return true;
            }
            return (p.autorius || "").trim().toLowerCase() === userName;
          });
          setManoDarbai(mine);

          const bought = allProducts.filter(
            (p) =>
              p.isParduotas &&
              p.uzsakymas &&
              userEmail &&
              (p.uzsakymas.elPastas || "").trim().toLowerCase() === userEmail,
          );
          setPirktiDarbai(bought);
        }
      } catch (err) {
        console.error("Klaida gaunant kūrinius:", err);
      }
    };

    fetchProducts();
  }, [navigate]);

  const handleGenreToggle = (genre) => {
    setZanrai((prev) =>
      prev.includes(genre) ? prev.filter((g) => g !== genre) : [...prev, genre],
    );
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setProfileImageFile(file);
      setPreviewUrl(URL.createObjectURL(file));
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setLoading(true);
    setZinute({ tekstas: "", tipas: "" });

    try {
      const formData = new FormData();
      formData.append("name", name);
      formData.append("email", email);
      formData.append("telefonas", telefonas);
      formData.append("aprasymas", aprasymas);
      formData.append("zanrai", JSON.stringify(zanrai));
      formData.append("noriSavaitesMenininko", noriSavaitesMenininko);

      if (profileImageFile) {
        formData.append("profileImage", profileImageFile);
      }

      const userId = user.id || user._id;
      const response = await fetch(`${API_URL}/api/users/${userId}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
        body: formData,
      });

      const data = await response.json();

      if (response.ok && data.success) {
        const updatedUser = {
          ...user,
          ...data.user,
          vardas: data.user.vardas || data.user.name || name,
        };
        localStorage.setItem("user", JSON.stringify(updatedUser));
        setUser(updatedUser);
        setProfileImageFile(null);
        setPreviewUrl(updatedUser.profileImage || "");
        window.dispatchEvent(new Event("authChange"));
        setZinute({
          tekstas: "Profilis sėkmingai atnaujintas!",
          tipas: "success",
        });
      } else {
        setZinute({
          tekstas: data.message || "Nepavyko atnaujinti profilio.",
          tipas: "error",
        });
      }
    } catch (error) {
      setZinute({
        tekstas: "Serverio klaida atnaujinant profilį.",
        tipas: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteProduct = async (productId) => {
    if (!window.confirm("Ar tikrai norite ištrinti šį kūrinį?")) return;

    try {
      const res = await fetch(`${API_URL}/api/products/${productId}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
      });

      if (res.ok) {
        setManoDarbai((prev) => prev.filter((item) => item.id !== productId));
        setZinute({ tekstas: "Kūrinys pašalintas.", tipas: "success" });
      } else {
        setZinute({
          tekstas: "Nepavyko pašalinti kūrinio.",
          tipas: "error",
        });
      }
    } catch (err) {
      setZinute({
        tekstas: "Serverio klaida šalinant kūrinį.",
        tipas: "error",
      });
    }
  };

  const handleMarkAsShipped = async (productId) => {
    const sekimoKodas = sekimoKodai[productId] || "";
    try {
      const res = await fetch(`${API_URL}/api/products/${productId}/issiusta`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
        body: JSON.stringify({ sekimoKodas }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setManoDarbai((prev) =>
          prev.map((item) => (item.id === productId ? data.product : item)),
        );
        setZinute({
          tekstas: "Siuntos būsena atnaujinta į „Išsiųsta“!",
          tipas: "success",
        });
      }
    } catch (err) {
      setZinute({
        tekstas: "Nepavyko atnaujinti siuntos būsenos.",
        tipas: "error",
      });
    }
  };

  if (!user) return null;

  const parduotiDarbai = manoDarbai.filter((d) => d.isParduotas);

  return (
    <div className="profilis-page">
      <div className="profilis-header">
        <div className="profilis-avatar-wrapper">
          {previewUrl ? (
            <img
              src={getImageUrl(previewUrl)}
              alt={name}
              className="profilis-avatar-img"
            />
          ) : (
            <div className="profilis-avatar-placeholder">
              {(name || "M").charAt(0).toUpperCase()}
            </div>
          )}
        </div>
        <div className="profilis-intro">
          <h1>{name || "Menininko profilis"}</h1>
          <p className="profilis-email">{email}</p>
          <div className="profilis-stats">
            <span>
              Įkelta kūrinių: <strong>{manoDarbai.length}</strong>
            </span>
            <span>
              Parduota: <strong>{parduotiDarbai.length}</strong>
            </span>
            <span>
              Įsigyta: <strong>{pirktiDarbai.length}</strong>
            </span>
          </div>
        </div>
      </div>

      {zinute.tekstas && (
        <div className={`profilis-alert ${zinute.tipas}`}>{zinute.tekstas}</div>
      )}

      <div className="profilis-grid">
        <section className="profilis-card">
          <h2>Profilio informacija</h2>
          <form onSubmit={handleSaveProfile} className="profilis-form">
            <div className="form-group">
              <label>Vardas / Menininko slapyvardis</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label>El. paštas</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label>Telefono numeris</label>
              <input
                type="text"
                placeholder="+370 600 00000"
                value={telefonas}
                onChange={(e) => setTelefonas(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>Profilio nuotrauka</label>
              <input type="file" accept="image/*" onChange={handleFileChange} />
            </div>

            <div className="form-group">
              <label>Meno žanrai, kuriuose kuriate</label>
              <div className="zanrai-checkbox-grid">
                {MENO_ZANRAI.map((genre) => (
                  <label key={genre} className="zanras-checkbox-item">
                    <input
                      type="checkbox"
                      checked={zanrai.includes(genre)}
                      onChange={() => handleGenreToggle(genre)}
                    />
                    <span>{genre}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="form-group">
              <label>Apie mane / Kūrybinė biografija</label>
              <textarea
                rows="4"
                placeholder="Trumpai papasakokite apie savo kūrybą, naudojamas technikas..."
                value={aprasymas}
                onChange={(e) => setAprasas(e.target.value)}
              />
            </div>

            <div className="form-group-checkbox">
              <label className="savaites-menininkas-label">
                <input
                  type="checkbox"
                  checked={noriSavaitesMenininko}
                  onChange={(e) => setNoriSavaitesMenininko(e.target.checked)}
                />
                <span>
                  Noriu kandidatuoti į <strong>Savaitės menininko</strong>{" "}
                  skiltį
                </span>
              </label>
            </div>

            <button
              type="submit"
              className="btn-save-profile"
              disabled={loading}
            >
              {loading ? "Saugoma..." : "Išsaugoti pakeitimus"}
            </button>
          </form>
        </section>

        <section className="profilis-card">
          <div className="card-header-flex">
            <h2>Mano įkelti kūriniai ({manoDarbai.length})</h2>
            <Link to="/ikelti-kurini" className="btn-add-work">
              + Įkelti naują
            </Link>
          </div>

          {manoDarbai.length === 0 ? (
            <p className="empty-state-text">
              Jūs dar neįkėlėte nė vieno kūrinio.
            </p>
          ) : (
            <div className="my-works-list">
              {manoDarbai.map((darbas) => (
                <div key={darbas.id} className="my-work-item">
                  <img
                    src={getImageUrl(darbas.nuotraukos?.[0])}
                    alt={darbas.pavadinimas}
                    className="my-work-thumb"
                  />
                  <div className="my-work-info">
                    <div className="my-work-title-row">
                      <h3>{darbas.pavadinimas}</h3>
                      <span
                        className={`status-badge ${
                          darbas.isParduotas ? "sold" : "available"
                        }`}
                      >
                        {darbas.isParduotas ? "Parduotas" : "Parduodamas"}
                      </span>
                    </div>
                    <p className="my-work-meta">
                      {darbas.kategorija} • <strong>{darbas.kaina} €</strong>
                    </p>

                    {darbas.isParduotas && darbas.uzsakymas && (
                      <div className="order-box">
                        <p>
                          <strong>Pirkėjas:</strong>{" "}
                          {darbas.uzsakymas.pirkejoVardas} (
                          {darbas.uzsakymas.elPastas})
                        </p>
                        <p>
                          <strong>Pristatymas:</strong>{" "}
                          {darbas.uzsakymas.kurjeris} —{" "}
                          {darbas.uzsakymas.adresas}
                        </p>
                        <p>
                          <strong>Būsena:</strong>{" "}
                          <span className="order-status-text">
                            {darbas.uzsakymas.busena}
                          </span>
                          {darbas.uzsakymas.sekimoKodas &&
                            ` (Kodas: ${darbas.uzsakymas.sekimoKodas})`}
                        </p>

                        {darbas.uzsakymas.busena !== "Išsiųsta" && (
                          <div className="ship-form-row">
                            <input
                              type="text"
                              placeholder="Siuntos sekimo kodas (nebūtina)"
                              value={sekimoKodai[darbas.id] || ""}
                              onChange={(e) =>
                                setSekimoKodai((prev) => ({
                                  ...prev,
                                  [darbas.id]: e.target.value,
                                }))
                              }
                            />
                            <button
                              type="button"
                              className="btn-ship"
                              onClick={() => handleMarkAsShipped(darbas.id)}
                            >
                              Pažymėti kaip išsiųstą
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    <div className="my-work-actions">
                      <Link
                        to={`/kurinys/${darbas.id}`}
                        className="btn-view-work"
                      >
                        Peržiūrėti
                      </Link>
                      {!darbas.isParduotas && (
                        <>
                          <button
                            type="button"
                            className="btn-edit-work"
                            onClick={() => setRedaguojamasDarbas(darbas)}
                          >
                            Redaguoti
                          </button>
                          <button
                            type="button"
                            className="btn-delete-work"
                            onClick={() => handleDeleteProduct(darbas.id)}
                          >
                            Ištrinti
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {pirktiDarbai.length > 0 && (
        <section className="profilis-card bought-section">
          <h2>Mano įsigyti kūriniai ({pirktiDarbai.length})</h2>
          <div className="my-works-list">
            {pirktiDarbai.map((darbas) => (
              <div key={darbas.id} className="my-work-item">
                <img
                  src={getImageUrl(darbas.nuotraukos?.[0])}
                  alt={darbas.pavadinimas}
                  className="my-work-thumb"
                />
                <div className="my-work-info">
                  <h3>{darbas.pavadinimas}</h3>
                  <p className="my-work-meta">
                    Autorius: {darbas.autorius} •{" "}
                    <strong>
                      {darbas.uzsakymas?.bendraSuma || darbas.kaina} €
                    </strong>
                  </p>
                  <p className="my-work-meta">
                    Būsena:{" "}
                    <strong>{darbas.uzsakymas?.busena || "Užsakyta"}</strong>
                    {darbas.uzsakymas?.sekimoKodas &&
                      ` • Sekimo kodas: ${darbas.uzsakymas.sekimoKodas}`}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <EditProductModal
        product={redaguojamasDarbas}
        onClose={() => setRedaguojamasDarbas(null)}
        onSaved={(atnaujintasDarbas) => {
          setManoDarbai((prev) =>
            prev.map((item) =>
              item.id === atnaujintasDarbas.id ? atnaujintasDarbas : item,
            ),
          );
          setZinute({
            tekstas: "Kūrinys sėkmingai atnaujintas!",
            tipas: "success",
          });
        }}
      />
    </div>
  );
};

export default Profilis;
