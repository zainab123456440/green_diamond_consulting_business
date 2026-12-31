"use client";

import { useEffect, useState } from "react";

import { getEntitlementCatalog } from "../lib/api";
import { PRODUCTS, type EntitlementDefinition } from "../lib/contracts";

export default function EntitlementCatalog() {
  const [catalog, setCatalog] = useState<EntitlementDefinition[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    getEntitlementCatalog()
      .then(setCatalog)
      .catch((caught: unknown) => {
        setError(caught instanceof Error ? caught.message : "Could not load tier catalog.");
      });
  }, []);

  return (
    <main className="shell">
      <header className="product-header">
        <p className="eyebrow">SHARED ENTITLEMENTS · KAJABI PREPARATION</p>
        <h1>Tier catalog</h1>
        <p className="lede">
          Shared Essential, Growth, and Enterprise identifiers for each product. These records are
          unconfigured metadata only; they do not grant access or enforce membership.
        </p>
      </header>
      <aside className="guardrail">
        No Kajabi offer IDs, prices, quotas, feature mappings, or access checks are configured.
      </aside>
      {error && <p className="notice error" role="alert">{error}</p>}
      {catalog.length > 0 && (
        <div className="entitlement-grid">
          {catalog.map((entitlement) => (
            <article className="agent-card" key={entitlement.id}>
              <p className="eyebrow">
                {PRODUCTS.find((product) => product.id === entitlement.product_id)?.name}
              </p>
              <h2>{entitlement.name}</h2>
              <p>Mapping status: {entitlement.status}</p>
              <p>Kajabi offer: not configured</p>
              <p>Price and quotas: unset</p>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
