import React, { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import "./AdminGincai.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";
const FALLBACK_ARTWORK_IMG =
  "https://placehold.co/500x500?text=Nera+Nuotraukos";

const formatDateTime = (value) => {
  if (!value) return "-";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString("lt-LT", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const AdminGincai = () => {
  const navigate = useNavigate();
  const [disputes, setDisputes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [accessDenied, setAccessDenied] = useState(false);
  const [comments, setComments] = useState({});
  const [processingId, setProcessingId] = useState("");
  const [notice, setNotice] = useState({ text: "", type: "" });

  const loadDisputes = useCallback(async () => {
    const token = localStorage.getItem("token");
    if (!token) {
      navigate("/prisijungti");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/admin/disputes`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.status === 403) {
        setAccessDenied(true);
        setLoading(false);
        return;
      }

      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setDisputes(Array.isArray(data.disputes) ? data.disputes : []);
      } else {
        setNotice({
          text: data.message || "Nepavyko užkrauti ginčų sąrašo.",
          type: "error",
        });
      }
    } catch {
      setNotice({
        text: "Serverio klaida kraunant ginčus.",
        type: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    loadDisputes();
  }, [loadDisputes]);

  const handleResolve = async (productId, veiksmas) => {
    const confirmText =
      veiksmas === "refund"
        ? "Ar tikrai norite GRĄŽINTI pinigus pirkėjui per Stripe? Šio veiksmo atšaukti negalima."
        : "Ar tikrai norite IŠMOKĖTI lėšas menininkui per Stripe Connect? Šio veiksmo atšaukti negalima.";

    if (!window.confirm(confirmText)) return;

    const token = localStorage.getItem("token");
    if (!token) return;

    setProcessingId(`${productId}-${veiksmas}`);
    setNotice({ text: "", type: "" });

    try {
      const res = await fetch(
        `${API_URL}/api/admin/disputes/${productId}/resolve`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            veiksmas,
            komentaras: (comments[productId] || "").trim(),
          }),
        },
      );

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice({
          text: data.message || "Nepavyko išspręsti ginčo.",
          type: "error",
        });
        return;
      }

      setNotice({
        text: data.message || "Ginčas sėkmingai išspręstas!",
        type: "success",
      });
      await loadDisputes();
    } catch {
      setNotice({
        text: "Serverio klaida vykdant Stripe operaciją.",
        type: "error",
      });
    } finally {
      setProcessingId("");
    }
  };

  if (loading) {
    return (
      <div className="admin-disputes-page">
        <p>Kraunami ginčų duomenys...</p>
      </div>
    );
  }

  if (accessDenied) {
    return (
      <div className="admin-disputes-page">
        <div className="admin-dispute-card">
          <h1>Prieiga draudžiama</h1>
          <p>
            Šis puslapis pasiekiamas tik platformos administratoriui
            (prisijungus su el. paštu, nurodytu serverio{" "}
            <code>ADMIN_EMAIL</code> kintamajame).
          </p>
        </div>
      </div>
    );
  }

  const activeDisputes = disputes.filter((d) => d.uzsakymas?.gincasAktyvus);
  const resolvedDisputes = disputes.filter((d) => !d.uzsakymas?.gincasAktyvus);

  return (
    <div className="admin-disputes-page">
      <div className="admin-disputes-header">
        <div>
          <h1>Administratoriaus ginčų valdymas</h1>
          <p>
            Aktyvūs ginčai: <strong>{activeDisputes.length}</strong> •
            Išspręsti: <strong>{resolvedDisputes.length}</strong>
          </p>
        </div>
        <button
          type="button"
          className="btn-admin-refresh"
          onClick={loadDisputes}
        >
          Atnaujinti sąrašą
        </button>
      </div>

      {notice.text && (
        <div className={`admin-notice ${notice.type}`}>{notice.text}</div>
      )}

      {disputes.length === 0 ? (
        <div className="admin-dispute-card">
          <p>Šiuo metu užregistruotų ginčų nėra.</p>
        </div>
      ) : (
        <div className="admin-disputes-list">
          {disputes.map((item) => {
            const order = item.uzsakymas || {};
            const isActive = Boolean(order.gincasAktyvus);
            const messages = Array.isArray(order.zinutes) ? order.zinutes : [];

            return (
              <div
                key={item.id}
                className={`admin-dispute-card ${isActive ? "is-active" : "is-resolved"}`}
              >
                <div className="admin-dispute-top">
                  <div className="admin-artwork-meta">
                    <img
                      src={item.nuotraukos?.[0] || FALLBACK_ARTWORK_IMG}
                      alt={item.pavadinimas}
                      onError={(e) => {
                        e.currentTarget.src = FALLBACK_ARTWORK_IMG;
                      }}
                    />
                    <div>
                      <h3>
                        #{item.id} — {item.pavadinimas}
                      </h3>
                      <p>
                        Kūrinio kaina:{" "}
                        <strong>{order.pardavejoSuma ?? item.kaina} €</strong> •
                        Pirkėjas sumokėjo:{" "}
                        <strong>{order.bendraSuma ?? item.kaina} €</strong>
                      </p>
                      <p>
                        Būsena: <strong>{order.busena}</strong>
                      </p>
                    </div>
                  </div>

                  <span
                    className={`admin-status-badge ${isActive ? "active" : "resolved"}`}
                  >
                    {isActive ? "AKTYVUS GINČAS" : "IŠSPRĘSTA"}
                  </span>
                </div>

                <div className="admin-parties-grid">
                  <div className="admin-party-box">
                    <strong>Pirkėjas (pretenzijos autorius)</strong>
                    <p>{order.pirkejoVardas || "-"}</p>
                    <p>{order.elPastas || "-"}</p>
                    <p>Tel.: {order.telefonas || "-"}</p>
                  </div>

                  <div className="admin-party-box">
                    <strong>Menininkas (pardavėjas)</strong>
                    <p>{item.autorius}</p>
                    <p>{item.sellerInfo?.email || "-"}</p>
                    <p>
                      Stripe Connect:{" "}
                      {item.sellerInfo?.stripeReady
                        ? "Aktyvus"
                        : item.sellerInfo?.hasStripe
                          ? "Sukurta (nebaigta)"
                          : "Neprijungta"}
                    </p>
                  </div>

                  <div className="admin-party-box">
                    <strong>Siuntos duomenys</strong>
                    <p>Kurjeris: {order.kurjeris || "-"}</p>
                    <p>Sekimo kodas: {order.sekimoKodas || "Nėra"}</p>
                    <p>Išsiųsta: {formatDateTime(order.issiuntimoData)}</p>
                  </div>
                </div>

                <div className="admin-reason-box">
                  <strong>
                    Pirkėjo nurodyta ginčo priežastis (
                    {formatDateTime(order.gincoData)}):
                  </strong>
                  <p>{order.gincoPriezastis || "-"}</p>
                </div>

                <details className="admin-chat-details">
                  <summary>
                    Peržiūrėti užsakymo susirašinėjimą ({messages.length}{" "}
                    įrašai)
                  </summary>
                  <div className="admin-chat-log">
                    {messages.length === 0 ? (
                      <p>Žinučių nėra.</p>
                    ) : (
                      messages.map((m, idx) => (
                        <div key={m._id || idx} className="admin-chat-line">
                          <span className="admin-chat-time">
                            [{formatDateTime(m.data)}]
                          </span>{" "}
                          <strong>{m.siuntejoVardas}:</strong> {m.tekstas}
                        </div>
                      ))
                    )}
                  </div>
                </details>

                {isActive ? (
                  <div className="admin-resolve-controls">
                    <input
                      type="text"
                      placeholder="Administratoriaus sprendimo komentaras (bus matomas abiems pusėms ir išsiųstas el. paštu)..."
                      value={comments[item.id] || ""}
                      onChange={(e) =>
                        setComments((prev) => ({
                          ...prev,
                          [item.id]: e.target.value,
                        }))
                      }
                    />
                    <div className="admin-resolve-buttons">
                      <button
                        type="button"
                        className="btn-admin-refund"
                        disabled={Boolean(processingId)}
                        onClick={() => handleResolve(item.id, "refund")}
                      >
                        {processingId === `${item.id}-refund`
                          ? "Vykdomas grąžinimas..."
                          : `Grąžinti pinigus pirkėjui (${order.bendraSuma ?? item.kaina} €)`}
                      </button>

                      <button
                        type="button"
                        className="btn-admin-payout"
                        disabled={Boolean(processingId)}
                        onClick={() => handleResolve(item.id, "payout")}
                      >
                        {processingId === `${item.id}-payout`
                          ? "Pervedama..."
                          : `Išmokėti lėšas menininkui (${order.pardavejoSuma ?? item.kaina} €)`}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="admin-resolved-summary">
                    <strong>Priimtas sprendimas:</strong>{" "}
                    {order.gincoSprendimas || order.busena}
                    {order.stripeRefundId &&
                      ` • Refund ID: ${order.stripeRefundId}`}
                    {order.stripeTransferId &&
                      ` • Transfer ID: ${order.stripeTransferId}`}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default AdminGincai;
