import React, { useState, useEffect, useCallback } from "react";
import { useNavigate, Link } from "react-router-dom";
import "./AdminPanel.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";
const ADMIN_TOKEN_KEY = "admin_panel_unlock_token";
const FALLBACK_ARTWORK_IMG =
  "https://placehold.co/500x500?text=Nera+Nuotraukos";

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

const formatDate = (value) => {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("lt-LT", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const AdminPanel = () => {
  const navigate = useNavigate();

  const [adminInfo, setAdminInfo] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [accessDenied, setAccessDenied] = useState(false);

  const [adminToken, setAdminToken] = useState(
    () => sessionStorage.getItem(ADMIN_TOKEN_KEY) || "",
  );
  const [panelPassword, setPanelPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const [unlockError, setUnlockError] = useState("");

  const [activeTab, setActiveTab] = useState("orders");
  const [disputesOnly, setDisputesOnly] = useState(true);

  const [stats, setStats] = useState(null);
  const [orders, setOrders] = useState([]);
  const [products, setProducts] = useState([]);
  const [users, setUsers] = useState([]);

  const [searchQuery, setSearchQuery] = useState("");
  const [loadingData, setLoadingData] = useState(false);
  const [alertMsg, setAlertMsg] = useState({ text: "", type: "" });

  const [adminComments, setAdminComments] = useState({});
  const [resolvingOrderId, setResolvingOrderId] = useState("");
  const [expandedChatId, setExpandedChatId] = useState("");
  const [deletingId, setDeletingId] = useState("");

  const lockAdminPanel = useCallback((reason = "") => {
    sessionStorage.removeItem(ADMIN_TOKEN_KEY);
    setAdminToken("");
    setPanelPassword("");
    setStats(null);
    setOrders([]);
    setProducts([]);
    setUsers([]);
    if (reason) setUnlockError(reason);
  }, []);

  const fetchAllAdminData = useCallback(
    async (userToken, unlockedToken) => {
      if (!userToken || !unlockedToken) return;
      setLoadingData(true);
      try {
        const headers = {
          Authorization: `Bearer ${userToken}`,
          "x-admin-token": unlockedToken,
        };

        const [statsRes, ordersRes, productsRes, usersRes] = await Promise.all([
          fetch(`${API_URL}/api/admin/stats`, { headers }),
          fetch(`${API_URL}/api/admin/orders`, { headers }),
          fetch(`${API_URL}/api/admin/products`, { headers }),
          fetch(`${API_URL}/api/admin/users`, { headers }),
        ]);

        if (
          statsRes.status === 403 ||
          ordersRes.status === 403 ||
          productsRes.status === 403 ||
          usersRes.status === 403
        ) {
          lockAdminPanel(
            "Sesija baigėsi. Įveskite administratoriaus slaptažodį.",
          );
          return;
        }

        const [statsData, ordersData, productsData, usersData] =
          await Promise.all([
            statsRes.json().catch(() => ({})),
            ordersRes.json().catch(() => ({})),
            productsRes.json().catch(() => ({})),
            usersRes.json().catch(() => ({})),
          ]);

        if (statsRes.ok && statsData.stats) setStats(statsData.stats);
        if (ordersRes.ok && Array.isArray(ordersData.orders)) {
          setOrders(ordersData.orders);
        }
        if (productsRes.ok && Array.isArray(productsData.products)) {
          setProducts(productsData.products);
        }
        if (usersRes.ok && Array.isArray(usersData.users)) {
          setUsers(usersData.users);
        }
      } catch (err) {
        console.error("Klaida kraunant admin duomenis:", err);
        setAlertMsg({
          text: "Nepavyko užkrauti visų administratoriaus duomenų.",
          type: "error",
        });
      } finally {
        setLoadingData(false);
      }
    },
    [lockAdminPanel],
  );

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      navigate("/prisijungti");
      return;
    }

    let cancelled = false;

    const verifyAdmin = async () => {
      try {
        const res = await fetch(`${API_URL}/api/admin/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json().catch(() => ({}));

        if (cancelled) return;

        if (!res.ok || !data.success) {
          setAccessDenied(true);
          setAuthChecking(false);
          return;
        }

        setAdminInfo(data.admin);
        setAuthChecking(false);

        const savedAdminToken = sessionStorage.getItem(ADMIN_TOKEN_KEY);
        if (savedAdminToken) {
          setAdminToken(savedAdminToken);
          fetchAllAdminData(token, savedAdminToken);
        }
      } catch {
        if (!cancelled) {
          setAccessDenied(true);
          setAuthChecking(false);
        }
      }
    };

    verifyAdmin();
    return () => {
      cancelled = true;
    };
  }, [navigate, fetchAllAdminData]);

  const handleUnlockSubmit = async (e) => {
    e.preventDefault();
    const token = localStorage.getItem("token");
    if (!token) {
      navigate("/prisijungti");
      return;
    }

    if (!panelPassword) {
      setUnlockError("Įveskite slaptažodį.");
      return;
    }

    setUnlocking(true);
    setUnlockError("");

    try {
      const res = await fetch(`${API_URL}/api/admin/verify-password`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ password: panelPassword }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success || !data.adminToken) {
        setUnlockError(
          data.message || "Neteisingas administratoriaus slaptažodis.",
        );
        return;
      }

      sessionStorage.setItem(ADMIN_TOKEN_KEY, data.adminToken);
      setAdminToken(data.adminToken);
      setPanelPassword("");
      fetchAllAdminData(token, data.adminToken);
    } catch {
      setUnlockError("Serverio klaida tikrinant slaptažodį.");
    } finally {
      setUnlocking(false);
    }
  };

  const handleResolveDispute = async (productId, sprendimas) => {
    const confirmText =
      sprendimas === "payout"
        ? "Patvirtinti ginčo sprendimą MENININKO naudai ir pervesti lėšas per Stripe?"
        : "Patvirtinti ginčo sprendimą PIRKĖJO naudai ir grąžinti sumokėtus pinigus?";

    if (!window.confirm(confirmText)) return;

    const token = localStorage.getItem("token");
    if (!token || !adminToken) return;

    setResolvingOrderId(`${productId}-${sprendimas}`);
    setAlertMsg({ text: "", type: "" });

    try {
      const komentaras = (adminComments[productId] || "").trim();
      const res = await fetch(
        `${API_URL}/api/admin/orders/${productId}/resolve-dispute`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
            "x-admin-token": adminToken,
          },
          body: JSON.stringify({ sprendimas, komentaras }),
        },
      );

      const data = await res.json().catch(() => ({}));
      if (res.status === 403 && data.requirePassword) {
        lockAdminPanel(data.message);
        return;
      }
      if (!res.ok || !data.success) {
        setAlertMsg({
          text: data.message || "Nepavyko išspręsti ginčo.",
          type: "error",
        });
        return;
      }

      if (data.product) {
        setOrders((prev) =>
          prev.map((o) =>
            String(o.id || o._id) === String(productId) ? data.product : o,
          ),
        );
        setProducts((prev) =>
          prev.map((p) =>
            String(p.id || p._id) === String(productId) ? data.product : p,
          ),
        );
      }

      setStats((prev) =>
        prev
          ? {
              ...prev,
              activeDisputes: Math.max(0, (prev.activeDisputes || 1) - 1),
            }
          : prev,
      );

      setAdminComments((prev) => ({ ...prev, [productId]: "" }));
      setAlertMsg({
        text: data.message || "Ginčas sėkmingai išspręstas!",
        type: "success",
      });
    } catch {
      setAlertMsg({
        text: "Serverio klaida sprendžiant ginčą.",
        type: "error",
      });
    } finally {
      setResolvingOrderId("");
    }
  };

  const handleDeleteProduct = async (product) => {
    const productId = product.id || product._id;
    const isSold = Boolean(product.isParduotas);
    const confirmMsg = isSold
      ? `DĖMESIO: kūrinys „${product.pavadinimas}“ jau PARDUOTAS. Ar tikrai norite jį ištrinti priverstinai?`
      : `Ar tikrai norite ištrinti kūrinį „${product.pavadinimas}“?`;

    if (!window.confirm(confirmMsg)) return;

    const token = localStorage.getItem("token");
    if (!token || !adminToken) return;

    setDeletingId(`product-${productId}`);
    setAlertMsg({ text: "", type: "" });

    try {
      const url = `${API_URL}/api/admin/products/${productId}${isSold ? "?force=true" : ""}`;
      const res = await fetch(url, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
          "x-admin-token": adminToken,
        },
      });

      const data = await res.json().catch(() => ({}));
      if (res.status === 403 && data.requirePassword) {
        lockAdminPanel(data.message);
        return;
      }
      if (!res.ok || !data.success) {
        setAlertMsg({
          text: data.message || "Nepavyko ištrinti kūrinio.",
          type: "error",
        });
        return;
      }

      setProducts((prev) =>
        prev.filter((p) => String(p.id || p._id) !== String(productId)),
      );
      setOrders((prev) =>
        prev.filter((o) => String(o.id || o._id) !== String(productId)),
      );
      setAlertMsg({
        text: data.message || "Kūrinys pašalintas.",
        type: "success",
      });
    } catch {
      setAlertMsg({
        text: "Serverio klaida šalinant kūrinį.",
        type: "error",
      });
    } finally {
      setDeletingId("");
    }
  };

  const handleDeleteUser = async (targetUser) => {
    const targetId = targetUser._id || targetUser.id;
    if (
      !window.confirm(
        `Ar tikrai norite negrįžtamai ištrinti vartotoją ${targetUser.name} (${targetUser.email})?`,
      )
    ) {
      return;
    }

    const token = localStorage.getItem("token");
    if (!token || !adminToken) return;

    setDeletingId(`user-${targetId}`);
    setAlertMsg({ text: "", type: "" });

    try {
      const res = await fetch(`${API_URL}/api/admin/users/${targetId}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
          "x-admin-token": adminToken,
        },
      });

      const data = await res.json().catch(() => ({}));
      if (res.status === 403 && data.requirePassword) {
        lockAdminPanel(data.message);
        return;
      }
      if (!res.ok || !data.success) {
        setAlertMsg({
          text: data.message || "Nepavyko pašalinti vartotojo.",
          type: "error",
        });
        return;
      }

      setUsers((prev) =>
        prev.filter((u) => String(u._id || u.id) !== String(targetId)),
      );
      setAlertMsg({
        text: data.message || "Vartotojas pašalintas.",
        type: "success",
      });
    } catch {
      setAlertMsg({
        text: "Serverio klaida šalinant vartotoją.",
        type: "error",
      });
    } finally {
      setDeletingId("");
    }
  };

  if (authChecking) {
    return (
      <div className="admin-page">
        <div className="admin-status-box">
          Tikrinamos administratoriaus teisės...
        </div>
      </div>
    );
  }

  if (accessDenied) {
    return (
      <div className="admin-page">
        <div className="admin-status-box admin-denied">
          <h2>Prieiga draudžiama</h2>
          <p>Šis puslapis pasiekiamas tik platformos administratoriams.</p>
          <Link to="/" className="admin-btn-primary">
            Grįžti į pagrindinį puslapį
          </Link>
        </div>
      </div>
    );
  }

  if (!adminToken) {
    return (
      <div className="admin-page">
        <div className="admin-status-box admin-lock-box">
          <h2>Administratoriaus patvirtinimas</h2>
          <p>
            Prisijungta kaip <strong>{adminInfo?.email}</strong>. Norėdami
            atidaryti valdymo skydelį, įveskite papildomą administratoriaus
            slaptažodį.
          </p>

          {unlockError && (
            <div className="admin-alert error" style={{ textAlign: "left" }}>
              {unlockError}
            </div>
          )}

          <form onSubmit={handleUnlockSubmit} className="admin-lock-form">
            <div className="admin-password-row">
              <input
                type={showPassword ? "text" : "password"}
                className="admin-password-input"
                placeholder="Įveskite administratoriaus slaptažodį"
                value={panelPassword}
                onChange={(e) => setPanelPassword(e.target.value)}
                autoFocus
                required
              />
              <button
                type="button"
                className="admin-btn-secondary"
                onClick={() => setShowPassword((prev) => !prev)}
              >
                {showPassword ? "Slėpti" : "Rodyti"}
              </button>
            </div>

            <div className="admin-lock-actions">
              <button
                type="submit"
                className="admin-btn-primary"
                disabled={unlocking}
              >
                {unlocking ? "Tikrinama..." : "Atrakinti skydelį"}
              </button>
              <Link to="/profilis" className="admin-btn-secondary">
                Atgal į profilį
              </Link>
            </div>
          </form>
        </div>
      </div>
    );
  }

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const visibleOrders = orders.filter((order) => {
    if (disputesOnly && !order.uzsakymas?.gincasAktyvus) return false;
    if (!normalizedQuery) return true;
    const haystack = [
      order.pavadinimas,
      order.autorius,
      order.uzsakymas?.pirkejoVardas,
      order.uzsakymas?.elPastas,
      order.uzsakymas?.sekimoKodas,
      String(order.id || ""),
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(normalizedQuery);
  });

  const visibleProducts = products.filter((p) => {
    if (!normalizedQuery) return true;
    const haystack = [
      p.pavadinimas,
      p.autorius,
      p.kategorija,
      String(p.id || ""),
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(normalizedQuery);
  });

  const visibleUsers = users.filter((u) => {
    if (!normalizedQuery) return true;
    const haystack = [u.name, u.email, u.siuntejoMiestas, u.telefonas]
      .join(" ")
      .toLowerCase();
    return haystack.includes(normalizedQuery);
  });

  const activeDisputesCount = orders.filter(
    (o) => o.uzsakymas?.gincasAktyvus,
  ).length;

  return (
    <div className="admin-page">
      <div className="admin-topbar">
        <div>
          <h1>Administratoriaus skydelis</h1>
          <p className="admin-subtitle">
            Prisijungęs administratorius:{" "}
            <strong>{adminInfo?.vardas || adminInfo?.email}</strong> (
            {adminInfo?.email})
          </p>
        </div>
        <div className="admin-topbar-actions">
          <button
            type="button"
            className="admin-btn-secondary"
            disabled={loadingData}
            onClick={() => {
              const token = localStorage.getItem("token");
              if (token && adminToken) fetchAllAdminData(token, adminToken);
            }}
          >
            {loadingData ? "Atnaujinama..." : "Atnaujinti duomenis"}
          </button>
          <button
            type="button"
            className="admin-btn-danger"
            onClick={() => lockAdminPanel("")}
          >
            Užrakinti skydelį
          </button>
        </div>
      </div>

      {alertMsg.text && (
        <div className={`admin-alert ${alertMsg.type}`}>{alertMsg.text}</div>
      )}

      {stats && (
        <div className="admin-stats-grid">
          <div className="admin-stat-card highlight-dispute">
            <span className="stat-label">Aktyvūs ginčai</span>
            <strong className="stat-value">{stats.activeDisputes}</strong>
            <span className="stat-sub">Reikalauja peržiūros</span>
          </div>
          <div className="admin-stat-card">
            <span className="stat-label">Bendra apyvarta</span>
            <strong className="stat-value">{stats.totalTurnover} €</strong>
            <span className="stat-sub">
              Parduota kūrinių: {stats.soldCount}
            </span>
          </div>
          <div className="admin-stat-card">
            <span className="stat-label">Platformos mokesčiai</span>
            <strong className="stat-value">{stats.totalPlatformFees} €</strong>
            <span className="stat-sub">
              Išmokos menininkams: {stats.totalArtistPayouts} €
            </span>
          </div>
          <div className="admin-stat-card">
            <span className="stat-label">Vartotojai ir kūriniai</span>
            <strong className="stat-value">
              {stats.totalUsers} / {stats.totalProducts}
            </strong>
            <span className="stat-sub">
              Stripe aktyvūs: {stats.stripeReadyUsers} • Laisvų kūrinių:{" "}
              {stats.availableProducts}
            </span>
          </div>
        </div>
      )}

      <div className="admin-controls-bar">
        <div className="admin-tabs">
          <button
            type="button"
            className={`admin-tab-btn ${activeTab === "orders" ? "active" : ""}`}
            onClick={() => setActiveTab("orders")}
          >
            Ginčai ir užsakymai ({activeDisputesCount} / {orders.length})
          </button>
          <button
            type="button"
            className={`admin-tab-btn ${activeTab === "products" ? "active" : ""}`}
            onClick={() => setActiveTab("products")}
          >
            Kūriniai ({products.length})
          </button>
          <button
            type="button"
            className={`admin-tab-btn ${activeTab === "users" ? "active" : ""}`}
            onClick={() => setActiveTab("users")}
          >
            Vartotojai ({users.length})
          </button>
        </div>

        <div className="admin-filter-tools">
          {activeTab === "orders" && (
            <label className="admin-checkbox-filter">
              <input
                type="checkbox"
                checked={disputesOnly}
                onChange={(e) => setDisputesOnly(e.target.checked)}
              />
              <span>Rodyti tik aktyvius ginčus</span>
            </label>
          )}
          <input
            type="text"
            className="admin-search-input"
            placeholder="Paieška pagal pavadinimą, vardą, el. paštą..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {/* 1. GINČAI IR UŽSAKYMAI */}
      {activeTab === "orders" && (
        <section className="admin-section">
          {visibleOrders.length === 0 ? (
            <p className="admin-empty">
              {disputesOnly
                ? "Šiuo metu aktyvių ginčų nėra."
                : "Pagal pasirinktą filtrą užsakymų nerasta."}
            </p>
          ) : (
            <div className="admin-cards-list">
              {visibleOrders.map((order) => {
                const orderId = order.id || order._id;
                const uzs = order.uzsakymas || {};
                const imgUrl =
                  getImageUrl(order.nuotraukos?.[0]) || FALLBACK_ARTWORK_IMG;
                const messages = Array.isArray(uzs.zinutes) ? uzs.zinutes : [];
                const isChatOpen = expandedChatId === String(orderId);

                return (
                  <div
                    key={orderId}
                    className={`admin-item-card ${uzs.gincasAktyvus ? "card-dispute-border" : ""}`}
                  >
                    <div className="admin-item-main">
                      <img
                        src={imgUrl}
                        alt={order.pavadinimas}
                        className="admin-item-thumb"
                        onError={(e) => {
                          if (e.currentTarget.src !== FALLBACK_ARTWORK_IMG) {
                            e.currentTarget.src = FALLBACK_ARTWORK_IMG;
                          }
                        }}
                      />

                      <div className="admin-item-body">
                        <div className="admin-item-header">
                          <h3>
                            #{order.id} — {order.pavadinimas}
                          </h3>
                          <div className="admin-badges">
                            {uzs.gincasAktyvus && (
                              <span className="admin-badge danger">
                                AKTYVUS GINČAS
                              </span>
                            )}
                            <span className="admin-badge neutral">
                              {uzs.busena || "Užsakyta"}
                            </span>
                          </div>
                        </div>

                        <div className="admin-meta-grid">
                          <p>
                            <strong>Menininkas:</strong> {order.autorius}
                          </p>
                          <p>
                            <strong>Pirkėjas:</strong> {uzs.pirkejoVardas} (
                            {uzs.elPastas}, {uzs.telefonas || "be tel."})
                          </p>
                          <p>
                            <strong>Pristatymas:</strong> {uzs.kurjeris} —{" "}
                            {uzs.adresas}
                            {uzs.sekimoKodas && ` (Kodas: ${uzs.sekimoKodas})`}
                          </p>
                          <p>
                            <strong>Sumos:</strong> Bendra{" "}
                            <strong>{uzs.bendraSuma} €</strong> • Menininkui:{" "}
                            <strong>{uzs.pardavejoSuma} €</strong> • Mokestis:{" "}
                            {uzs.pirkejoApsaugosMokestis} €
                          </p>
                          <p>
                            <strong>Užsakyta:</strong> {formatDate(uzs.data)}{" "}
                            {uzs.issiuntimoData &&
                              `• Išsiųsta: ${formatDate(uzs.issiuntimoData)}`}
                          </p>
                        </div>

                        {uzs.gincasAktyvus && (
                          <div className="admin-dispute-box">
                            <p>
                              <strong>Ginčo priežastis:</strong>{" "}
                              {uzs.gincoPriezastis || "Nenurodyta"}
                            </p>
                            {uzs.gincoData && (
                              <p className="dispute-date">
                                Pateikta: {formatDate(uzs.gincoData)}
                              </p>
                            )}
                          </div>
                        )}

                        {uzs.gincoSprendimas && !uzs.gincasAktyvus && (
                          <p className="admin-resolved-note">
                            <strong>Ankstesnis sprendimas:</strong>{" "}
                            {uzs.gincoSprendimas}
                          </p>
                        )}

                        <div className="admin-inline-actions">
                          <button
                            type="button"
                            className="admin-btn-secondary"
                            onClick={() =>
                              setExpandedChatId(
                                isChatOpen ? "" : String(orderId),
                              )
                            }
                          >
                            {isChatOpen
                              ? "Slėpti susirašinėjimą"
                              : `Peržiūrėti susirašinėjimą (${messages.length})`}
                          </button>
                          <Link
                            to={`/menininku-darbai/${order.id}`}
                            className="admin-btn-link"
                          >
                            Atidaryti kūrinį
                          </Link>
                        </div>

                        {isChatOpen && (
                          <div className="admin-chat-log">
                            {messages.length === 0 ? (
                              <p className="admin-empty-small">Žinučių nėra.</p>
                            ) : (
                              messages.map((m, i) => (
                                <div
                                  key={m._id || i}
                                  className={`admin-chat-msg ${m.tipas === "system" ? "sys" : ""}`}
                                >
                                  <span className="chat-author">
                                    {m.siuntejoVardas} ({formatDate(m.data)}):
                                  </span>{" "}
                                  <span>{m.tekstas}</span>
                                </div>
                              ))
                            )}
                          </div>
                        )}

                        {uzs.gincasAktyvus && (
                          <div className="admin-resolve-panel">
                            <textarea
                              rows="2"
                              placeholder="Administratoriaus komentaras / sprendimo motyvas (matys pirkėjas ir menininkas)..."
                              value={adminComments[orderId] || ""}
                              onChange={(e) =>
                                setAdminComments((prev) => ({
                                  ...prev,
                                  [orderId]: e.target.value,
                                }))
                              }
                            />
                            <div className="admin-resolve-buttons">
                              <button
                                type="button"
                                className="admin-btn-success"
                                disabled={Boolean(resolvingOrderId)}
                                onClick={() =>
                                  handleResolveDispute(orderId, "payout")
                                }
                              >
                                {resolvingOrderId === `${orderId}-payout`
                                  ? "Vykdoma..."
                                  : `Išmokėti menininkui (${uzs.pardavejoSuma} €)`}
                              </button>
                              <button
                                type="button"
                                className="admin-btn-danger"
                                disabled={Boolean(resolvingOrderId)}
                                onClick={() =>
                                  handleResolveDispute(orderId, "refund")
                                }
                              >
                                {resolvingOrderId === `${orderId}-refund`
                                  ? "Grąžinama..."
                                  : `Grąžinti pinigus pirkėjui (${uzs.bendraSuma} €)`}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* 2. KŪRINIAI */}
      {activeTab === "products" && (
        <section className="admin-section">
          {visibleProducts.length === 0 ? (
            <p className="admin-empty">Kūrinių nerasta.</p>
          ) : (
            <div className="admin-cards-list">
              {visibleProducts.map((product) => {
                const productId = product.id || product._id;
                const imgUrl =
                  getImageUrl(product.nuotraukos?.[0]) || FALLBACK_ARTWORK_IMG;

                return (
                  <div key={productId} className="admin-item-card">
                    <div className="admin-item-main">
                      <img
                        src={imgUrl}
                        alt={product.pavadinimas}
                        className="admin-item-thumb"
                        onError={(e) => {
                          if (e.currentTarget.src !== FALLBACK_ARTWORK_IMG) {
                            e.currentTarget.src = FALLBACK_ARTWORK_IMG;
                          }
                        }}
                      />
                      <div className="admin-item-body">
                        <div className="admin-item-header">
                          <h3>
                            #{product.id} — {product.pavadinimas}
                          </h3>
                          <div className="admin-badges">
                            <span
                              className={`admin-badge ${product.isParduotas ? "neutral" : "success"}`}
                            >
                              {product.isParduotas
                                ? "Parduotas"
                                : "Parduodamas"}
                            </span>
                          </div>
                        </div>
                        <p className="admin-meta-line">
                          Autorius: <strong>{product.autorius}</strong> •
                          Kategorija: {product.kategorija} • Kaina:{" "}
                          <strong>{product.kaina} €</strong> • Įkelta:{" "}
                          {formatDate(product.createdAt)}
                        </p>
                        <div className="admin-inline-actions">
                          <Link
                            to={`/menininku-darbai/${product.id}`}
                            className="admin-btn-secondary"
                          >
                            Peržiūrėti
                          </Link>
                          <button
                            type="button"
                            className="admin-btn-danger"
                            disabled={deletingId === `product-${productId}`}
                            onClick={() => handleDeleteProduct(product)}
                          >
                            {deletingId === `product-${productId}`
                              ? "Šalinama..."
                              : "Ištrinti kūrinį"}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* 3. VARTOTOJAI */}
      {activeTab === "users" && (
        <section className="admin-section">
          {visibleUsers.length === 0 ? (
            <p className="admin-empty">Vartotojų nerasta.</p>
          ) : (
            <div className="admin-cards-list">
              {visibleUsers.map((u) => {
                const uid = u._id || u.id;
                const avatar = getImageUrl(u.profileImage);
                const isSelf = String(uid) === String(adminInfo?.id);

                return (
                  <div key={uid} className="admin-item-card">
                    <div className="admin-item-main">
                      {avatar ? (
                        <img
                          src={avatar}
                          alt={u.name}
                          className="admin-user-avatar"
                        />
                      ) : (
                        <div className="admin-user-placeholder">
                          {(u.name || "V").charAt(0).toUpperCase()}
                        </div>
                      )}

                      <div className="admin-item-body">
                        <div className="admin-item-header">
                          <h3>
                            {u.name} {isSelf && "(Jūs)"}
                          </h3>
                          <div className="admin-badges">
                            <span
                              className={`admin-badge ${
                                u.stripeOnboardingComplete
                                  ? "success"
                                  : u.stripeAccountId
                                    ? "warning"
                                    : "neutral"
                              }`}
                            >
                              {u.stripeOnboardingComplete
                                ? "Stripe aktyvuota"
                                : u.stripeAccountId
                                  ? "Stripe nebaigta"
                                  : "Be Stripe"}
                            </span>
                          </div>
                        </div>

                        <p className="admin-meta-line">
                          El. paštas: <strong>{u.email}</strong>
                          {u.telefonas && ` • Tel.: ${u.telefonas}`}
                          {u.siuntejoMiestas &&
                            ` • Miestas: ${u.siuntejoMiestas}`}
                        </p>
                        {Array.isArray(u.zanrai) && u.zanrai.length > 0 && (
                          <p className="admin-meta-line">
                            Žanrai: {u.zanrai.join(", ")}
                          </p>
                        )}
                        <p className="admin-meta-line">
                          Registruotas: {formatDate(u.createdAt)}
                        </p>

                        {!isSelf && (
                          <div className="admin-inline-actions">
                            <button
                              type="button"
                              className="admin-btn-danger"
                              disabled={deletingId === `user-${uid}`}
                              onClick={() => handleDeleteUser(u)}
                            >
                              {deletingId === `user-${uid}`
                                ? "Šalinama..."
                                : "Pašalinti vartotoją"}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
};

export default AdminPanel;
