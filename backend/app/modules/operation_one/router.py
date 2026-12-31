from datetime import datetime, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status

from ...operation_one.catalog import get_agent_catalog
from ...operation_one.workflows import (
    get_task_workflow,
    validate_workflow_input,
    validate_workflow_output,
)
from ...shared.agent_runtime import execute_agent
from ...shared.schemas import (
    OperationOneDraftEdit,
    OperationOneWorkflowRequest,
    OperationTaskCreate,
)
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
        detail="Operation One uses authenticated role-specific draft workflows; this public demo route is not available.",
    )


@router.get("/tasks")
def list_tasks(scope: TenantContext = Depends(get_tenant_context)):
    try:
        return scope.database.request(
            "GET",
            "operation_one_tasks",
            params={
                "select": "id,organization_id,agent_role_id,title,task_type,complexity,model,draft_output,status,created_by,approved_by,approved_at,created_at,updated_at",
                "organization_id": f"eq.{scope.organization_id}",
                "order": "created_at.desc",
            },
        )
    except HTTPException as error:
        if error.status_code == 422:
            raise HTTPException(
                status_code=503,
                detail="Operation One workflow storage is not ready; apply the latest Supabase migration.",
            ) from error
        raise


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


def _require_role_access(agent_id: str, scope: TenantContext) -> None:
    if agent_id in {"hr", "finance-operations"} and not scope.is_admin:
        raise HTTPException(
            status_code=403,
            detail="HR and Finance Operations workflows require an organization owner or admin.",
        )


def _require_workflow_storage(scope: TenantContext) -> None:
    try:
        scope.database.request(
            "GET",
            "operation_one_tasks",
            params={
                "select": "task_type,complexity,model,draft_output",
                "organization_id": f"eq.{scope.organization_id}",
                "limit": "0",
            },
        )
    except HTTPException as error:
        if error.status_code in {404, 422}:
            raise HTTPException(
                status_code=503,
                detail="Operation One workflow storage is not ready; apply the latest Supabase migration.",
            ) from error
        raise


def _workflow_request(agent_id: str, body: OperationOneWorkflowRequest, scope: TenantContext):
    _require_role_access(agent_id, scope)
    workflow = get_task_workflow(agent_id, body.task_type)
    validated_input = validate_workflow_input(agent_id, body.task_type, body.input)
    _require_workflow_storage(scope)
    result = execute_agent(
        "operation-one",
        agent_id,
        body.complexity,
        validated_input,
        scope,
        operation_workflow={**workflow, "task_type": body.task_type},
    )
    return validated_input, result


def _persist_generated_draft(
    *,
    scope: TenantContext,
    agent_id: str,
    task_type: str,
    complexity: str,
    result: dict,
    task_id: UUID | None = None,
) -> dict:
    usage = result["usage"]
    payload = {
        "target_organization_id": str(scope.organization_id),
        "target_agent_role_id": agent_id,
        "target_task_type": task_type,
        "target_title": result.get("task_title", ""),
        "target_complexity": complexity,
        "target_model": result["model"],
        "target_draft_output": result["output"],
        "target_usage_metadata": usage,
    }
    if task_id is None:
        rpc_name = "rpc/create_operation_one_draft_task"
    else:
        rpc_name = "rpc/replace_operation_one_draft"
        payload["target_task_id"] = str(task_id)
    try:
        records = scope.database.request("POST", rpc_name, payload=payload)
    except HTTPException as error:
        if error.status_code == 404 and task_id is None:
            raise HTTPException(
                status_code=503,
                detail="Operation One workflow storage is not ready; apply the latest Supabase migration.",
            ) from error
        raise
    persisted = require_single_record(records)
    return {
        **result,
        "task_id": persisted["task_id"],
        "run_id": persisted["run_id"],
        "task_status": "draft",
    }


@router.post("/agents/{agent_id}/drafts")
def create_agent_draft(
    agent_id: str,
    body: OperationOneWorkflowRequest,
    scope: TenantContext = Depends(get_tenant_context),
):
    validated_input, result = _workflow_request(agent_id, body, scope)
    result["task_title"] = validated_input["task_title"]
    return _persist_generated_draft(
        scope=scope,
        agent_id=agent_id,
        task_type=body.task_type,
        complexity=body.complexity,
        result=result,
    )


@router.post("/tasks/{task_id}/regenerate")
def regenerate_task_draft(
    task_id: UUID,
    body: OperationOneWorkflowRequest,
    scope: TenantContext = Depends(get_tenant_context),
):
    task = get_org_scoped_record(scope, "operation_one_tasks", task_id)
    if task["status"] != "draft" or (
        task["created_by"] != str(scope.caller.id) and not scope.is_admin
    ):
        raise HTTPException(status_code=403, detail="Only the draft creator or an organization admin can revise this task.")
    if task["agent_role_id"] in {"hr", "finance-operations"} and not scope.is_admin:
        raise HTTPException(status_code=403, detail="HR and Finance Operations workflows require an organization owner or admin.")
    validated_input, result = _workflow_request(task["agent_role_id"], body, scope)
    result["task_title"] = task["title"]
    return _persist_generated_draft(
        scope=scope,
        agent_id=task["agent_role_id"],
        task_type=body.task_type,
        complexity=body.complexity,
        result=result,
        task_id=task_id,
    )


@router.patch("/tasks/{task_id}/draft")
def edit_task_draft(
    task_id: UUID,
    body: OperationOneDraftEdit,
    scope: TenantContext = Depends(get_tenant_context),
):
    task = get_org_scoped_record(scope, "operation_one_tasks", task_id)
    if task["status"] != "draft" or (
        task["created_by"] != str(scope.caller.id) and not scope.is_admin
    ):
        raise HTTPException(status_code=403, detail="Only the draft creator or an organization admin can revise this task.")
    _require_role_access(task["agent_role_id"], scope)
    if task["task_type"] is None:
        raise HTTPException(status_code=409, detail="This task has no generated workflow draft to revise.")
    output = validate_workflow_output(task["agent_role_id"], task["task_type"], body.draft_output)
    try:
        records = scope.database.request(
            "PATCH",
            "rpc/update_operation_one_draft_output",
            payload={
                "target_organization_id": str(scope.organization_id),
                "target_task_id": str(task_id),
                "target_draft_output": output,
            },
        )
    except HTTPException as error:
        if error.status_code == 404:
            raise HTTPException(
                status_code=503,
                detail="Operation One workflow storage is not ready; apply the latest Supabase migration.",
            ) from error
        raise
    try:
        require_single_record(records)
    except HTTPException as error:
        if error.status_code == 404:
            raise HTTPException(
                status_code=503,
                detail="Operation One workflow storage is not ready; apply the latest Supabase migration.",
            ) from error
        raise
    return get_org_scoped_record(scope, "operation_one_tasks", task_id)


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
            "select": "id,organization_id,task_id,agent_id,status,complexity,model,usage_metadata,initiated_by,created_at",
            "organization_id": f"eq.{scope.organization_id}",
            "task_id": f"eq.{task_id}",
            "order": "created_at.desc",
        },
    )
