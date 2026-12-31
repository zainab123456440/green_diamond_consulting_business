import Link from "next/link";

import ProductCatalog from "../components/product-catalog";

export default function Home() {
  return (
    <main className="shell">
      <header className="masthead">
        <div className="brand-mark" aria-hidden="true">GD</div>
        <div>
          <p className="eyebrow">GREEN DIAMOND</p>
          <h1>Choose a product module</h1>
          <p className="lede">
            Select Marketing, Executive, or Operation One to open its overview and module-specific navigation.
          </p>
        </div>
      </header>
      <section aria-labelledby="products-heading">
        <div className="section-heading">
          <div>
            <p className="eyebrow">PRODUCT MODULES</p>
            <h2 id="products-heading">Choose a workspace</h2>
          </div>
          <span className="mode-label">OFFLINE / SYNTHETIC ONLY</span>
        </div>
        <ProductCatalog />
      </section>
      <aside className="guardrail">
        <strong>No production connections.</strong> Current product modules do not enable live AI,
        publishing, integrations, or autonomous workflows.
      </aside>
      <Link className="text-link" href="/entitlements">View shared tier catalog (unconfigured)</Link>
    </main>
  );
}
