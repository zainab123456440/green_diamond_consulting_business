import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import test from "node:test";

import { getProductEntitlements } from "../lib/entitlements.mjs";

const productIds = ["marketing", "executive", "operation-one"];
const tierIds = ["essential", "growth", "enterprise"];
const catalog = productIds.flatMap((productId) =>
  tierIds.map((tierId) => ({
    id: `${productId}.${tierId}`,
    product_id: productId,
    tier_id: tierId,
    name: tierId[0].toUpperCase() + tierId.slice(1),
    provider: "kajabi",
    offer_id: null,
    status: "unconfigured",
    price: null,
    quotas: null,
  })),
);

for (const productId of productIds) {
  test(`${productId} receives exactly its own three membership tiers`, () => {
    const records = getProductEntitlements(catalog, productId);
    assert.equal(records.length, 3);
    assert.deepEqual(records.map((record) => record.tier_id), tierIds);
    assert.ok(records.every((record) => record.product_id === productId));
    assert.ok(records.every((record) => record.offer_id === null && record.price === null));
  });

  test(`${productId} page uses its module workspace`, async () => {
    const source = await readFile(new URL(`../app/${productId}/page.tsx`, import.meta.url), "utf8");
    assert.match(source, new RegExp(`<ProductWorkspace productId="${productId}"`));
  });
}

test("incomplete or duplicated product tier catalogs fail clearly", () => {
  assert.throws(
    () => getProductEntitlements(catalog.filter((record) => record.id !== "marketing.growth"), "marketing"),
    /exactly three tier records/,
  );
  assert.throws(
    () =>
      getProductEntitlements(
        [...catalog, { ...catalog[0], id: "marketing.duplicate", tier_id: "enterprise" }],
        "marketing",
      ),
    /exactly three tier records/,
  );
});

test("membership cards stay inside the shared product workspace, not a separate plans page", async () => {
  const [workspace, navigation, home] = await Promise.all([
    readFile(new URL("../components/product-workspace.tsx", import.meta.url), "utf8"),
    readFile(new URL("../components/product-navigation.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
  ]);
  assert.match(workspace, /<ProductMembershipPlans productId=\{productId\}/);
  assert.doesNotMatch(navigation, /\/entitlements/);
  assert.doesNotMatch(home, /\/entitlements/);
  await assert.rejects(access(new URL("../app/entitlements/page.tsx", import.meta.url)));
});

test("membership cards clearly show unavailable configuration with responsive tier styling", async () => {
  const [component, styles] = await Promise.all([
    readFile(new URL("../components/product-membership-plans.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/globals.css", import.meta.url), "utf8"),
  ]);
  assert.match(component, /membership-card-\$\{tier\.id\}/);
  assert.ok(styles.includes(".membership-card {"));
  assert.ok(styles.includes(".membership-card-growth"));
  assert.ok(styles.includes(".membership-card-enterprise"));
  assert.match(component, /Purchasing unavailable/);
  assert.match(component, /Not available for purchase/);
  assert.match(component, /Kajabi offer/);
  assert.match(component, /PROPOSED FUNCTIONAL SCOPE/);
  assert.match(component, /Features and limits are pending client definition/);
  assert.match(component, /bilingual content or script drafts/);
  assert.match(component, /no unlimited data or automatic external actions/);
  assert.match(component, /Seven-pillar assessment with evidence-linked findings/);
  assert.match(component, /no autonomous decisions/);
  assert.match(component, /Exact pricing, usage limits/);
  assert.match(component, /Checkout/);
  assert.doesNotMatch(component, /<a\b|<button\b|href=/);
  assert.ok(styles.includes(".entitlement-grid { display: grid; grid-template-columns: repeat(3,"));
  assert.ok(styles.includes(".entitlement-grid { grid-template-columns: repeat(2,"));
  assert.ok(styles.includes(".entitlement-grid { grid-template-columns: 1fr;"));
});
