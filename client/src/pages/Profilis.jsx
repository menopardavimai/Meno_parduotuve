import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { MENO_ZANRAI } from "../constants/genres";
import "./Profilis.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

const Profilis = ({ user, setUser }) => {
  const navigate = useNavigate();

  const [vardas, setVardas] = useState(user?.vardas || "");
  const [email, setEmail] = useState(user?.email || "");
  const [telefonas, setTelefonas] = useState(user?.telefonas || "");
  const [zanrai, setZanrai] = useState(user?.zanrai || []);
  const [aprasymas, setAprasymas] = useState(user?.aprasymas || "");
  const [noriSavaitesMenininko, setNoriSavaitesMenininko] = useState(
    user?.noriSavaitesMenininko || false,
  );
  const [profileImage, setProfileImage] = useState(user?.profileImage || "");
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState("");
  const [zinute, setZinute] = useState({ tekstas: "", tipas: "" });
  const [isEditing, setIsEditing] = useState(false);

  const [manoDarbai, setManoDarbai] = useState([]);
  const [loadingDarbai, setLoadingDarbai] = useState(true);
  const [aktyvusTabas, setAktyvusTabas] = useState("darbai");
  const [sekimoKodai, setSekimoKodai] = useState({});

  useEffect(() => {
    if (!user) return;
    setVardas(user.vardas || "");
    setEmail(user.email || "");
    setTelefonas(user.telefonas || "");
    setZanrai(user.zanrai || []);
    setAprasymas(user.aprasymas || "");
    setNoriSavaitesMenininko(user.noriSavaitesMenininko || false);
    setProfileImage(user.profileImage || "");
  }, [user]);

  useEffect(() => {
    if (!user?.vardas) return;

    fetch(`${API_URL}/api/products`)
      .then((res) => res.json())
      .then((data) => {
        const filtruoti = data.filter(
          (p) =>
            p.autorius &&
            p.autorius.toLowerCase() === user.vardas.toLowerCase(),
        );
        setManoDarbai(filtruoti);
        setLoadingDarbai(false);
      })
      .catch((err) => {
        console.error("Klaida kraunant darbus:", err);
        setLoadingDarbai(false);
      });
  }, [user?.vardas]);

  const parduotiDarbai = manoDarbai.filter((d) => d.isParduotas);

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setImageFile(file);
      setImagePreview(URL.createObjectURL(file));
    }
  };

  const toggleZanras = (zanras) => {
    if (zanrai.includes(zanras)) {
      setZanrai(zanrai.filter((z) => z !== zanras));
    } else {
      setZanrai([...zanrai, zanras]);
    }
  };

  const handleDeleteProduct = async (productId) => {
    if (!window.confirm("Ar tikrai norite ištrinti šį kūrinį?")) return;

    try {
      const response = await fetch(`${API_URL}/api/products/${productId}`, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
        body: JSON.stringify({ autorius: user.vardas }),
      });

      const data = await response.json();

      if (data.success) {
        setManoDarbai((prev) => prev.filter((item) => item.id !== productId));
        setZinute({
          tekstas: "Kūrinys sėkmingai ištrintas.",
          tipas: "success",
        });
      } else {
        setZinute({
          tekstas: data.message || "Nepavyko ištrinti kūrinio.",
          tipas: "error",
        });
      }
    } catch (err) {
      setZinute({
        tekstas: "Serverio klaida trinant kūrinį.",
        tipas: "error",
      });
    }
  };

  const handleMarkAsShipped = async (productId) => {
    try {
      const kodas = sekimoKodai[productId] || "";
      const response = await fetch(
        `${API_URL}/api/products/${productId}/issiusta`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${localStorage.getItem("token")}`,
          },
          body: JSON.stringify({ sekimoKodas: kodas }),
        },
      );

      const data = await response.json();
      if (data.success) {
        setManoDarbai((prev) =>
          prev.map((item) => (item.id === productId ? data.product : item)),
        );
        setZinute({
          tekstas: "Siunta pažymėta kaip išsiųsta!",
          tipas: "success",
        });
      }
    } catch (error) {
      setZinute({
        tekstas: "Nepavyko atnaujinti siuntos būsenos.",
        tipas: "error",
      });
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setZinute({ tekstas: "", tipas: "" });

    try {
      const formData = new FormData();
      formData.append("name", vardas);
      formData.append("email", email);
      formData.append("telefonas", telefonas);
      formData.append("zanrai", JSON.stringify(zanrai));
      formData.append("aprasymas", aprasymas);
      formData.append("noriSavaitesMenininko", noriSavaitesMenininko);
      if (imageFile) {
        formData.append("profileImage", imageFile);
      }

      const response = await fetch(`${API_URL}/api/users/${user.id}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
        body: formData,
      });

      const data = await response.json();

      if (data.success) {
        const atnaujintasUser = {
          ...user,
          vardas: data.user.vardas,
          email: data.user.email,
          telefonas: data.user.telefonas || "",
          zanrai: data.user.zanrai || [],
          aprasymas: data.user.aprasymas || "",
          noriSavaitesMenininko: data.user.noriSavaitesMenininko || false,
          profileImage: data.user.profileImage,
        };
        localStorage.setItem("user", JSON.stringify(atnaujintasUser));
        setUser(atnaujintasUser);
        setProfileImage(data.user.profileImage);
        setImageFile(null);
        setImagePreview("");
        setIsEditing(false);
        setZinute({
          tekstas: "Profilis sėkmingai atnaujintas!",
          tipas: "success",
        });
      } else {
        setZinute({
          tekstas: data.message || "Nepavyko atnaujinti profilio",
          tipas: "error",
        });
      }
    } catch (err) {
      setZinute({ tekstas: "Serverio klaida", tipas: "error" });
    }
  };

  const rodomaNuotrauka =
    imagePreview ||
    profileImage ||
    `https://api.dicebear.com/7.x/bottts/svg?seed=${vardas}`;

  return (
    <div className="profile-page-container">
      <div className="profile-card">
        <div className="profile-header">
          <div className="profile-avatar-wrapper">
            <img
              src={rodomaNuotrauka}
              alt={vardas}
              className="profile-avatar"
            />
          </div>
          <div className="profile-title">
            <h1>{vardas}</h1>
            <p className="profile-subtitle">Menininko paskyra</p>
            {zanrai.length > 0 && (
              <div className="profile-genres-tags">
                {zanrai.map((z, idx) => (
                  <span key={idx} className="genre-tag">
                    {z}
                  </span>
                ))}
              </div>
            )}
          </div>
          {!isEditing && (
            <button
              className="btn-edit-profile"
              onClick={() => setIsEditing(true)}
            >
              Redaguoti profilį
            </button>
          )}
        </div>

        {zinute.tekstas && (
          <div className={`profile-alert ${zinute.tipas}`}>
            {zinute.tekstas}
          </div>
        )}

        {isEditing ? (
          <form className="profile-form" onSubmit={handleSave}>
            <div className="form-group">
              <label>Keisti profilio nuotrauką</label>
              <input
                type="file"
                accept="image/*"
                onChange={handleImageChange}
                className="file-input"
              />
            </div>

            <div className="form-group">
              <label>Vardas / Slapyvardis</label>
              <input
                type="text"
                value={vardas}
                onChange={(e) => setVardas(e.target.value)}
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
                type="tel"
                value={telefonas}
                onChange={(e) => setTelefonas(e.target.value)}
                placeholder="+37060000000"
              />
            </div>

            <div className="form-group">
              <label>Kūrybos žanrai</label>
              <div className="genres-checkbox-grid">
                {MENO_ZANRAI.map((z) => (
                  <label key={z} className="genre-checkbox-label">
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
              <label>Aprašymas apie save ir kūrybą</label>
              <textarea
                rows="4"
                value={aprasymas}
                onChange={(e) => setAprasymas(e.target.value)}
                placeholder="Papasakokite apie savo kūrybinį kelią..."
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
                  <p>Rodyti mano profilį ir darbus pagrindiniame puslapyje.</p>
                </div>
              </label>
            </div>

            <div className="profile-form-actions">
              <button
                type="button"
                className="btn-cancel"
                onClick={() => {
                  setIsEditing(false);
                  setImagePreview("");
                  setImageFile(null);
                  setVardas(user.vardas || "");
                  setEmail(user.email || "");
                  setTelefonas(user.telefonas || "");
                  setZanrai(user.zanrai || []);
                  setAprasymas(user.aprasymas || "");
                  setNoriSavaitesMenininko(user.noriSavaitesMenininko || false);
                }}
              >
                Atšaukti
              </button>
              <button type="submit" className="btn-save">
                Išsaugoti pakeitimus
              </button>
            </div>
          </form>
        ) : (
          <div className="profile-details-view">
            <div className="detail-row">
              <span className="detail-label">Vardas:</span>
              <span className="detail-value">{vardas}</span>
            </div>
            <div className="detail-row">
              <span className="detail-label">El. paštas:</span>
              <span className="detail-value">{email}</span>
            </div>
            <div className="detail-row">
              <span className="detail-label">Telefonas:</span>
              <span className="detail-value">{telefonas || "Nenurodytas"}</span>
            </div>
            <div className="detail-row">
              <span className="detail-label">Savaitės menininko atranka:</span>
              <span className="detail-value">
                {noriSavaitesMenininko ? "Dalyvauju" : "Nedalyvauju"}
              </span>
            </div>
            <div className="detail-row detail-row--column">
              <span className="detail-label">Apie mane:</span>
              <p className="detail-bio-text">
                {aprasymas || "Aprašymas dar nepridėtas."}
              </p>
            </div>
          </div>
        )}
      </div>

      <div className="my-works-section">
        <div className="profile-tabs-bar">
          <div className="profile-tabs">
            <button
              className={`profile-tab-btn ${aktyvusTabas === "darbai" ? "active" : ""}`}
              onClick={() => setAktyvusTabas("darbai")}
            >
              Mano kūriniai ({manoDarbai.length})
            </button>
            <button
              className={`profile-tab-btn ${aktyvusTabas === "uzsakymai" ? "active" : ""}`}
              onClick={() => setAktyvusTabas("uzsakymai")}
            >
              Gauti užsakymai ({parduotiDarbai.length})
            </button>
          </div>

          <button
            className="btn-add-new-work"
            onClick={() => navigate("/ikelti-preke")}
          >
            + Įkelti naują kūrinį
          </button>
        </div>

        {loadingDarbai ? (
          <p className="works-loading">Kraunama informacija...</p>
        ) : aktyvusTabas === "darbai" ? (
          manoDarbai.length === 0 ? (
            <div className="no-works-box">
              <p>Dar nesate įkėlę nė vieno kūrinio.</p>
            </div>
          ) : (
            <div className="my-works-grid">
              {manoDarbai.map((darbas) => (
                <div key={darbas.id} className="my-work-card">
                  <div
                    className="my-work-img-wrap"
                    onClick={() => navigate(`/menininku-darbai/${darbas.id}`)}
                  >
                    <img
                      src={
                        darbas.nuotraukos?.[0] ||
                        "https://placehold.co/400x400?text=Nėra+Nuotraukos"
                      }
                      alt={darbas.pavadinimas}
                    />
                    {darbas.isParduotas ? (
                      <span className="my-work-sold-tag">Parduota</span>
                    ) : (
                      darbas.kategorija && (
                        <span className="my-work-badge">
                          {darbas.kategorija}
                        </span>
                      )
                    )}
                  </div>

                  <div className="my-work-info">
                    <h3>{darbas.pavadinimas}</h3>
                    <p className="my-work-price">{darbas.kaina} €</p>

                    <div className="my-work-actions">
                      <button
                        className="btn-view-work"
                        onClick={() =>
                          navigate(`/menininku-darbai/${darbas.id}`)
                        }
                      >
                        Peržiūrėti
                      </button>
                      {!darbas.isParduotas && (
                        <button
                          className="btn-delete-work"
                          onClick={() => handleDeleteProduct(darbas.id)}
                        >
                          Ištrinti
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : parduotiDarbai.length === 0 ? (
          <div className="no-works-box">
            <p>Kol kas neturite parduotų kūrinių.</p>
          </div>
        ) : (
          <div className="orders-list">
            {parduotiDarbai.map((darbas) => {
              const uzs = darbas.uzsakymas || {};
              const isIssiusta = uzs.busena === "Išsiųsta";

              return (
                <div key={darbas.id} className="order-item-card">
                  <img
                    src={
                      darbas.nuotraukos?.[0] ||
                      "https://placehold.co/200x200?text=Foto"
                    }
                    alt={darbas.pavadinimas}
                    className="order-item-img"
                  />

                  <div className="order-item-details">
                    <div className="order-item-top">
                      <h3>{darbas.pavadinimas}</h3>
                      <span
                        className={`order-status-badge ${isIssiusta ? "shipped" : "pending"}`}
                      >
                        {uzs.busena || "Laukiama išsiuntimo"}
                      </span>
                    </div>

                    <p className="order-price-line">
                      Kūrinys: <strong>{darbas.kaina} €</strong> · Iš viso su
                      siuntimu:{" "}
                      <strong>{uzs.bendraSuma || darbas.kaina} €</strong>
                    </p>

                    <div className="order-buyer-grid">
                      <div>
                        <span>Pirkėjas:</span>{" "}
                        <strong>{uzs.pirkejoVardas || "Nenurodyta"}</strong>
                      </div>
                      <div>
                        <span>Telefonas:</span>{" "}
                        <strong>{uzs.telefonas || "Nenurodyta"}</strong>
                      </div>
                      <div>
                        <span>El. paštas:</span>{" "}
                        <strong>{uzs.elPastas || "Nenurodyta"}</strong>
                      </div>
                      <div>
                        <span>Kurjeris:</span>{" "}
                        <strong>{uzs.kurjeris || "Nenurodyta"}</strong>
                      </div>
                      <div className="order-address-full">
                        <span>Pristatymo adresas:</span>{" "}
                        <strong>{uzs.adresas || "Nenurodyta"}</strong>
                      </div>
                    </div>

                    {isIssiusta ? (
                      uzs.sekimoKodas && (
                        <p className="tracking-saved">
                          Siuntos sekimo kodas:{" "}
                          <strong>{uzs.sekimoKodas}</strong>
                        </p>
                      )
                    ) : (
                      <div className="order-ship-actions">
                        <input
                          type="text"
                          placeholder="Siuntos sekimo kodas (neprivaloma)"
                          value={sekimoKodai[darbas.id] || ""}
                          onChange={(e) =>
                            setSekimoKodai({
                              ...sekimoKodai,
                              [darbas.id]: e.target.value,
                            })
                          }
                          className="tracking-input"
                        />
                        <button
                          className="btn-mark-shipped"
                          onClick={() => handleMarkAsShipped(darbas.id)}
                        >
                          Pažymėti kaip išsiųstą
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default Profilis;
