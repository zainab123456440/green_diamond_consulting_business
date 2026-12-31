from fastapi import APIRouter, Depends, status

from .auth import AuthenticatedUser, get_authenticated_user
from .catalog import ENTITLEMENTS, PRODUCTS
from .schemas import OrganizationCreate
from .supabase_rest import SupabaseRestClient, get_supabase_rest_client, require_single_record
from .tenant import get_tenant_context

router = APIRouter(prefix="/api", tags=["shared"])


@router.get("/products")
def list_products():
    return list(PRODUCTS)


@router.get("/entitlements/catalog")
def list_entitlements():
    return list(ENTITLEMENTS)


@router.get("/organizations")
def list_organizations(
    database: SupabaseRestClient = Depends(get_supabase_rest_client),
):
    return database.request(
        "GET",
        "organizations",
        params={"select": "id,name,created_at,updated_at", "order": "created_at.asc"},
    )


@router.post("/organizations", status_code=status.HTTP_201_CREATED)
def create_organization(
    body: OrganizationCreate,
    caller: AuthenticatedUser = Depends(get_authenticated_user),
    database: SupabaseRestClient = Depends(get_supabase_rest_client),
):
    records = database.request(
        "POST",
        "organizations",
        params={"select": "id,name,created_at,updated_at"},
        payload={"name": body.name, "created_by": str(caller.id)},
    )
    return require_single_record(records)
