from datetime import datetime, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status

from ...operation_one.catalog import get_agent_catalog
from ...shared.schemas import OperationTaskCreate
from ...shared.supabase_rest import require_single_record
from ...shared.tenant import (
    TenantContext,
    get_org_scoped_record,
    get_tenant_context,
    require_admin,
)

router = APIRouter(prefix="/api/products/operation-one", tags=["operation-one"])


@router.get("/agents")
def list_agents():
    return get_agent_catalog()


@router.post("/demo")
def unavailable_demo():
    raise HTTPException(
        status_code=409,
        detail="Operation One currently provides role definitions only; no workflows are enabled.",
    )


@router.get("/tasks")
def list_tasks(scope: TenantContext = Depends(get_tenant_context)):
    return scope.database.request(
        "GET",
        "operation_one_tasks",
        params={
            "select": "id,organization_id,agent_role_id,title,status,created_by,approved_by,approved_at,created_at,updated_at",
            "organization_id": f"eq.{scope.organization_id}",
            "order": "created_at.desc",
        },
    )


@router.post("/tasks", status_code=status.HTTP_201_CREATED)
def create_task(
    body: OperationTaskCreate,
    scope: TenantContext = Depends(get_tenant_context),
):
    if body.agent_role_id in {"hr", "finance-operations"} and not scope.is_admin:
        raise HTTPException(
            status_code=403,
            detail="HR and Finance Operations records require an organization owner or admin.",
        )
    records = scope.database.request(
        "POST",
        "operation_one_tasks",
        params={"select": "id,organization_id,agent_role_id,title,status,created_by,created_at,updated_at"},
        payload={
            "organization_id": str(scope.organization_id),
            "agent_role_id": body.agent_role_id,
            "title": body.title,
            "created_by": str(scope.caller.id),
        },
    )
    return require_single_record(records)


@router.post("/tasks/{task_id}/approve")
def approve_task(
    task_id: UUID,
    scope: TenantContext = Depends(get_tenant_context),
):
    require_admin(scope)
    task = get_org_scoped_record(scope, "operation_one_tasks", task_id)
    if task["status"] != "draft" and task["status"] != "pending_approval":
        raise HTTPException(status_code=409, detail="Only draft tasks can be approved.")
    records = scope.database.request(
        "PATCH",
        "operation_one_tasks",
        params={
            "id": f"eq.{task_id}",
            "organization_id": f"eq.{scope.organization_id}",
            "select": "id,organization_id,agent_role_id,title,status,created_by,approved_by,approved_at,created_at,updated_at",
        },
        payload={
            "status": "approved",
            "approved_by": str(scope.caller.id),
            "approved_at": datetime.now(timezone.utc).isoformat(),
        },
    )
    return require_single_record(records)


@router.post("/tasks/{task_id}/agent-runs", status_code=status.HTTP_201_CREATED)
def record_unconfigured_agent_run(
    task_id: UUID,
    scope: TenantContext = Depends(get_tenant_context),
):
    task = get_org_scoped_record(scope, "operation_one_tasks", task_id)
    records = scope.database.request(
        "POST",
        "operation_one_agent_runs",
        params={"select": "id,organization_id,task_id,agent_id,status,initiated_by,created_at"},
        payload={
            "organization_id": str(scope.organization_id),
            "task_id": str(task_id),
            "agent_id": task["agent_role_id"],
            "initiated_by": str(scope.caller.id),
        },
    )
    return {
        **require_single_record(records),
        "execution_mode": "not_configured",
        "execution_enabled": False,
    }


@router.get("/tasks/{task_id}/agent-runs")
def list_agent_runs(
    task_id: UUID,
    scope: TenantContext = Depends(get_tenant_context),
):
    get_org_scoped_record(scope, "operation_one_tasks", task_id)
    return scope.database.request(
        "GET",
        "operation_one_agent_runs",
        params={
            "select": "id,organization_id,task_id,agent_id,status,initiated_by,created_at",
            "organization_id": f"eq.{scope.organization_id}",
            "task_id": f"eq.{task_id}",
            "order": "created_at.desc",
        },
    )
