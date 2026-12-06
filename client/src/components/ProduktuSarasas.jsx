import React, { useMemo } from "react";
import ProductCard from "./Produktai";
import "./ProduktuSarasas.css";

const ProductList = ({ produktai, loading }) => {
  const surusiuotiProduktai = useMemo(() => {
    const sarasas = Array.isArray(produktai) ? [...produktai] : [];
    return sarasas.sort((a, b) => {
      const aSold = Boolean(a?.isParduotas);
      const bSold = Boolean(b?.isParduotas);
      if (aSold === bSold) return 0;
      return aSold ? 1 : -1;
    });
  }, [produktai]);

  return (
    <section className="product-list-section" aria-live="polite">
      {loading ? (
        <p className="product-list-loading">Kraunami kūriniai...</p>
      ) : surusiuotiProduktai.length > 0 ? (
        <div className="product-list-grid">
          {surusiuotiProduktai.map((produktas, index) => (
            <ProductCard
              key={produktas?._id || produktas?.id || `product-${index}`}
              produktas={produktas}
            />
          ))}
        </div>
      ) : (
        <p className="product-list-empty">Šiuo metu kūrinių nėra.</p>
      )}
    </section>
  );
};

export default ProductList;
