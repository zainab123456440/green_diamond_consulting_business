from datetime import datetime, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status

from ...executive import runner
from ...shared.schemas import ActionCreate, AssessmentCreate
from ...shared.supabase_rest import require_single_record
from ...shared.tenant import (
    TenantContext,
    get_org_scoped_record,
    get_tenant_context,
    require_admin,
)

router = APIRouter(prefix="/api/products/executive", tags=["executive"])


@router.post("/demo")
def run_offline_demo():
    source = runner.ROOT
    input_data = runner.load(source / "examples" / "pilot_input.json")
    report = runner.assess(input_data, input_data["tenant_id"])
    return {
        "product": "executive",
        "mode": report["mode"],
        "action_allowed": report["action_allowed"],
        "report": report,
    }


@router.get("/assessments")
def list_assessments(scope: TenantContext = Depends(get_tenant_context)):
    return scope.database.request(
        "GET",
        "executive_assessments",
        params={
            "select": "id,organization_id,title,status,created_by,created_at,updated_at",
            "organization_id": f"eq.{scope.organization_id}",
            "order": "created_at.desc",
        },
    )


@router.post("/assessments", status_code=status.HTTP_201_CREATED)
def create_assessment(
    body: AssessmentCreate,
    scope: TenantContext = Depends(get_tenant_context),
):
    records = scope.database.request(
        "POST",
        "executive_assessments",
        params={"select": "id,organization_id,title,status,created_by,created_at,updated_at"},
        payload={
            "organization_id": str(scope.organization_id),
            "title": body.title,
            "created_by": str(scope.caller.id),
        },
    )
    return require_single_record(records)


@router.get("/assessments/{assessment_id}/actions")
def list_actions(
    assessment_id: UUID,
    scope: TenantContext = Depends(get_tenant_context),
):
    get_org_scoped_record(scope, "executive_assessments", assessment_id)
    return scope.database.request(
        "GET",
        "executive_actions",
        params={
            "select": "id,organization_id,assessment_id,title,status,created_by,approved_by,approved_at,created_at,updated_at",
            "organization_id": f"eq.{scope.organization_id}",
            "assessment_id": f"eq.{assessment_id}",
            "order": "created_at.desc",
        },
    )


@router.post(
    "/assessments/{assessment_id}/actions",
    status_code=status.HTTP_201_CREATED,
)
def create_action(
    assessment_id: UUID,
    body: ActionCreate,
    scope: TenantContext = Depends(get_tenant_context),
):
    get_org_scoped_record(scope, "executive_assessments", assessment_id)
    records = scope.database.request(
        "POST",
        "executive_actions",
        params={"select": "id,organization_id,assessment_id,title,status,created_by,created_at,updated_at"},
        payload={
            "organization_id": str(scope.organization_id),
            "assessment_id": str(assessment_id),
            "title": body.title,
            "created_by": str(scope.caller.id),
        },
    )
    return require_single_record(records)


@router.post("/assessments/{assessment_id}/actions/{action_id}/approve")
def approve_action(
    assessment_id: UUID,
    action_id: UUID,
    scope: TenantContext = Depends(get_tenant_context),
):
    require_admin(scope)
    get_org_scoped_record(scope, "executive_assessments", assessment_id)
    action = get_org_scoped_record(scope, "executive_actions", action_id)
    if str(action["assessment_id"]) != str(assessment_id):
        raise HTTPException(status_code=404, detail="The requested action was not found.")
    if action["status"] != "draft" and action["status"] != "pending_approval":
        raise HTTPException(status_code=409, detail="Only draft actions can be approved.")
    records = scope.database.request(
        "PATCH",
        "executive_actions",
        params={
            "id": f"eq.{action_id}",
            "organization_id": f"eq.{scope.organization_id}",
            "select": "id,organization_id,assessment_id,title,status,created_by,approved_by,approved_at,created_at,updated_at",
        },
        payload={
            "status": "approved",
            "approved_by": str(scope.caller.id),
            "approved_at": datetime.now(timezone.utc).isoformat(),
        },
    )
    return require_single_record(records)
