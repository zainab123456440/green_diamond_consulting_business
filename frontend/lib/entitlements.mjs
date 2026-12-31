/**
 * @param {import("./contracts").EntitlementDefinition[]} catalog
 * @param {import("./contracts").ProductId} productId
 */
export function getProductEntitlements(catalog, productId) {
  const tiers = ["essential", "growth", "enterprise"];
  const productEntitlements = catalog
    .filter((entitlement) => entitlement.product_id === productId)
    .sort((left, right) => tiers.indexOf(left.tier_id) - tiers.indexOf(right.tier_id));

  if (
    productEntitlements.length !== tiers.length ||
    productEntitlements.some((entitlement, index) => entitlement.tier_id !== tiers[index])
  ) {
    throw new Error(`The ${productId} membership catalog must contain exactly three tier records.`);
  }

  return productEntitlements;
}
