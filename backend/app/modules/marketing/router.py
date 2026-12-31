from fastapi import APIRouter, Depends, status

from ...shared.schemas import WorkspaceCreate
from ...shared.supabase_rest import require_single_record
from ...shared.tenant import TenantContext, get_tenant_context

router = APIRouter(prefix="/api/products/marketing", tags=["marketing"])


@router.get("/workspaces")
def list_workspaces(scope: TenantContext = Depends(get_tenant_context)):
    return scope.database.request(
        "GET",
        "marketing_workspaces",
        params={
            "select": "id,organization_id,name,status,created_by,created_at,updated_at",
            "organization_id": f"eq.{scope.organization_id}",
            "order": "created_at.desc",
        },
    )


@router.post("/workspaces", status_code=status.HTTP_201_CREATED)
def create_workspace(
    body: WorkspaceCreate,
    scope: TenantContext = Depends(get_tenant_context),
):
    records = scope.database.request(
        "POST",
        "marketing_workspaces",
        params={"select": "id,organization_id,name,status,created_by,created_at,updated_at"},
        payload={
            "organization_id": str(scope.organization_id),
            "name": body.name,
            "created_by": str(scope.caller.id),
        },
    )
    return require_single_record(records)
