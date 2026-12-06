const RAW_API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";
const API_URL = RAW_API_URL.replace(/\/+$/, "");

export const getImageUrl = (url, fallback = "") => {
  if (!url || typeof url !== "string") return fallback;
  const trimmed = url.trim();
  if (!trimmed) return fallback;

  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("blob:") ||
    trimmed.startsWith("data:")
  ) {
    return trimmed;
  }

  return `${API_URL}${trimmed.startsWith("/") ? "" : "/"}${trimmed}`;
};
