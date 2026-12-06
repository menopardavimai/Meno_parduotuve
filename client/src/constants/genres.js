export const MENO_ZANRAI = Object.freeze([
  "Tapyba",
  "Skulptūra",
  "Fotografija",
  "Grafika",
  "Skaitmeninis menas",
  "Keramika",
  "Iliustracija",
  "Kita",
]);

export const normalizuotiZanra = (zanras) =>
  typeof zanras === "string" ? zanras.trim().toLowerCase() : "";

export const arGaliojantisZanras = (zanras) => {
  const normalized = normalizuotiZanra(zanras);
  if (!normalized) return false;
  return MENO_ZANRAI.some((item) => normalizuotiZanra(item) === normalized);
};
