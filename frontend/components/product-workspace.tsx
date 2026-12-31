"use client";

import { useState } from "react";

import { getOperationOneCatalog, getSyntheticProductDemo } from "../lib/api";
import { PRODUCTS, type ProductId } from "../lib/contracts";
import { getModuleSection } from "../lib/module-navigation";
import ModuleSidebar from "./module-sidebar";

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
  const [operationCatalog, setOperationCatalog] = useState<
    Awaited<ReturnType<typeof getOperationOneCatalog>> | null
  >(null);

  async function loadOverview() {
    setBusy(true);
    setError("");
    setResult(null);
    setOperationCatalog(null);
    try {
      if (productId === "operation-one") {
        const catalog = await getOperationOneCatalog();
        setOperationCatalog(catalog);
      } else {
        setResult(await getSyntheticProductDemo(productId));
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not load this product.");
    } finally {
      setBusy(false);
    }
  }

  if (!product || !section) return <p className="notice error">Unknown product section.</p>;

  const canLoad = section.availability === "demo" || section.availability === "catalog";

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
                : productId === "operation-one"
                  ? "Load role catalog"
                  : "Run synthetic sample"}
            </button>
          )}
        </header>

        <aside className="guardrail" aria-label="Module boundaries">
          {productId === "operation-one" ? (
            <>
              <strong>Advisory drafts only.</strong> The authenticated OpenAI draft API is{" "}
              {operationCatalog === null
                ? "not checked"
                : operationCatalog.draft_runtime_enabled
                  ? "configured"
                  : "not configured"}; this page only displays role definitions. No workflows,
              HR/finance connectors, entitlement enforcement, or external actions are enabled.
            </>
          ) : (
            <>
              <strong>Review only.</strong> This page uses bundled offline/synthetic samples.
              Authenticated agent-draft APIs require backend OpenAI configuration; publishing,
              integrations, and autonomous actions are not enabled.
            </>
          )}
        </aside>

        {section.availability === "not-configured" && (
          <p className="notice" role="status">
            <strong>Not configured.</strong> {section.description}
          </p>
        )}
        {error && <p className="notice error" role="alert">{error}</p>}
        {operationCatalog && (
          <section className="agent-grid" aria-label="Operation One role definitions">
            {operationCatalog.agents.map((agent) => (
              <article className="agent-card" key={agent.id}>
                <p className="eyebrow">OPERATION ONE ROLE</p>
                <h2>{agent.name}</h2>
                <p>{agent.role_focus}</p>
                <p className="agent-boundary">{agent.boundaries}</p>
                <details className="agent-definition">
                  <summary>Prompt, contracts, and safety limits</summary>
                  <p><strong>Role prompt:</strong> {agent.prompt}</p>
                  <p><strong>Approval:</strong> required; execution is not configured.</p>
                  <h3>Input contract</h3>
                  <pre>{JSON.stringify(agent.input_contract, null, 2)}</pre>
                  <h3>Output contract</h3>
                  <pre>{JSON.stringify(agent.output_contract, null, 2)}</pre>
                  <h3>Safety boundaries</h3>
                  <ul>{agent.safety_boundaries.map((boundary) => <li key={boundary}>{boundary}</li>)}</ul>
                </details>
              </article>
            ))}
          </section>
        )}
        {result !== null && (
          <section className="result-panel" aria-live="polite">
            <p className="eyebrow">SYNTHETIC MODULE RESPONSE</p>
            <pre>{JSON.stringify(result, null, 2)}</pre>
          </section>
        )}
      </main>
    </div>
  );
}
