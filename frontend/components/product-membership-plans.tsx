"use client";

import { useEffect, useState } from "react";

import { getEntitlementCatalog } from "../lib/api";
import { getProductEntitlements } from "../lib/entitlements.mjs";
import { TIERS, type EntitlementDefinition, type ProductId } from "../lib/contracts";

export default function ProductMembershipPlans({
  productId,
  productName,
}: {
  productId: ProductId;
  productName: string;
}) {
  const [entitlements, setEntitlements] = useState<EntitlementDefinition[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getEntitlementCatalog()
      .then((catalog) => {
        const productCatalog = getProductEntitlements(catalog, productId);
        if (active) setEntitlements(productCatalog);
      })
      .catch((caught: unknown) => {
        if (!active) return;
        setError(
          caught instanceof Error
            ? caught.message
            : "Could not load the shared membership catalog.",
        );
      });

    return () => {
      active = false;
    };
  }, [productId]);

  const tierNames = new Map(TIERS.map((tier) => [tier.id, tier.name]));

  return (
    <section className="membership-plans" aria-labelledby="membership-plans-title">
      <header className="membership-plans-header">
        <p className="eyebrow">KAJABI MEMBERSHIP</p>
        <h2 id="membership-plans-title">{productName} plans</h2>
        <p className="lede">
          Membership options for this product. Plan access is not active until Kajabi mappings
          and approved plan details are configured.
        </p>
      </header>
      {error && <p className="notice error" role="alert">{error}</p>}
      <div className="entitlement-grid">
        {TIERS.map((tier) => {
          const record = entitlements.find((entitlement) => entitlement.tier_id === tier.id);
          return (
            <article className="agent-card membership-card" key={tier.id}>
              <p className="eyebrow">{productName.toUpperCase()} MEMBERSHIP</p>
              <h3>{record?.name ?? tierNames.get(tier.id)}</h3>
              <p>Kajabi offer: Not configured</p>
              <p>Pricing: Not configured</p>
              <p>Features and limits: Not configured</p>
              <p>Checkout: Not configured</p>
              <span className="status placeholder">Not available for purchase</span>
            </article>
          );
        })}
      </div>
    </section>
  );
}
