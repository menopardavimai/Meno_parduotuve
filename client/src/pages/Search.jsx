import React, { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import ProductList from "../components/ProduktuSarasas";
import "./Search.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

const extractList = (raw, keys) => {
  if (Array.isArray(raw)) return raw;
  if (raw && typeof raw === "object") {
    for (const key of keys) {
      if (Array.isArray(raw[key])) return raw[key];
    }
  }
  return [];
};

const SearchResults = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const queryParams = new URLSearchParams(location.search);
  const type = queryParams.get("type") || "products";
  const query = queryParams.get("query") || "";
  const genre = queryParams.get("genre") || "";

  const [filteredProducts, setFilteredProducts] = useState([]);
  const [filteredArtists, setFilteredArtists] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    const lowerQuery = query.trim().toLowerCase();

    const loadResults = async () => {
      try {
        if (type === "products") {
          const res = await fetch(`${API_URL}/api/products`, {
            signal: controller.signal,
          });
          if (!res.ok) {
            throw new Error(`Nepavyko gauti kūrinių (${res.status})`);
          }
          const rawData = await res.json();
          if (controller.signal.aborted) return;

          const productsList = extractList(rawData, [
            "products",
            "darbai",
            "data",
          ]);
          const filtered = productsList.filter((p) => {
            const matchesText =
              !lowerQuery ||
              p?.pavadinimas?.toLowerCase().includes(lowerQuery) ||
              p?.kategorija?.toLowerCase().includes(lowerQuery) ||
              p?.autorius?.toLowerCase().includes(lowerQuery);
            const matchesGenre = genre ? p?.kategorija === genre : true;

            return matchesText && matchesGenre;
          });

          setFilteredProducts(filtered);
        } else {
          const res = await fetch(`${API_URL}/api/users`, {
            signal: controller.signal,
          });
          if (!res.ok) {
            throw new Error(`Nepavyko gauti menininkų (${res.status})`);
          }
          const rawData = await res.json();
          if (controller.signal.aborted) return;

          const usersList = extractList(rawData, [
            "users",
            "menininkai",
            "data",
          ]);
          const filtered = usersList.filter((u) => {
            const artistName = u?.name || u?.vardas || "";
            const genresList = Array.isArray(u?.zanrai) ? u.zanrai : [];

            const matchesText =
              !lowerQuery ||
              artistName.toLowerCase().includes(lowerQuery) ||
              genresList.some(
                (z) =>
                  typeof z === "string" && z.toLowerCase().includes(lowerQuery),
              );

            const matchesGenre = genre ? genresList.includes(genre) : true;

            return matchesText && matchesGenre;
          });

          setFilteredArtists(filtered);
        }
      } catch (err) {
        if (err.name !== "AbortError" && !controller.signal.aborted) {
          console.error(err);
          if (type === "products") {
            setFilteredProducts([]);
          } else {
            setFilteredArtists([]);
          }
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    loadResults();

    return () => controller.abort();
  }, [type, query, genre]);

  return (
    <div className="search-page">
      <h1 className="search-page-title">
        Paieškos rezultatai frazei:{" "}
        <span className="search-keyword">„{query}“</span>
      </h1>
      <p className="search-page-meta">
        Paieškos sritis:{" "}
        <strong>{type === "products" ? "Kūriniai" : "Menininkai"}</strong>
        {genre ? ` · Žanras: ${genre}` : ""}
      </p>

      {loading ? (
        <p className="search-status">Kraunami rezultatai...</p>
      ) : type === "products" ? (
        <div className="search-results-wrap">
          {filteredProducts.length > 0 ? (
            <ProductList produktai={filteredProducts} loading={false} />
          ) : (
            <p className="search-no-results">
              Nepavyko rasti kūrinių pagal šią užklausą.
            </p>
          )}
        </div>
      ) : (
        <div className="search-artists-grid">
          {filteredArtists.length > 0 ? (
            filteredArtists.map((artist, index) => {
              const artistId = artist?._id || artist?.id;
              const artistName = artist?.name || artist?.vardas || "Menininkas";
              const fallbackAvatar = `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(
                artistName,
              )}`;
              const avatarSrc =
                artist?.profileImage || artist?.nuotrauka || fallbackAvatar;

              return (
                <div
                  className="search-artist-card"
                  key={artistId || `search-artist-${index}`}
                  onClick={() =>
                    artistId && navigate(`/menininkai/${artistId}`)
                  }
                >
                  <div className="search-artist-img-frame">
                    <img
                      src={avatarSrc}
                      alt={artistName}
                      className="search-artist-avatar"
                      onError={(e) => {
                        if (e.currentTarget.src !== fallbackAvatar) {
                          e.currentTarget.src = fallbackAvatar;
                        }
                      }}
                    />
                  </div>
                  <h3>{artistName}</h3>
                  <p className="search-artist-genre">
                    {Array.isArray(artist?.zanrai) && artist.zanrai.length > 0
                      ? artist.zanrai.join(", ")
                      : "Nenurodytas žanras"}
                  </p>
                </div>
              );
            })
          ) : (
            <p className="search-no-results">
              Nepavyko rasti menininkų pagal šią užklausą.
            </p>
          )}
        </div>
      )}
    </div>
  );
};

export default SearchResults;
