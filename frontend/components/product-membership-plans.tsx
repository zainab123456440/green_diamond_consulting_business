"use client";

import { useEffect, useState } from "react";

import { getEntitlementCatalog } from "../lib/api";
import { getProductEntitlements } from "../lib/entitlements.mjs";
import { TIERS, type EntitlementDefinition, type ProductId } from "../lib/contracts";

const TIER_SCOPES: Partial<Record<ProductId, Record<string, string[]>>> = {
  marketing: {
    essential: [
      "Bounded research, strategy, and bilingual content or script drafts with basic review and reporting.",
      "Nine-role catalog; functions are available only when purchased and enabled.",
      "Channels, limits, seats, and support are admin-configured.",
      "Live posting, sending, and video generation are not automatically included.",
    ],
    growth: [
      "Includes Essential scope, plus enabled lead/CRM, follow-up and customer-service drafts, and expanded executive reporting.",
      "Volumes are expanded only as configured by an administrator.",
      "Supported, approved read-only connectors and a scoped review queue.",
      "Additional functions require both entitlement and permission.",
    ],
    enterprise: [
      "Custom departments and knowledge, supported operations and reporting integrations, and tailored training or support.",
      "Organization, division, seat, and connector permissions are explicitly configured.",
      "Quotas are finite and agreed; no unlimited data or automatic external actions.",
    ],
  },
  executive: {
    essential: [
      "Seven-pillar assessment with evidence-linked findings, priorities, and a draft action plan.",
      "Missing data and material risks remain visible.",
      "Manual assessment, report, seat, cadence, and history limits are configurable.",
    ],
    growth: [
      "Includes Essential scope, plus deeper KPI and action tracking, follow-up reassessments, and progress comparisons.",
      "Approved read-only sources and larger assessment or report limits are explicitly configured.",
      "Draft action owners, dates, baselines, targets, and verification; no autonomous decisions.",
    ],
    enterprise: [
      "Custom divisions or sectors, deeper supported integrations, management reports, and tailored onboarding or support.",
      "Organization, division, seat, and role permissions are explicitly configured.",
      "Quotas are finite; client isolation and acceptance tests are required.",
    ],
  },
};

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
        <div>
          <p className="eyebrow">KAJABI MEMBERSHIP</p>
          <h2 id="membership-plans-title">{productName} plans</h2>
          <p className="lede">
            Proposed functional scopes are not launch commitments. Exact pricing, usage limits,
            seats, cadence, connectors, and support terms remain owner-configured. Offers and
            checkout must be configured before members can purchase or receive access.
          </p>
        </div>
        <span className="status placeholder">Purchasing unavailable</span>
      </header>
      {error && <p className="notice error" role="alert">{error}</p>}
      <div className="entitlement-grid">
        {TIERS.map((tier) => {
          const record = entitlements.find((entitlement) => entitlement.tier_id === tier.id);
          const scope = TIER_SCOPES[productId]?.[tier.id] ?? [];
          return (
            <article className={`membership-card membership-card-${tier.id}`} key={tier.id}>
              <div className="membership-card-heading">
                <p className="eyebrow">
                  {scope.length ? "PROPOSED FUNCTIONAL SCOPE" : "TIER"}
                </p>
                <h3>{record?.name ?? tierNames.get(tier.id)}</h3>
              </div>
              {scope.length ? (
                <ul className="membership-scope">
                  {scope.map((item) => <li key={item}>{item}</li>)}
                </ul>
              ) : (
                <p className="membership-scope-pending">
                  Features and limits are pending client definition.
                </p>
              )}
              <dl className="membership-details">
                <div><dt>Kajabi offer</dt><dd>Not configured</dd></div>
                <div><dt>Pricing</dt><dd>Not configured</dd></div>
                <div><dt>Limits and permissions</dt><dd>Not configured</dd></div>
                <div><dt>Checkout</dt><dd>Not configured</dd></div>
              </dl>
              <span className="status placeholder">Not available for purchase</span>
            </article>
          );
        })}
      </div>
    </section>
  );
}
