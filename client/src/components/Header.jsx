import React, { useState, useRef, useEffect } from "react";
import { NavLink, Link, useNavigate, useLocation } from "react-router-dom";
import { MENO_ZANRAI } from "../constants/genres";
import "./Header.css";

const Header = ({ user, setUser }) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const dropdownRef = useRef(null);
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setUser(null);
    setMenuOpen(false);
    navigate("/");
  };

  useEffect(() => {
    setMenuOpen(false);
    setDropdownOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSearch = (e) => {
    e.preventDefault();
    if (searchTerm.trim()) {
      navigate(
        `/menininku-darbai?paieska=${encodeURIComponent(searchTerm.trim())}`,
      );
      setSearchTerm("");
      setMenuOpen(false);
    }
  };

  const displayName = user?.vardas || user?.name || "Profilis";

  const renderAuthControls = () =>
    user ? (
      <div className="user-logged-in-nav">
        <Link
          to="/ikelti-preke"
          className="btn-upload-work"
          onClick={() => setMenuOpen(false)}
        >
          + Įkelti darbą
        </Link>
        <Link
          to="/profilis"
          className="btn-profile-link"
          onClick={() => setMenuOpen(false)}
        >
          <span className="user-avatar-mini">👤</span> {displayName}
        </Link>
        <button type="button" onClick={handleLogout} className="btn-logout">
          Atsijungti
        </button>
      </div>
    ) : (
      <>
        <Link
          to="/login"
          className="btn-login"
          onClick={() => setMenuOpen(false)}
        >
          Prisijungti
        </Link>
        <Link
          to="/register"
          className="btn-register"
          onClick={() => setMenuOpen(false)}
        >
          Registruotis
        </Link>
      </>
    );

  return (
    <header className="site-header">
      <div className="header-inner">
        <div className="header-left">
          <Link to="/" className="site-logo" onClick={() => setMenuOpen(false)}>
            <img src="/logo.png" alt="Logo" />
          </Link>

          <button
            type="button"
            className={`burger-btn ${menuOpen ? "open" : ""}`}
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label="Meniu"
            aria-expanded={menuOpen}
          >
            <span />
            <span />
            <span />
          </button>

          <nav className={`header-nav ${menuOpen ? "mobile-open" : ""}`}>
            <form className="mobile-nav-search" onSubmit={handleSearch}>
              <input
                type="text"
                placeholder="Ieškoti kūrinių ar autorių..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="header-search-input"
              />
              <button type="submit" className="header-search-btn">
                🔍
              </button>
            </form>

            <NavLink to="/" end onClick={() => setMenuOpen(false)}>
              Pagrindinis
            </NavLink>
            <NavLink to="/menininkai" onClick={() => setMenuOpen(false)}>
              Menininkai
            </NavLink>

            <div className="nav-dropdown" ref={dropdownRef}>
              <div className="nav-dropdown-trigger">
                <NavLink
                  to="/menininku-darbai"
                  onClick={() => {
                    setMenuOpen(false);
                    setDropdownOpen(false);
                  }}
                >
                  Menininkų darbai
                </NavLink>
                <button
                  type="button"
                  className={`dropdown-arrow ${dropdownOpen ? "rotated" : ""}`}
                  onClick={(e) => {
                    e.preventDefault();
                    setDropdownOpen(!dropdownOpen);
                  }}
                  aria-label="Žanrai"
                >
                  ▼
                </button>
              </div>

              {dropdownOpen && (
                <div className="dropdown-menu">
                  <Link
                    to="/menininku-darbai"
                    className="dropdown-item dropdown-item--all"
                    onClick={() => {
                      setDropdownOpen(false);
                      setMenuOpen(false);
                    }}
                  >
                    Visi darbai
                  </Link>
                  {MENO_ZANRAI.map((zanras) => (
                    <Link
                      key={zanras}
                      to={`/menininku-darbai?zanras=${encodeURIComponent(zanras)}`}
                      className="dropdown-item"
                      onClick={() => {
                        setDropdownOpen(false);
                        setMenuOpen(false);
                      }}
                    >
                      {zanras}
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <div className="mobile-nav-actions">{renderAuthControls()}</div>
          </nav>
        </div>

        <form className="header-search-form" onSubmit={handleSearch}>
          <input
            type="text"
            placeholder="Ieškoti kūrinių ar autorių..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="header-search-input"
          />
          <button type="submit" className="header-search-btn">
            🔍
          </button>
        </form>

        <div className="header-actions">{renderAuthControls()}</div>
      </div>
    </header>
  );
};

export default Header;
