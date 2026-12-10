import React from "react";
import { Link } from "react-router-dom";
import "./Footer.css";

const Footer = () => {
  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <div className="footer-brand">
          <h3>Meno Galerija</h3>
          <p>Unikalių Lietuvos menininkų darbų platforma.</p>
        </div>

        <div className="footer-links">
          <Link to="/">Pagrindinis</Link>
          <Link to="/menininkai">Menininkai</Link>
          <Link to="/menininku-darbai">Menininkų darbai</Link>
          <Link to="/taisykles">Taisyklės</Link>
          <Link to="/taisykles?skyrius=privatumas">Privatumo politika</Link>
          <Link to="/taisykles?skyrius=grazinimas">Grąžinimo sąlygos</Link>
        </div>

        <div className="footer-copy">
          <p>© {new Date().getFullYear()} Visos teisės saugomos.</p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
