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
