import Link from "next/link";

import { PRODUCTS } from "../lib/contracts";

export default function ProductCatalog() {
  return (
    <div className="product-grid">
      {PRODUCTS.map((product) => (
        <article className={`product-card ${product.status}`} key={product.id}>
          <div className="card-topline">
            <span className="product-icon" aria-hidden="true">
              {product.id === "marketing" ? "M" : product.id === "executive" ? "E" : "O"}
            </span>
            <span className="status placeholder">
              {product.id === "operation-one" ? "Draft workflows" : "Setup required"}
            </span>
          </div>
          <h2>{product.name}</h2>
          <p>{product.description}</p>
          <Link className="button" href={`/${product.id}`}>
            {product.id === "operation-one" ? "Open workflows" : "View setup status"}
          </Link>
        </article>
      ))}
    </div>
  );
}
