from typing import Literal, TypedDict

ProductId = Literal["marketing", "executive", "operation-one"]
TierId = Literal["essential", "growth", "enterprise"]


class Product(TypedDict):
    id: ProductId
    name: str
    status: Literal["available", "catalog"]
    description: str


class EntitlementDefinition(TypedDict):
    id: str
    product_id: ProductId
    tier_id: TierId
    name: str
    provider: Literal["kajabi"]
    offer_id: None
    status: Literal["unconfigured"]
    price: None
    quotas: None
