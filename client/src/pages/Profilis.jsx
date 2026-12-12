import React, { useState, useEffect, useCallback } from "react";
import { useNavigate, Link, useSearchParams } from "react-router-dom";
import { MENO_ZANRAI } from "../constants/genres";
import { isNativeMobileApp } from "../utils/mobileCamera";
import EditProductModal from "../components/EditProductModal";
import UzsakymoPokalbisModal from "../components/UzsakymoPokalbisModal";
import "./Profilis.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";
const MAX_AVATAR_SIZE_BYTES = 5 * 1024 * 1024;
const FALLBACK_ARTWORK_IMG =
  "https://placehold.co/500x500?text=Nera+Nuotraukos";

const PROFILE_PLANS = [
  { days: 7, price: 5, label: "7 d. (5 €)" },
  { days: 14, price: 9, label: "14 d. (9 €)" },
];

const PRODUCT_PLANS = [
  { days: 7, price: 3, label: "7 d. (3 €)" },
  { days: 14, price: 5, label: "14 d. (5 €)" },
];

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

const extractProducts = (raw) => {
  if (Array.isArray(raw)) return raw;
  if (raw && typeof raw === "object") {
    for (const key of ["products", "darbai", "data"]) {
      if (Array.isArray(raw[key])) return raw[key];
    }
  }
  return [];
};

const isPromotedActive = (until) => {
  if (!until) return false;
  const ts = new Date(until).getTime();
  return Number.isFinite(ts) && ts > Date.now();
};

