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
            <span className={`status ${product.status === "catalog" ? "placeholder" : product.status}`}>
              {product.status === "catalog" ? "Role catalog" : "Pilot available"}
            </span>
          </div>
          <h2>{product.name}</h2>
          <p>{product.description}</p>
          <Link className="button" href={`/${product.id}`}>
            {product.status === "catalog"
              ? "Explore five roles"
              : "Open product"}
          </Link>
        </article>
      ))}
    </div>
  );
}
