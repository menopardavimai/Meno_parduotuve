import React, { useState, useEffect, useRef } from "react";
import "./UzsakymoPokalbisModal.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";
const FALLBACK_ARTWORK_IMG =
  "https://placehold.co/500x500?text=Nera+Nuotraukos";

const formatDateTime = (value) => {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("lt-LT", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const getCarrierTrackingUrl = (carrierName = "", trackingCode = "") => {
  const code = encodeURIComponent(trackingCode.trim());
  if (!code) return "";
  const lower = carrierName.toLowerCase();
  if (lower.includes("omniva")) {
    return `https://www.omniva.lt/privatus/siuntos_sekimas?barcode=${code}`;
  }
  if (lower.includes("dpd")) {
    return `https://tracking.dpd.de/status/lt_LT/parcel/${code}`;
  }
  if (lower.includes("lp express") || lower.includes("unisend")) {
    return `https://www.post.lt/siuntu-sekimas?parcels=${code}`;
  }
  if (lower.includes("venipak")) {
    return `https://go.venipak.lt/ws/tracking.php?type=1&output=html&code=${code}`;
  }
  return "";
};

const UzsakymoPokalbisModal = ({
  product,
  currentUser,
  onClose,
  onProductUpdated,
}) => {
  const [liveProduct, setLiveProduct] = useState(product);
  const [messageText, setMessageText] = useState("");
  const [sending, setSending] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [showDisputeForm, setShowDisputeForm] = useState(false);
  const [disputeReason, setDisputeReason] = useState("");
  const [feedback, setFeedback] = useState({ text: "", type: "" });
  const chatBottomRef = useRef(null);

  useEffect(() => {
    setLiveProduct(product);
  }, [product]);

  const productId = liveProduct?.id || liveProduct?._id;
  const order = liveProduct?.uzsakymas || {};
  const messages = Array.isArray(order.zinutes) ? order.zinutes : [];

  const currentUserId = String(currentUser?.id || currentUser?._id || "");
  const currentUserEmail = String(currentUser?.email || "")
    .trim()
    .toLowerCase();
  const isBuyer =
    Boolean(currentUserEmail) &&
    currentUserEmail ===
      String(order.elPastas || "")
        .trim()
        .toLowerCase();

  // Automatinis susirašinėjimo ir siuntos būsenos atnaujinimas kas 5 sek.
  useEffect(() => {
    if (!productId) return;
    const token = localStorage.getItem("token");
    if (!token) return;

    let isMounted = true;
    const fetchLatest = async () => {
      try {
        const res = await fetch(
          `${API_URL}/api/products/${productId}/uzsakymas`,
          {
            headers: { Authorization: `Bearer ${token}` },
          },
        );
        if (!res.ok || !isMounted) return;
        const data = await res.json();
        if (isMounted && data.product) {
          setLiveProduct(data.product);
          if (onProductUpdated) onProductUpdated(data.product);
        }
      } catch {
        // Ignoruojame laikinus tinklo trikdžius fone
      }
    };

    fetchLatest();
    const interval = setInterval(fetchLatest, 5000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [productId, onProductUpdated]);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  if (!liveProduct) return null;

  const isShipped =
    Boolean(order.issiuntimoData) ||
    order.busena === "Išsiųsta" ||
    order.busena === "Gauta (Išmokėta)" ||
    order.busena === "Gauta (Automatiškai išmokėta)";

  const isDelivered =
    Boolean(order.gavimoData) ||
    order.busena === "Gauta (Išmokėta)" ||
    order.busena === "Gauta (Automatiškai išmokėta)";

  const trackingUrl = order.sekimoKodas
    ? getCarrierTrackingUrl(order.kurjeris, order.sekimoKodas)
    : "";

  const handleSendMessage = async (e) => {
    e.preventDefault();
    const trimmed = messageText.trim();
    if (!trimmed) return;

    const token = localStorage.getItem("token");
    if (!token) return;

    setSending(true);
    setFeedback({ text: "", type: "" });

    try {
      const res = await fetch(`${API_URL}/api/products/${productId}/zinutes`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ tekstas: trimmed }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.product) {
        setLiveProduct(data.product);
        if (onProductUpdated) onProductUpdated(data.product);
        setMessageText("");
      } else {
        setFeedback({
          text: data.message || "Nepavyko išsiųsti žinutės.",
          type: "error",
        });
      }
    } catch {
      setFeedback({ text: "Serverio klaida siunčiant žinutę.", type: "error" });
    } finally {
      setSending(false);
    }
  };

  const handleConfirmDelivery = async () => {
    const token = localStorage.getItem("token");
    if (!token) return;

    setActionLoading(true);
    setFeedback({ text: "", type: "" });

    try {
      const res = await fetch(
        `${API_URL}/api/products/${productId}/patvirtinti-gavima`,
        {
          method: "PATCH",
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.product) {
        setLiveProduct(data.product);
        if (onProductUpdated) onProductUpdated(data.product);
        setFeedback({
          text: "Gavimas patvirtintas! Lėšos pervestos menininkui.",
          type: "success",
        });
      } else {
        setFeedback({
          text: data.message || "Nepavyko patvirtinti gavimo.",
          type: "error",
        });
      }
    } catch {
      setFeedback({ text: "Serverio klaida.", type: "error" });
    } finally {
      setActionLoading(false);
    }
  };

  const handleSubmitDispute = async (e) => {
    e.preventDefault();
    const reason = disputeReason.trim();
    if (!reason) return;

    const token = localStorage.getItem("token");
    if (!token) return;

    setActionLoading(true);
    setFeedback({ text: "", type: "" });

    try {
      const res = await fetch(`${API_URL}/api/products/${productId}/gincas`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ priezastis: reason }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.product) {
        setLiveProduct(data.product);
        if (onProductUpdated) onProductUpdated(data.product);
        setShowDisputeForm(false);
        setDisputeReason("");
        setFeedback({
          text: "Ginčas užregistruotas, lėšų pervedimas sustabdytas.",
          type: "success",
        });
      } else {
        setFeedback({
          text: data.message || "Nepavyko atidaryti ginčo.",
          type: "error",
        });
      }
    } catch {
      setFeedback({ text: "Serverio klaida.", type: "error" });
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="order-chat-backdrop" onClick={onClose}>
      <div
        className="order-chat-modal"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="order-chat-header">
          <div className="order-chat-product">
            <img
              src={liveProduct.nuotraukos?.[0] || FALLBACK_ARTWORK_IMG}
              alt={liveProduct.pavadinimas}
              onError={(e) => {
                e.currentTarget.src = FALLBACK_ARTWORK_IMG;
              }}
            />
            <div>
              <h3>{liveProduct.pavadinimas}</h3>
              <p>
                {isBuyer
                  ? `Pardavėjas: ${liveProduct.autorius}`
                  : `Pirkėjas: ${order.pirkejoVardas || order.elPastas}`}{" "}
                • <strong>{order.bendraSuma || liveProduct.kaina} €</strong>
              </p>
            </div>
          </div>
          <button
            type="button"
            className="order-chat-close"
            onClick={onClose}
            aria-label="Uždaryti"
          >
            ✕
          </button>
        </div>

        {/* 3 žingsnių siuntos būsenos juosta */}
        <div className="order-tracker-bar">
          <div className="tracker-step done">
            <span className="tracker-dot">✓</span>
            <div>
              <strong>Užsakyta</strong>
              <small>{formatDateTime(order.data) || "Apmokėta"}</small>
            </div>
          </div>

          <div className={`tracker-step ${isShipped ? "done" : ""}`}>
            <span className="tracker-dot">{isShipped ? "✓" : "2"}</span>
            <div>
              <strong>Išsiųsta</strong>
              <small>
                {isShipped
                  ? formatDateTime(order.issiuntimoData) || "Išsiųsta"
                  : "Laukiama išsiuntimo"}
              </small>
            </div>
          </div>

          <div className={`tracker-step ${isDelivered ? "done" : ""}`}>
            <span className="tracker-dot">{isDelivered ? "✓" : "3"}</span>
            <div>
              <strong>Gauta</strong>
              <small>
                {isDelivered
                  ? formatDateTime(order.gavimoData) || "Patvirtinta"
                  : "Laukiama pristatymo"}
              </small>
            </div>
          </div>
        </div>

        {/* Sekimo kodo ir kurjerio juosta */}
        <div className="order-shipping-strip">
          <span>
            <strong>Pristatymas:</strong> {order.kurjeris || "-"} (
            {order.adresas || "-"})
          </span>
          {order.sekimoKodas && (
            <span className="tracking-pill">
              Sekimo kodas:{" "}
              {trackingUrl ? (
                <a
                  href={trackingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ color: "inherit", textDecoration: "underline" }}
                >
                  <strong>{order.sekimoKodas} ↗</strong>
                </a>
              ) : (
                <strong>{order.sekimoKodas}</strong>
              )}
            </span>
          )}
        </div>

        {feedback.text && (
          <div className={`order-chat-alert ${feedback.type}`}>
            {feedback.text}
          </div>
        )}

        {/* Susirašinėjimo ir sistemos įvykių srautas */}
        <div className="order-chat-messages">
          {messages.length === 0 ? (
            <div className="chat-system-bubble">
              Užsakymas sukurtas. Čia galite susirašinėti dėl kūrinio supakavimo
              ir pristatymo.
            </div>
          ) : (
            messages.map((msg, idx) => {
              if (msg.tipas === "system") {
                return (
                  <div key={msg._id || idx} className="chat-system-bubble">
                    <span>{msg.tekstas}</span>
                    {msg.data && <small>{formatDateTime(msg.data)}</small>}
                  </div>
                );
              }

              const isMine =
                currentUserId && String(msg.siuntejoId) === currentUserId;

              return (
                <div
                  key={msg._id || idx}
                  className={`chat-msg-row ${isMine ? "mine" : "theirs"}`}
                >
                  <div className="chat-msg-bubble">
                    <div className="chat-msg-meta">
                      <strong>{isMine ? "Jūs" : msg.siuntejoVardas}</strong>
                      <span>{formatDateTime(msg.data)}</span>
                    </div>
                    <p>{msg.tekstas}</p>
                  </div>
                </div>
              );
            })
          )}
          <div ref={chatBottomRef} />
        </div>

        {/* Pirkėjo greitieji mygtukai pokalbio viduje */}
        {isBuyer && !isDelivered && (
          <div className="order-chat-buyer-actions">
            {!showDisputeForm ? (
              <div className="buyer-action-buttons">
                <button
                  type="button"
                  className="btn-confirm-delivery"
                  disabled={actionLoading}
                  onClick={handleConfirmDelivery}
                >
                  {actionLoading
                    ? "Tvirtinama..."
                    : "✓ Viskas gerai – patvirtinti gavimą"}
                </button>
                {!order.gincasAktyvus && (
                  <button
                    type="button"
                    className="btn-open-dispute"
                    disabled={actionLoading}
                    onClick={() => setShowDisputeForm(true)}
                  >
                    Turiu problemą
                  </button>
                )}
              </div>
            ) : (
              <form
                onSubmit={handleSubmitDispute}
                className="dispute-inline-form"
              >
                <input
                  type="text"
                  placeholder="Aprašykite problemą (pvz., kūrinys pažeistas siuntimo metu)..."
                  value={disputeReason}
                  onChange={(e) => setDisputeReason(e.target.value)}
                  required
                />
                <button
                  type="submit"
                  className="btn-open-dispute"
                  disabled={actionLoading}
                >
                  Pateikti
                </button>
                <button
                  type="button"
                  className="btn-cancel-dispute"
                  onClick={() => setShowDisputeForm(false)}
                >
                  Atšaukti
                </button>
              </form>
            )}
          </div>
        )}

        {/* Žinutės rašymo forma */}
        <form onSubmit={handleSendMessage} className="order-chat-input-bar">
          <input
            type="text"
            placeholder="Rašykite žinutę..."
            value={messageText}
            onChange={(e) => setMessageText(e.target.value)}
            disabled={sending}
          />
          <button type="submit" disabled={sending || !messageText.trim()}>
            {sending ? "..." : "Siųsti"}
          </button>
        </form>
      </div>
    </div>
  );
};

export default UzsakymoPokalbisModal;
