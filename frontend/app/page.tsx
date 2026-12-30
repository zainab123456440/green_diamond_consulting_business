"use client";

import { useEffect, useState } from "react";

type Product = {
  id: string;
  name: string;
  status: "available" | "placeholder";
  description: string;
};

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export default function Home() {
  const [products, setProducts] = useState<Product[]>([]);
  const [catalogError, setCatalogError] = useState("");
  const [busy, setBusy] = useState("");
  const [result, setResult] = useState<{ product: string; value: unknown } | null>(null);
  const [actionError, setActionError] = useState("");

  useEffect(() => {
    fetch(`${API_BASE}/api/products`)
      .then(async (response) => {
        if (!response.ok) throw new Error(`Catalog request failed (${response.status}).`);
        return (await response.json()) as Product[];
      })
      .then(setProducts)
      .catch((error: unknown) => {
        setCatalogError(error instanceof Error ? error.message : "Catalog request failed.");
      });
  }, []);

  async function runDemo(productId: string) {
    setBusy(productId);
    setActionError("");
    setResult(null);
    try {
      const response = await fetch(`${API_BASE}/api/products/${productId}/demo`, { method: "POST" });
      const body: unknown = await response.json();
      if (!response.ok) {
        const detail =
          typeof body === "object" && body !== null && "detail" in body
            ? String(body.detail)
            : `Demo request failed (${response.status}).`;
        throw new Error(detail);
      }
      setResult({ product: productId, value: body });
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Demo request failed.");
    } finally {
      setBusy("");
    }
  }

  return (
    <main className="shell">
      <header className="masthead">
        <div className="brand-mark" aria-hidden="true">GD</div>
        <div>
          <p className="eyebrow">GREEN DIAMOND</p>
          <h1>One workspace. Clear human review.</h1>
          <p className="lede">
            Explore the supplied Marketing and Executive pilots. Operation One remains a placeholder
            until its source definition is available.
          </p>
        </div>
      </header>

      <section aria-labelledby="products-heading">
        <div className="section-heading">
          <div>
            <p className="eyebrow">PRODUCTS</p>
            <h2 id="products-heading">Choose a workspace</h2>
          </div>
          <span className="mode-label">LOCAL SYNTHETIC DEMOS</span>
        </div>

        {catalogError ? (
          <p className="notice error" role="alert">
            Could not load the product catalog: {catalogError} Start the FastAPI backend and refresh.
          </p>
        ) : products.length === 0 ? (
          <p className="notice" role="status">Loading product catalog…</p>
        ) : (
          <div className="product-grid">
            {products.map((product) => (
              <article className={`product-card ${product.status}`} key={product.id}>
                <div className="card-topline">
                  <span className="product-icon" aria-hidden="true">
                    {product.id === "marketing" ? "M" : product.id === "executive" ? "E" : "—"}
                  </span>
                  <span className={`status ${product.status}`}>
                    {product.status === "placeholder" ? "Placeholder" : "Pilot available"}
                  </span>
                </div>
                <h3>{product.name}</h3>
                <p>{product.description}</p>
                {product.status === "placeholder" ? (
                  <p className="placeholder-note">
                    No features are claimed or enabled for this product yet.
                  </p>
                ) : (
                  <button
                    className="button"
                    type="button"
                    disabled={busy !== ""}
                    onClick={() => runDemo(product.id)}
                  >
                    {busy === product.id ? "Preparing sample…" : "View synthetic sample"}
                  </button>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      <aside className="guardrail" aria-label="Demo limits">
        <strong>Review only.</strong> Samples use bundled synthetic fixtures; no live AI calls, external
        integrations, publishing, or other actions are enabled.
      </aside>

      {actionError && <p className="notice error" role="alert">{actionError}</p>}
      {result && (
        <section className="result-panel" aria-live="polite">
          <div className="section-heading">
            <div>
              <p className="eyebrow">SAMPLE OUTPUT</p>
              <h2>{products.find((item) => item.id === result.product)?.name} review</h2>
            </div>
            <span className="mode-label">NO ACTIONS AUTHORIZED</span>
          </div>
          <pre>{JSON.stringify(result.value, null, 2)}</pre>
        </section>
      )}
      <footer>Built from the supplied offline review material. Production readiness is not asserted.</footer>
    </main>
  );
}
