from tempfile import TemporaryDirectory

from fastapi import APIRouter, Depends, status

from ...workforce import runner
from ...shared.schemas import WorkspaceCreate
from ...shared.supabase_rest import require_single_record
from ...shared.tenant import TenantContext, get_tenant_context

router = APIRouter(prefix="/api/products/marketing", tags=["marketing"])


@router.post("/demo")
def run_synthetic_demo():
    source = runner.ROOT
    input_data = runner.read(source / "examples" / "pilot_input.json")
    knowledge = runner.read(source / "knowledge" / "green_diamond.json")
    with TemporaryDirectory(prefix="green-diamond-marketing-") as output:
        _, run = runner.run(
            input_data,
            knowledge,
            selection="nine",
            mode="fixture",
            output=output,
        )
    return {
        "product": "marketing",
        "mode": "synthetic_fixture_only",
        "action_allowed": False,
        "run": run,
    }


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