const formatPromotedUntil = (until) => {
  if (!isPromotedActive(until)) return "";
  return new Date(until).toLocaleString("lt-LT", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const formatShortDate = (value) => {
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

const isOrderCompleted = (busena) =>
  busena === "Gauta (Išmokėta)" || busena === "Gauta (Automatiškai išmokėta)";

const Profilis = ({ setUser: setAppUser }) => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [user, setUser] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [telefonas, setTelefonas] = useState("");
  const [siuntejoMiestas, setSiuntejoMiestas] = useState("");
  const [siuntejoAdresas, setSiuntejoAdresas] = useState("");
  const [siuntejoPastoKodas, setSiuntejoPastoKodas] = useState("");
  const [zanrai, setZanrai] = useState([]);
  const [aprasymas, setAprasas] = useState("");
  const [profileImageFile, setProfileImageFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");

  const [manoDarbai, setManoDarbai] = useState([]);
  const [pirktiDarbai, setPirktiDarbai] = useState([]);
  const [redaguojamasDarbas, setRedaguojamasDarbas] = useState(null);
  const [aktyvusPokalbisDarbas, setAktyvusPokalbisDarbas] = useState(null);

  const [sekimoKodai, setSekimoKodai] = useState({});
  const [zinute, setZinute] = useState({ tekstas: "", tipas: "" });
  const [loading, setLoading] = useState(false);
  const [promotingTarget, setPromotingTarget] = useState("");
  const [stripeLoading, setStripeLoading] = useState(false);
  const [generatingLabelId, setGeneratingLabelId] = useState("");
  const [confirmingReceiptId, setConfirmingReceiptId] = useState("");

  const [disputeOpenId, setDisputeOpenId] = useState("");
  const [disputeReason, setDisputeReason] = useState("");
  const [submittingDispute, setSubmittingDispute] = useState(false);

  const syncStripeStatus = useCallback(
    async (userId, token, showNotice = false) => {
      if (!userId || !token) return;
      try {
        const res = await fetch(
          `${API_URL}/api/users/${userId}/stripe/status`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          },
        );
        const data = await res.json().catch(() => ({}));
        if (!res.ok) return;

        setUser((prev) => {
          if (!prev) return prev;
          const nextUser = {
            ...prev,
            ...(data.user || {}),
            stripeAccountId: data.stripeAccountId ?? prev.stripeAccountId ?? "",
            stripeOnboardingComplete: Boolean(data.stripeOnboardingComplete),
          };
          localStorage.setItem("user", JSON.stringify(nextUser));
          if (setAppUser) setAppUser(nextUser);
          return nextUser;
        });

        if (showNotice) {
          setZinute({
            tekstas: data.stripeOnboardingComplete
              ? "Stripe Connect išmokėjimų paskyra aktyvi!"
              : data.stripeAccountId
                ? `Stripe paskyra (${data.stripeAccountId}) sukurta. Užbaikite reikalaujamus duomenis Stripe puslapyje, jei dar nebaigta.`
                : "Stripe Connect paskyra dar neprijungta.",
            tipas: data.stripeOnboardingComplete ? "success" : "error",
          });
        }
      } catch (err) {
        console.error("Nepavyko patikrinti Stripe būsenos:", err);
      }
    },
    [setAppUser],
  );

  useEffect(() => {
    return () => {
      if (previewUrl && previewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  useEffect(() => {
    const storedUser = localStorage.getItem("user");
    const token = localStorage.getItem("token");

    if (!storedUser || !token) {
      navigate("/prisijungti");
      return;
    }

    let parsedUser = null;
    try {
      parsedUser = JSON.parse(storedUser);
    } catch {
      localStorage.removeItem("user");
      navigate("/prisijungti");
      return;
    }

    if (!parsedUser || typeof parsedUser !== "object") {
      navigate("/prisijungti");
      return;
    }

    setUser(parsedUser);
    setName(parsedUser.vardas || parsedUser.name || "");
    setEmail(parsedUser.email || "");
    setTelefonas(parsedUser.telefonas || "");
    setSiuntejoMiestas(parsedUser.siuntejoMiestas || "");
    setSiuntejoAdresas(parsedUser.siuntejoAdresas || "");
    setSiuntejoPastoKodas(parsedUser.siuntejoPastoKodas || "");
    setZanrai(Array.isArray(parsedUser.zanrai) ? parsedUser.zanrai : []);
    setAprasas(parsedUser.aprasymas || "");
    setPreviewUrl(parsedUser.profileImage || parsedUser.nuotrauka || "");

    const userId = parsedUser.id || parsedUser._id;
    const stripeParam = searchParams.get("stripe");

    if (stripeParam === "return" || stripeParam === "refresh") {
      syncStripeStatus(userId, token, true).finally(() => {
        const nextParams = new URLSearchParams(searchParams);
        nextParams.delete("stripe");
        setSearchParams(nextParams, { replace: true });
      });
    } else if (userId && parsedUser.stripeAccountId) {
      syncStripeStatus(userId, token, false);
    }

    const controller = new AbortController();

    const checkAdminAccess = async () => {
      try {
        const res = await fetch(`${API_URL}/api/admin/me`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        if (!controller.signal.aborted && res.ok) {
          const data = await res.json().catch(() => ({}));
          setIsAdmin(Boolean(data.success));
        }
      } catch (err) {
        if (err.name !== "AbortError") {
          setIsAdmin(false);
        }
      }
    };

    const fetchProducts = async () => {
      try {
        const res = await fetch(`${API_URL}/api/products`, {
          signal: controller.signal,
        });
        if (!res.ok) return;

        const rawProducts = await res.json();
        if (controller.signal.aborted) return;

        const allProducts = extractProducts(rawProducts);
        const userName = (parsedUser.vardas || parsedUser.name || "")
          .trim()
          .toLowerCase();
        const userEmail = (parsedUser.email || "").trim().toLowerCase();

        const mine = allProducts.filter((p) => {
          if (
            p?.autoriusId &&
            userId &&
            String(p.autoriusId) === String(userId)
          ) {
            return true;
          }
          return (
            userName && (p?.autorius || "").trim().toLowerCase() === userName
          );
        });
        setManoDarbai(mine);

        const bought = allProducts.filter(
          (p) =>
            p?.isParduotas &&
            p?.uzsakymas &&
            userEmail &&
            (p.uzsakymas.elPastas || "").trim().toLowerCase() === userEmail,
        );
        setPirktiDarbai(bought);
      } catch (err) {
        if (err.name !== "AbortError") {
          console.error("Klaida gaunant kūrinius:", err);
        }
      }
    };

    checkAdminAccess();
    fetchProducts();

    return () => controller.abort();
  }, [navigate, searchParams, setSearchParams, syncStripeStatus]);

  const handleOrderProductUpdated = useCallback((atnaujintas) => {
    if (!atnaujintas) return;
    const updatedId = atnaujintas.id || atnaujintas._id;
    setAktyvusPokalbisDarbas(atnaujintas);
    setManoDarbai((prev) =>
      prev.map((item) =>
        String(item.id || item._id) === String(updatedId) ? atnaujintas : item,
      ),
    );
    setPirktiDarbai((prev) =>
      prev.map((item) =>
        String(item.id || item._id) === String(updatedId) ? atnaujintas : item,
      ),
    );
  }, []);

  const handleStripeConnect = async () => {
    const token = localStorage.getItem("token");
    const userId = user?.id || user?._id;
    if (!token || !userId) {
      navigate("/prisijungti");
      return;
    }

    setStripeLoading(true);
    setZinute({ tekstas: "", tipas: "" });

    try {
      const res = await fetch(`${API_URL}/api/users/${userId}/stripe/onboard`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) {
        setZinute({
          tekstas:
            data.message ||
            "Nepavyko sukurti Stripe Connect prijungimo nuorodos.",
          tipas: "error",
        });
        return;
      }

      if (data.user) {
        const updatedUser = { ...user, ...data.user };
        localStorage.setItem("user", JSON.stringify(updatedUser));
        setUser(updatedUser);
        if (setAppUser) setAppUser(updatedUser);
      }

      window.location.href = data.url;
    } catch {
      setZinute({
        tekstas: "Serverio klaida jungiantis prie Stripe Connect.",
        tipas: "error",
      });
    } finally {
      setStripeLoading(false);
    }
  };

  const handleGenreToggle = (genre) => {
    setZanrai((prev) =>
      prev.includes(genre) ? prev.filter((g) => g !== genre) : [...prev, genre],
    );
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setZinute({
        tekstas: "Pasirinkite nuotraukos failą (JPG, PNG, WEBP ir pan.).",
        tipas: "error",
      });
      e.target.value = "";
      return;
    }

    if (file.size > MAX_AVATAR_SIZE_BYTES) {
      setZinute({
        tekstas: "Profilio nuotrauka negali būti didesnė nei 5 MB.",
        tipas: "error",
      });
      e.target.value = "";
      return;
    }

    setZinute({ tekstas: "", tipas: "" });
    if (previewUrl && previewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(previewUrl);
    }

    setProfileImageFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setLoading(true);
    setZinute({ tekstas: "", tipas: "" });

    try {
      const token = localStorage.getItem("token");
      const userId = user?.id || user?._id;

      if (!token || !userId) {
        navigate("/prisijungti");
        return;
      }

      const formData = new FormData();
      formData.append("name", name.trim());
      formData.append("email", email.trim());
      formData.append("telefonas", telefonas.trim());
      formData.append("siuntejoMiestas", siuntejoMiestas.trim());
      formData.append("siuntejoAdresas", siuntejoAdresas.trim());
      formData.append("siuntejoPastoKodas", siuntejoPastoKodas.trim());
      formData.append("aprasymas", aprasymas.trim());
      formData.append("zanrai", JSON.stringify(zanrai));

      if (profileImageFile) {
        formData.append("profileImage", profileImageFile);
      }

      const response = await fetch(`${API_URL}/api/users/${userId}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
        },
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

      if (response.ok && (data.success || data.user)) {
        const serverUser = data.user || {};
        const updatedUser = {
          ...user,
          ...serverUser,
          vardas: serverUser.vardas || serverUser.name || name.trim(),
        };
        localStorage.setItem("user", JSON.stringify(updatedUser));
        setUser(updatedUser);
        if (setAppUser) setAppUser(updatedUser);
        setName(updatedUser.vardas || "");
        setEmail(updatedUser.email || "");
        setSiuntejoMiestas(updatedUser.siuntejoMiestas || "");
        setSiuntejoAdresas(updatedUser.siuntejoAdresas || "");
        setSiuntejoPastoKodas(updatedUser.siuntejoPastoKodas || "");
        setProfileImageFile(null);
        setPreviewUrl(updatedUser.profileImage || updatedUser.nuotrauka || "");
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
        tekstas: error.message || "Serverio klaida atnaujinant profilį.",
        tipas: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  const handlePromoteProfile = async (days, price) => {
    const confirmed = window.confirm(
      `Patvirtinti simuliuotą mokėjimą (${price} €) ir iškelti profilį ${days} d.?`,
    );
    if (!confirmed) return;

    const token = localStorage.getItem("token");
    const userId = user?.id || user?._id;
    if (!token || !userId) {
      navigate("/prisijungti");
      return;
    }

    const key = `profile-${days}`;
    setPromotingTarget(key);
    setZinute({ tekstas: "", tipas: "" });

    try {
      const res = await fetch(`${API_URL}/api/users/${userId}/iskelti`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ dienos: days }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setZinute({
          tekstas: data.message || "Nepavyko iškelti profilio.",
          tipas: "error",
        });
        return;
      }

      const nextUntil = data.iskeltasIki || data.user?.iskeltasIki;
      const updatedUser = {
        ...user,
        ...(data.user || {}),
        iskeltasIki: nextUntil,
      };
      localStorage.setItem("user", JSON.stringify(updatedUser));
      setUser(updatedUser);
      if (setAppUser) setAppUser(updatedUser);
      setZinute({
        tekstas:
          data.message ||
          `Profilis sėkmingai iškeltas ${days} d. (${price} €).`,
        tipas: "success",
      });
    } catch {
      setZinute({
        tekstas: "Serverio klaida iškeliant profilį.",
        tipas: "error",
      });
    } finally {
      setPromotingTarget("");
    }
  };

  const handlePromoteProduct = async (productId, days, price) => {
    const confirmed = window.confirm(
      `Patvirtinti simuliuotą mokėjimą (${price} €) ir iškelti šį kūrinį ${days} d.?`,
    );
    if (!confirmed) return;

    const token = localStorage.getItem("token");
    if (!token) {
      navigate("/prisijungti");
      return;
    }

    const key = `product-${productId}-${days}`;
    setPromotingTarget(key);
    setZinute({ tekstas: "", tipas: "" });

    try {
      const res = await fetch(`${API_URL}/api/products/${productId}/iskelti`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ dienos: days }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setZinute({
          tekstas: data.message || "Nepavyko iškelti kūrinio.",
          tipas: "error",
        });
        return;
      }

      if (data.product) {
        setManoDarbai((prev) =>
          prev.map((item) =>
            String(item.id || item._id) === String(productId)
              ? data.product
              : item,
          ),
        );
      }

      setZinute({
        tekstas:
          data.message || `Kūrinys sėkmingai iškeltas ${days} d. (${price} €).`,
        tipas: "success",
      });
    } catch {
      setZinute({
        tekstas: "Serverio klaida iškeliant kūrinį.",
        tipas: "error",
      });
    } finally {
      setPromotingTarget("");
    }
  };

  const handleDeleteProduct = async (productId) => {
    if (!window.confirm("Ar tikrai norite ištrinti šį kūrinį?")) return;

    try {
      const token = localStorage.getItem("token");
      if (!token) {
        navigate("/prisijungti");
        return;
      }

      const res = await fetch(`${API_URL}/api/products/${productId}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (res.ok) {
        setManoDarbai((prev) =>
          prev.filter(
            (item) => String(item.id || item._id) !== String(productId),
          ),
        );
        setZinute({ tekstas: "Kūrinys pašalintas.", tipas: "success" });
      } else {
        setZinute({
          tekstas: "Nepavyko pašalinti kūrinio.",
          tipas: "error",
        });
      }
    } catch {
      setZinute({
        tekstas: "Serverio klaida šalinant kūrinį.",
        tipas: "error",
      });
    }
  };

  const handleGenerateLabel = async (productId) => {
    const token = localStorage.getItem("token");
    if (!token) {
      navigate("/prisijungti");
      return;
    }

    setGeneratingLabelId(String(productId));
    setZinute({ tekstas: "", tipas: "" });

    try {
      const res = await fetch(`${API_URL}/api/shipping/label/${productId}`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setZinute({
          tekstas: data.message || "Nepavyko sugeneruoti siuntos lipduko.",
          tipas: "error",
        });
        return;
      }

      if (data.product) {
        setManoDarbai((prev) =>
          prev.map((item) =>
            String(item.id || item._id) === String(productId)
              ? data.product
              : item,
          ),
        );
      }

      setZinute({
        tekstas: data.message || "Siuntos lipdukas sėkmingai sugeneruotas!",
        tipas: "success",
      });
    } catch {
      setZinute({
        tekstas: "Serverio klaida generuojant siuntos lipduką.",
        tipas: "error",
      });
    } finally {
      setGeneratingLabelId("");
    }
  };

  const handleOpenLabelPreview = async (productId, labelUrl) => {
    if (labelUrl && labelUrl.startsWith("http")) {
      window.open(labelUrl, "_blank", "noopener,noreferrer");
      return;
    }

    const token = localStorage.getItem("token");
    if (!token) return;

    try {
      const res = await fetch(
        `${API_URL}/api/shipping/label/${productId}/preview`,
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      if (!res.ok) return;
      const html = await res.text();
      const blob = new Blob([html], { type: "text/html;charset=utf-8" });
      const blobUrl = URL.createObjectURL(blob);
      window.open(blobUrl, "_blank", "noopener,noreferrer");
    } catch (err) {
      console.error("Nepavyko atidaryti lipduko:", err);
    }
  };

  const handleMarkAsShipped = async (productId) => {
    const sekimoKodas = (sekimoKodai[productId] || "").trim();
    try {
      const token = localStorage.getItem("token");
      if (!token) {
        navigate("/prisijungti");
        return;
      }

      const res = await fetch(`${API_URL}/api/products/${productId}/issiusta`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ sekimoKodas }),
      });

      const text = await res.text();
      let data = {};
      try {
        data = text ? JSON.parse(text) : {};
      } catch {
        data = {};
      }

      if (res.ok && (data.success || data.product)) {
        const updatedProduct = data.product;
        setManoDarbai((prev) =>
          prev.map((item) =>
            String(item.id || item._id) === String(productId)
              ? updatedProduct || item
              : item,
          ),
        );
        setZinute({
          tekstas: "Siuntos būsena atnaujinta į „Išsiųsta“!",
          tipas: "success",
        });
      } else {
        setZinute({
          tekstas: data.message || "Nepavyko atnaujinti siuntos būsenos.",
          tipas: "error",
        });
      }
    } catch {
      setZinute({
        tekstas: "Nepavyko atnaujinti siuntos būsenos.",
        tipas: "error",
      });
    }
  };

  const handleConfirmReceipt = async (productId) => {
    const token = localStorage.getItem("token");
    if (!token) {
      navigate("/prisijungti");
      return;
    }

    setConfirmingReceiptId(String(productId));
    setZinute({ tekstas: "", tipas: "" });

    try {
      const res = await fetch(
        `${API_URL}/api/products/${productId}/patvirtinti-gavima`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setZinute({
          tekstas: data.message || "Nepavyko patvirtinti gavimo.",
          tipas: "error",
        });
        return;
      }

      if (data.product) {
        setPirktiDarbai((prev) =>
          prev.map((item) =>
            String(item.id || item._id) === String(productId)
              ? data.product
              : item,
          ),
        );
      }

      setZinute({
        tekstas:
          data.message ||
          "Gavimas patvirtintas! Lėšos pervestos menininkui per Stripe.",
        tipas: "success",
      });
    } catch {
      setZinute({
        tekstas: "Serverio klaida patvirtinant gavimą.",
        tipas: "error",
      });
    } finally {
      setConfirmingReceiptId("");
    }
  };

  const handleOpenDispute = async (productId) => {
    const reason = disputeReason.trim();
    if (!reason) {
      setZinute({
        tekstas: "Įrašykite problemos ar ginčo priežastį.",
        tipas: "error",
      });
      return;
    }

    const token = localStorage.getItem("token");
    if (!token) {
      navigate("/prisijungti");
      return;
    }

    setSubmittingDispute(true);
    setZinute({ tekstas: "", tipas: "" });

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
      if (!res.ok) {
        setZinute({
          tekstas: data.message || "Nepavyko užregistruoti ginčo.",
          tipas: "error",
        });
        return;
      }

      if (data.product) {
        setPirktiDarbai((prev) =>
          prev.map((item) =>
            String(item.id || item._id) === String(productId)
              ? data.product
              : item,
          ),
        );
      }

      setDisputeOpenId("");
      setDisputeReason("");
      setZinute({
        tekstas:
          data.message ||
          "Ginčas užregistruotas. Lėšų išmokėjimas laikinai sustabdytas.",
        tipas: "success",
      });
    } catch {
      setZinute({
        tekstas: "Serverio klaida registruojant ginčą.",
        tipas: "error",
      });
    } finally {
      setSubmittingDispute(false);
    }
  };

  if (!user) return null;

  const isNativeApp = isNativeMobileApp();
  const parduotiDarbai = manoDarbai.filter((d) => d.isParduotas);
  const avatarSrc = getImageUrl(previewUrl);
  const profilePromoted = isPromotedActive(user?.iskeltasIki);
  const profilePromotedLabel = formatPromotedUntil(user?.iskeltasIki);
  const hasStripeAccount = Boolean(user?.stripeAccountId);
  const stripeReady = Boolean(user?.stripeOnboardingComplete);

  return (
    <div className="profilis-page">
      <div className="profilis-header">
        <div className="profilis-avatar-wrapper">
          {avatarSrc ? (
            <img
              src={avatarSrc}
              alt={name || "Profilis"}
              className="profilis-avatar-img"
              onError={(e) => {
                e.currentTarget.style.display = "none";
              }}
            />
          ) : (
            <div className="profilis-avatar-placeholder">
              {(name || "M").charAt(0).toUpperCase()}
            </div>
          )}
        </div>
        <div className="profilis-intro">
          <div className="profilis-title-line">
            <h1>{name || "Menininko profilis"}</h1>
            {profilePromoted && (
              <span className="promo-active-pill">
                ★ Iškelta iki {profilePromotedLabel}
              </span>
            )}
          </div>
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
          {isAdmin && (
            <div style={{ marginTop: "12px" }}>
              <Link to="/admin" className="btn-add-work">
                Administratoriaus skydelis
              </Link>
            </div>
          )}
        </div>
      </div>

      {zinute.tekstas && (
        <div className={`profilis-alert ${zinute.tipas}`}>{zinute.tekstas}</div>
      )}

      <div className="profilis-grid">
        <div className="profilis-left-column">
          <section className="profilis-card">
            <h2>Profilio informacija</h2>
            <form onSubmit={handleSaveProfile} className="profilis-form">
              <div className="form-group">
                <label htmlFor="prof-name">
                  Vardas / Menininko slapyvardis
                </label>
                <input
                  id="prof-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="prof-email">El. paštas</label>
                <input
                  id="prof-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="prof-phone">Telefono numeris</label>
                <input
                  id="prof-phone"
                  type="text"
                  placeholder="+370 600 00000"
                  value={telefonas}
                  onChange={(e) => setTelefonas(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label htmlFor="prof-city">Siuntėjo miestas (kurjeriams)</label>
                <input
                  id="prof-city"
                  type="text"
                  placeholder="Kaunas"
                  value={siuntejoMiestas}
                  onChange={(e) => setSiuntejoMiestas(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label htmlFor="prof-address">
                  Siuntėjo gatvė, namo / buto nr.
                </label>
                <input
                  id="prof-address"
                  type="text"
                  placeholder="Laisvės al. 15-4"
                  value={siuntejoAdresas}
                  onChange={(e) => setSiuntejoAdresas(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label htmlFor="prof-postal">Siuntėjo pašto kodas</label>
                <input
                  id="prof-postal"
                  type="text"
                  placeholder="44238"
                  value={siuntejoPastoKodas}
                  onChange={(e) => setSiuntejoPastoKodas(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label htmlFor="prof-avatar">Profilio nuotrauka</label>
                <input
                  id="prof-avatar"
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                />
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
                <label htmlFor="prof-bio">
                  Apie mane / Kūrybinė biografija
                </label>
                <textarea
                  id="prof-bio"
                  rows="4"
                  placeholder="Trumpai papasakokite apie savo kūrybą, naudojamas technikas..."
                  value={aprasymas}
                  onChange={(e) => setAprasas(e.target.value)}
                />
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

          <section className="profilis-card promo-box-card">
            <h2>Išmokėjimai (Stripe Connect)</h2>
            <p className="promo-box-desc">
              Prijunkite Stripe paskyrą, kad galėtumėte gauti išmokas už
              parduotus kūrinius, kai pirkėjas patvirtins jų gavimą.
            </p>
            <p className="promo-status-note">
              Būsena:{" "}
              <strong>
                {stripeReady
                  ? "Aktyvuota"
                  : hasStripeAccount
                    ? "Paskyra sukurta (laukiama patvirtinimo)"
                    : "Neprijungta"}
              </strong>
              {hasStripeAccount && ` (${user.stripeAccountId})`}
            </p>
            <div className="promo-plans-row">
              <button
                type="button"
                className="btn-promo-plan"
                disabled={stripeLoading}
                onClick={handleStripeConnect}
              >
                {stripeLoading
                  ? "Nukreipiama į Stripe..."
                  : hasStripeAccount && !stripeReady
                    ? "Tęsti Stripe paskyros patvirtinimą"
                    : hasStripeAccount
                      ? "Atidaryti Stripe paskyros nustatymus"
                      : "Prijungti Stripe išmokėjimus"}
              </button>
            </div>
          </section>

          {!isNativeApp && (
            <section className="profilis-card promo-box-card">
              <h2>Iškelti profilį</h2>
              <p className="promo-box-desc">
                Jūsų profilis bus rodomas aukščiau kūrėjų sąraše pagrindiniame
                puslapyje.
              </p>
              {profilePromoted && (
                <p className="promo-status-note">
                  Aktyvuota iki: <strong>{profilePromotedLabel}</strong>
                </p>
              )}
              <div className="promo-plans-row">
                {PROFILE_PLANS.map((plan) => {
                  const targetKey = `profile-${plan.days}`;
                  const isBusy = promotingTarget === targetKey;
                  return (
                    <button
                      key={plan.days}
                      type="button"
                      className="btn-promo-plan"
                      disabled={Boolean(promotingTarget)}
                      onClick={() =>
                        handlePromoteProfile(plan.days, plan.price)
                      }
                    >
                      {isBusy ? "Aktyvuojama..." : `Iškelti ${plan.label}`}
                    </button>
                  );
                })}
              </div>
            </section>
          )}
        </div>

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
              {manoDarbai.map((darbas, index) => {
                const workId = darbas.id || darbas._id;
                const workImg =
                  getImageUrl(darbas.nuotraukos?.[0]) || FALLBACK_ARTWORK_IMG;
                const workPromoted =
                  !darbas.isParduotas && isPromotedActive(darbas.iskeltasIki);
                const workPromotedUntil = formatPromotedUntil(
                  darbas.iskeltasIki,
                );
                const orderCompleted = isOrderCompleted(
                  darbas.uzsakymas?.busena,
                );
                const messagesCount = Array.isArray(darbas.uzsakymas?.zinutes)
                  ? darbas.uzsakymas.zinutes.length
                  : 0;

                return (
                  <div
                    key={workId || `my-work-${index}`}
                    className="my-work-item"
                  >
                    <img
                      src={workImg}
                      alt={darbas.pavadinimas || "Meno kūrinys"}
                      className="my-work-thumb"
                      onError={(e) => {
                        if (e.currentTarget.src !== FALLBACK_ARTWORK_IMG) {
                          e.currentTarget.src = FALLBACK_ARTWORK_IMG;
                        }
                      }}
                    />
                    <div className="my-work-info">
                      <div className="my-work-title-row">
                        <h3>{darbas.pavadinimas}</h3>
                        <div className="my-work-badges">
                          {workPromoted && (
                            <span className="status-badge promoted">
                              ★ Iškelta iki {workPromotedUntil}
                            </span>
                          )}
                          <span
                            className={`status-badge ${
                              darbas.isParduotas ? "sold" : "available"
                            }`}
                          >
                            {darbas.isParduotas ? "Parduotas" : "Parduodamas"}
                          </span>
                        </div>
                      </div>
                      <p className="my-work-meta">
                        {darbas.kategorija} • <strong>{darbas.kaina} €</strong>
                      </p>

                      {!isNativeApp && !darbas.isParduotas && workId && (
                        <div className="work-promo-bar">
                          {PRODUCT_PLANS.map((plan) => {
                            const targetKey = `product-${workId}-${plan.days}`;
                            const isBusy = promotingTarget === targetKey;
                            return (
                              <button
                                key={plan.days}
                                type="button"
                                className="btn-promo-mini"
                                disabled={Boolean(promotingTarget)}
                                onClick={() =>
                                  handlePromoteProduct(
                                    workId,
                                    plan.days,
                                    plan.price,
                                  )
                                }
                              >
                                {isBusy
                                  ? "Keliama..."
                                  : `Iškelti ${plan.label}`}
                              </button>
                            );
                          })}
                        </div>
                      )}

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

                          {darbas.uzsakymas.issiuntimoData && (
                            <p>
                              <strong>Išsiųsta:</strong>{" "}
                              {formatShortDate(darbas.uzsakymas.issiuntimoData)}
                            </p>
                          )}

                          {darbas.uzsakymas.gavimoData && (
                            <p>
                              <strong>Gauta:</strong>{" "}
                              {formatShortDate(darbas.uzsakymas.gavimoData)}
                            </p>
                          )}

                          {darbas.uzsakymas.gincasAktyvus && (
                            <p
                              style={{
                                color: "#b91c1c",
                                backgroundColor: "#fef2f2",
                                border: "1px solid #fecaca",
                                padding: "8px 10px",
                                borderRadius: "6px",
                                marginTop: "6px",
                              }}
                            >
                              <strong>Aktyvus ginčas:</strong>{" "}
                              {darbas.uzsakymas.gincoPriezastis} (išmokėjimas
                              sustabdytas)
                            </p>
                          )}

                          <div className="ship-form-row">
                            <button
                              type="button"
                              className="btn-edit-work"
                              onClick={() => setAktyvusPokalbisDarbas(darbas)}
                            >
                              Siuntos eiga ir susirašinėjimas ({messagesCount})
                            </button>
                          </div>

                          {!orderCompleted && (
                            <div className="ship-form-row">
                              <button
                                type="button"
                                className="btn-ship"
                                disabled={generatingLabelId === String(workId)}
                                onClick={() => handleGenerateLabel(workId)}
                              >
                                {generatingLabelId === String(workId)
                                  ? "Generuojamas lipdukas..."
                                  : darbas.uzsakymas.lipdukoUrl
                                    ? "Atnaujinti siuntos lipduką"
                                    : "Sugeneruoti siuntos lipduką (Swotzy)"}
                              </button>

                              {darbas.uzsakymas.lipdukoUrl && (
                                <button
                                  type="button"
                                  className="btn-edit-work"
                                  onClick={() =>
                                    handleOpenLabelPreview(
                                      workId,
                                      darbas.uzsakymas.lipdukoUrl,
                                    )
                                  }
                                >
                                  Atidaryti / spausdinti lipduką
                                </button>
                              )}
                            </div>
                          )}

                          {darbas.uzsakymas.busena !== "Išsiųsta" &&
                            !orderCompleted && (
                              <div className="ship-form-row">
                                <input
                                  type="text"
                                  placeholder="Arba įveskite sekimo kodą ranka"
                                  value={sekimoKodai[workId] || ""}
                                  onChange={(e) =>
                                    setSekimoKodai((prev) => ({
                                      ...prev,
                                      [workId]: e.target.value,
                                    }))
                                  }
                                />
                                <button
                                  type="button"
                                  className="btn-ship"
                                  onClick={() => handleMarkAsShipped(workId)}
                                >
                                  Pažymėti kaip išsiųstą
                                </button>
                              </div>
                            )}
                        </div>
                      )}

                      <div className="my-work-actions">
                        <Link
                          to={`/menininku-darbai/${workId}`}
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
                              onClick={() => handleDeleteProduct(workId)}
                            >
                              Ištrinti
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {pirktiDarbai.length > 0 && (
        <section className="profilis-card bought-section">
          <h2>Mano įsigyti kūriniai ({pirktiDarbai.length})</h2>
          <div className="my-works-list">
            {pirktiDarbai.map((darbas, index) => {
              const workId = darbas.id || darbas._id;
              const workImg =
                getImageUrl(darbas.nuotraukos?.[0]) || FALLBACK_ARTWORK_IMG;
              const isConfirmed = isOrderCompleted(darbas.uzsakymas?.busena);
              const isConfirming = confirmingReceiptId === String(workId);
              const messagesCount = Array.isArray(darbas.uzsakymas?.zinutes)
                ? darbas.uzsakymas.zinutes.length
                : 0;

              return (
                <div
                  key={workId || `bought-work-${index}`}
                  className="my-work-item"
                >
                  <img
                    src={workImg}
                    alt={darbas.pavadinimas || "Meno kūrinys"}
                    className="my-work-thumb"
                    onError={(e) => {
                      if (e.currentTarget.src !== FALLBACK_ARTWORK_IMG) {
                        e.currentTarget.src = FALLBACK_ARTWORK_IMG;
                      }
                    }}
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
                    {darbas.uzsakymas?.issiuntimoData && (
                      <p className="my-work-meta">
                        Išsiųsta:{" "}
                        <strong>
                          {formatShortDate(darbas.uzsakymas.issiuntimoData)}
                        </strong>
                      </p>
                    )}
                    {darbas.uzsakymas?.gavimoData && (
                      <p className="my-work-meta">
                        Gauta:{" "}
                        <strong>
                          {formatShortDate(darbas.uzsakymas.gavimoData)}
                        </strong>
                      </p>
                    )}

                    {darbas.uzsakymas?.gincasAktyvus && (
                      <p
                        style={{
                          color: "#b91c1c",
                          fontSize: "0.9rem",
                          marginTop: "6px",
                        }}
                      >
                        <strong>Ginčas aktyvus:</strong>{" "}
                        {darbas.uzsakymas.gincoPriezastis}
                      </p>
                    )}

                    <div className="my-work-actions">
                      <button
                        type="button"
                        className="btn-edit-work"
                        onClick={() => setAktyvusPokalbisDarbas(darbas)}
                      >
                        Siuntos eiga ir susirašinėjimas ({messagesCount})
                      </button>

                      {!isConfirmed && workId && (
                        <>
                          <button
                            type="button"
                            className="btn-ship"
                            disabled={isConfirming}
                            onClick={() => handleConfirmReceipt(workId)}
                          >
                            {isConfirming
                              ? "Tvirtinama..."
                              : "Patvirtinti gavimą"}
                          </button>

                          {!darbas.uzsakymas?.gincasAktyvus && (
                            <button
                              type="button"
                              className="btn-delete-work"
                              onClick={() => {
                                setDisputeOpenId(
                                  disputeOpenId === String(workId)
                                    ? ""
                                    : String(workId),
                                );
                                setDisputeReason("");
                              }}
                            >
                              Pranešti apie problemą (Ginčas)
                            </button>
                          )}
                        </>
                      )}
                    </div>

                    {disputeOpenId === String(workId) && (
                      <div
                        style={{
                          marginTop: "10px",
                          display: "flex",
                          flexDirection: "column",
                          gap: "8px",
                        }}
                      >
                        <textarea
                          rows="3"
                          placeholder="Aprašykite problemą (pvz., kūrinys pažeistas siuntimo metu, neatitinka aprašymo)..."
                          value={disputeReason}
                          onChange={(e) => setDisputeReason(e.target.value)}
                        />
                        <button
                          type="button"
                          className="btn-delete-work"
                          disabled={submittingDispute}
                          onClick={() => handleOpenDispute(workId)}
                        >
                          {submittingDispute
                            ? "Siunčiama..."
                            : "Sustabdyti išmokėjimą ir pateikti ginčą"}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <EditProductModal
        product={redaguojamasDarbas}
        onClose={() => setRedaguojamasDarbas(null)}
        onSaved={(atnaujintasDarbas) => {
          const updatedId = atnaujintasDarbas?.id || atnaujintasDarbas?._id;
          setManoDarbai((prev) =>
            prev.map((item) =>
              String(item.id || item._id) === String(updatedId)
                ? atnaujintasDarbas
                : item,
            ),
          );
          setZinute({
            tekstas: "Kūrinys sėkmingai atnaujintas!",
            tipas: "success",
          });
        }}
      />

      {aktyvusPokalbisDarbas && (
        <UzsakymoPokalbisModal
          product={aktyvusPokalbisDarbas}
          currentUser={user}
          onClose={() => setAktyvusPokalbisDarbas(null)}
          onProductUpdated={handleOrderProductUpdated}
        />
      )}
    </div>
  );
};

export default Profilis;
