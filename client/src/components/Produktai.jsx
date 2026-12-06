import React from "react";
import { useNavigate } from "react-router-dom";
import "./Produktai.css";

const ProductCard = ({ produktas }) => {
  const navigate = useNavigate();

  if (!produktas) return null;

  const productId = produktas.id || produktas._id;
  const imgSrc =
    Array.isArray(produktas.nuotraukos) && produktas.nuotraukos.length > 0
      ? produktas.nuotraukos[0]
      : "/placeholder.png";

  const handleCardClick = () => {
    if (!produktas.isParduotas && productId) {
      navigate(`/produktai/${productId}`);
    }
  };

  return (
    <article
      className={`product-card ${produktas.isParduotas ? "product-sold" : ""}`}
      onClick={handleCardClick}
    >
      <div className="product-card-img-wrap">
        {produktas.isParduotas && <div className="sold-badge">PARDUOTA</div>}
        <img
          src={imgSrc}
          alt={produktas.pavadinimas || "Meno kūrinys"}
          className="product-card-img"
        />
      </div>
      <div className="product-card-info">
        <h3 className="product-card-title">{produktas.pavadinimas}</h3>
        <p className="product-card-category">Žanras: {produktas.kategorija}</p>
        <p className="product-card-author">Autorius: {produktas.autorius}</p>
        <p className="product-card-price">
          {produktas.isParduotas ? "Neprieinama" : `${produktas.kaina} €`}
        </p>
      </div>
    </article>
  );
};

export default ProductCard;
