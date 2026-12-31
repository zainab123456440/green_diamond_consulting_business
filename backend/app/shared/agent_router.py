from fastapi import APIRouter, Depends

from .agent_runtime import execute_agent
from .schemas import AgentExecutionRequest
from .tenant import TenantContext, get_tenant_context

router = APIRouter(prefix="/api/products", tags=["agents"])


@router.post("/{product_id}/agents/{agent_id}/run")
def run_agent_draft(
    product_id: str,
    agent_id: str,
    body: AgentExecutionRequest,
    scope: TenantContext = Depends(get_tenant_context),
):
    return execute_agent(product_id, agent_id, body.complexity, body.input, scope)
