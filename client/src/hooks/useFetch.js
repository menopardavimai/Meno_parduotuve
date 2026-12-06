import { useState, useEffect, useCallback } from "react";

export const useFetch = (url) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(Boolean(url));
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  const refetch = useCallback(() => {
    setReloadKey((prev) => prev + 1);
  }, []);

  useEffect(() => {
    if (!url) {
      setData(null);
      setError(null);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError(null);

    const fetchData = async () => {
      try {
        const response = await fetch(url, { signal: controller.signal });
        const text = await response.text();

        let result = null;
        if (text) {
          try {
            result = JSON.parse(text);
          } catch {
            throw new Error(
              `Serveris grąžino ne JSON (${response.status}): ${text.slice(0, 120)}`,
            );
          }
        }

        if (!response.ok) {
          throw new Error(
            result?.message || `Serverio klaida: ${response.status}`,
          );
        }

        if (!controller.signal.aborted) {
          setData(result);
        }
      } catch (err) {
        if (err.name !== "AbortError" && !controller.signal.aborted) {
          setError(err.message || "Nepavyko gauti duomenų.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    fetchData();

    return () => controller.abort();
  }, [url, reloadKey]);

  return { data, loading, error, refetch };
};
