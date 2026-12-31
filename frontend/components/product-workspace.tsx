"use client";

import { useState } from "react";

import { getSyntheticProductDemo } from "../lib/api";
import { PRODUCTS, type ProductId } from "../lib/contracts";
import { getModuleSection } from "../lib/module-navigation";
import ModuleSidebar from "./module-sidebar";
import ModuleOverview from "./module-overview";
import OperationOneWorkflows from "./operation-one-workflows";
import ProductMembershipPlans from "./product-membership-plans";

export default function ProductWorkspace({
  productId,
  sectionId = "overview",
}: {
  productId: ProductId;
  sectionId?: string;
}) {
  const product = PRODUCTS.find((item) => item.id === productId);
  const section = getModuleSection(productId, sectionId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<unknown>(null);
  async function loadOverview() {
    setBusy(true);
    setError("");
    setResult(null);
    try {
      if (productId !== "operation-one") setResult(await getSyntheticProductDemo(productId));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not load this product.");
    } finally {
      setBusy(false);
    }
  }

  if (!product || !section) return <p className="notice error">Unknown product section.</p>;

  const canLoad =
    productId !== "operation-one" &&
    section.id !== "overview" &&
    section.availability === "demo";

  return (
    <div className="module-layout">
      <ModuleSidebar productId={productId} productName={product.name} />
      <main className="module-content">
        <header className="product-header">
          <p className="eyebrow">{product.name.toUpperCase()} · {section.label.toUpperCase()}</p>
          <h1>{section.title}</h1>
          <p className="lede">{section.description}</p>
          {canLoad && (
            <button className="button" disabled={busy} onClick={loadOverview} type="button">
              {busy
                ? "Loading…"
                : "Run synthetic sample"}
            </button>
          )}
        </header>

        <aside className="guardrail" aria-label="Module boundaries">
          {productId === "operation-one" ? (
            <>
              <strong>Advisory drafts only.</strong> Five role-specific workflows can generate
              tenant-scoped drafts when Supabase and OpenAI are configured. Every draft requires
              human review; no publishing, transactions, HR decisions, or external actions are enabled.
            </>
          ) : (
            <>
              <strong>Review only.</strong> This page uses bundled offline/synthetic samples.
              Authenticated agent-draft APIs require backend OpenAI configuration; publishing,
              integrations, and autonomous actions are not enabled.
            </>
          )}
        </aside>

        {productId !== "operation-one" && section.availability === "not-configured" && (
          <p className="notice" role="status">
            <strong>Not configured.</strong> {section.description}
          </p>
        )}
        {error && <p className="notice error" role="alert">{error}</p>}
        {productId === "operation-one" ? (
          <OperationOneWorkflows sectionId={section.id} />
        ) : section.id === "overview" ? (
          <ModuleOverview productId={productId} />
        ) : null}
        {result !== null && (
          <section className="result-panel" aria-live="polite">
            <p className="eyebrow">SYNTHETIC MODULE RESPONSE</p>
            <pre>{JSON.stringify(result, null, 2)}</pre>
          </section>
        )}
        <ProductMembershipPlans productId={productId} productName={product.name} />
      </main>
    </div>
  );
}
