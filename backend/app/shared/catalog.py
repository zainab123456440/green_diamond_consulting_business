from .contracts import EntitlementDefinition, Product

PRODUCTS: tuple[Product, ...] = (
    {
        "id": "marketing",
        "name": "Marketing",
        "status": "catalog",
        "description": "Nine preserved role definitions; live campaign workflows and client data setup are required.",
    },
    {
        "id": "executive",
        "name": "Executive",
        "status": "catalog",
        "description": "Seven preserved pillar definitions; approved client evidence and live assessment workflows are required.",
    },
    {
        "id": "operation-one",
        "name": "Operation One",
        "status": "catalog",
        "description": "Five role-specific advisory workflows that generate reviewable drafts; no external actions or integrations.",
    },
)

TIERS = (
    ("essential", "Essential"),
    ("growth", "Growth"),
    ("enterprise", "Enterprise"),
)

ENTITLEMENTS: tuple[EntitlementDefinition, ...] = tuple(
    {
        "id": f"{product['id']}.{tier_id}",
        "product_id": product["id"],
        "tier_id": tier_id,
        "name": tier_name,
        "provider": "kajabi",
        "offer_id": None,
        "status": "unconfigured",
        "price": None,
        "quotas": None,
    }
    for product in PRODUCTS
    for tier_id, tier_name in TIERS
)
