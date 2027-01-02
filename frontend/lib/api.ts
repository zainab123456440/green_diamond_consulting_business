import {
  TIERS,
  type EntitlementDefinition,
  type OperationAgentCatalog,
  type OperationTask,
  type Organization,
} from "./contracts";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
const PRODUCT_IDS = new Set(["marketing", "executive", "operation-one"]);
const TIER_IDS = new Set(TIERS.map((tier) => tier.id));

async function requestJson(url: string, init?: RequestInit): Promise<unknown> {
  const response = await fetch(url, init).catch(() => {
    throw new Error("Cannot reach the server. Check that the backend is running.");
  });
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const detail =
      typeof body === "object" && body !== null && "detail" in body
        ? Array.isArray(body.detail)
          ? "Please check the highlighted fields and try again."
          : String(body.detail)
        : `Request failed (${response.status}).`;
    throw new Error(detail);
  }
  return body;
}

export function requestAuthenticatedJson(
  path: string,
  accessToken: string,
  init?: RequestInit,
): Promise<unknown> {
  const token = accessToken.trim();
  if (!path.startsWith("/api/") || !token) {
    throw new Error("An API path and signed-in Supabase access token are required.");
  }
  const headers = new Headers(init?.headers);
  headers.set("Authorization", `Bearer ${token}`);
  return requestJson(`${API_BASE}${path}`, { ...init, headers });
}

export function getEntitlementCatalog(): Promise<EntitlementDefinition[]> {
  return requestJson(`${API_BASE}/api/entitlements/catalog`).then((result) => {
    if (
      !Array.isArray(result) ||
      !result.every(
        (entry): entry is EntitlementDefinition =>
          typeof entry === "object" &&
          entry !== null &&
          "id" in entry &&
          typeof entry.id === "string" &&
          "product_id" in entry &&
          typeof entry.product_id === "string" &&
          PRODUCT_IDS.has(entry.product_id) &&
          "tier_id" in entry &&
          typeof entry.tier_id === "string" &&
          TIER_IDS.has(entry.tier_id) &&
          "name" in entry &&
          typeof entry.name === "string" &&
          "provider" in entry &&
          entry.provider === "kajabi" &&
          "offer_id" in entry &&
          entry.offer_id === null &&
          "status" in entry &&
          entry.status === "unconfigured" &&
          "price" in entry &&
          entry.price === null &&
          "quotas" in entry &&
          entry.quotas === null,
      )
    ) {
      throw new Error("The shared entitlement catalog is invalid.");
    }
    return result;
  });
}

function isOperationAgent(value: unknown): value is OperationAgentCatalog["agents"][number] {
  return (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    typeof value.id === "string" &&
    "name" in value &&
    typeof value.name === "string" &&
    "role_focus" in value &&
    typeof value.role_focus === "string" &&
    "boundaries" in value &&
    typeof value.boundaries === "string" &&
    "prompt" in value &&
    typeof value.prompt === "string" &&
    "input_contract" in value &&
    typeof value.input_contract === "object" &&
    value.input_contract !== null &&
    "required" in value.input_contract &&
    Array.isArray(value.input_contract.required) &&
    "properties" in value.input_contract &&
    typeof value.input_contract.properties === "object" &&
    value.input_contract.properties !== null &&
    "output_contract" in value &&
    typeof value.output_contract === "object" &&
    value.output_contract !== null &&
    "required" in value.output_contract &&
    Array.isArray(value.output_contract.required) &&
    "properties" in value.output_contract &&
    typeof value.output_contract.properties === "object" &&
    value.output_contract.properties !== null &&
    "safety_boundaries" in value &&
    Array.isArray(value.safety_boundaries) &&
    value.safety_boundaries.every((boundary) => typeof boundary === "string") &&
    "data_classification" in value &&
    typeof value.data_classification === "string" &&
    "approval_required" in value &&
    value.approval_required === true &&
    "can_execute" in value &&
    value.can_execute === false &&
    "execution_mode" in value &&
    value.execution_mode === "not_configured" &&
    "workflow" in value &&
    typeof value.workflow === "object" &&
    value.workflow !== null &&
    "task_types" in value.workflow &&
    Array.isArray(value.workflow.task_types) &&
    value.workflow.task_types.every(
      (task): task is { id: string; label: string } =>
        typeof task === "object" &&
        task !== null &&
        "id" in task &&
        typeof task.id === "string" &&
        "label" in task &&
        typeof task.label === "string",
    ) &&
    "input_fields" in value.workflow &&
    Array.isArray(value.workflow.input_fields) &&
    value.workflow.input_fields.every(
      (field) =>
        typeof field === "object" &&
        field !== null &&
        "name" in field &&
        typeof field.name === "string" &&
        "label" in field &&
        typeof field.label === "string" &&
        "type" in field &&
        ["text", "textarea", "select", "checkbox"].includes(String(field.type)),
    ) &&
    "input_contract" in value.workflow &&
    typeof value.workflow.input_contract === "object" &&
    value.workflow.input_contract !== null &&
    "output_contract" in value.workflow &&
    typeof value.workflow.output_contract === "object" &&
    value.workflow.output_contract !== null &&
    "admin_only" in value.workflow &&
    typeof value.workflow.admin_only === "boolean"
  );
}

function isOperationAgentCatalog(value: unknown): value is OperationAgentCatalog {
  if (
    typeof value !== "object" ||
    value === null ||
    !("agents" in value) ||
    !Array.isArray(value.agents) ||
    !value.agents.every(isOperationAgent) ||
    !("product" in value) ||
    value.product !== "operation-one" ||
    !("overview" in value) ||
    typeof value.overview !== "string" ||
    !("mode" in value) ||
    value.mode !== "advisory_draft_workflows" ||
    !("draft_runtime_enabled" in value) ||
    typeof value.draft_runtime_enabled !== "boolean" ||
    !("execution_enabled" in value) ||
    value.execution_enabled !== false ||
    !("live_ai_enabled" in value) ||
    typeof value.live_ai_enabled !== "boolean" ||
    !("data_sources" in value) ||
    !Array.isArray(value.data_sources) ||
    value.data_sources.length !== 0 ||
    !("external_actions_enabled" in value) ||
    value.external_actions_enabled !== false ||
    !("approval_required" in value) ||
    value.approval_required !== true ||
    value.agents.length !== 5
  ) {
    return false;
  }
  return true;
}

export async function getOperationOneCatalog(): Promise<OperationAgentCatalog> {
  const result = await requestJson(`${API_BASE}/api/products/operation-one/agents`);
  if (!isOperationAgentCatalog(result)) {
    throw new Error("Operation One returned an invalid role catalog.");
  }
  return result;
}

function getArrayResult<T>(value: unknown, isItem: (item: unknown) => item is T, message: string): T[] {
  if (!Array.isArray(value) || !value.every(isItem)) throw new Error(message);
  return value;
}

function isOrganization(value: unknown): value is Organization {
  return (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    typeof value.id === "string" &&
    "name" in value &&
    typeof value.name === "string" &&
    "role" in value &&
    ["owner", "admin", "member"].includes(String(value.role))
  );
}

function isOperationTask(value: unknown): value is OperationTask {
  return (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    typeof value.id === "string" &&
    "organization_id" in value &&
    typeof value.organization_id === "string" &&
    "agent_role_id" in value &&
    typeof value.agent_role_id === "string" &&
    "title" in value &&
    typeof value.title === "string" &&
    "status" in value &&
    ["draft", "pending_approval", "approved", "cancelled"].includes(String(value.status)) &&
    "created_by" in value &&
    typeof value.created_by === "string" &&
    "task_type" in value &&
    (value.task_type === null || typeof value.task_type === "string") &&
    "complexity" in value &&
    (value.complexity === null || value.complexity === "routine" || value.complexity === "complex") &&
    "model" in value &&
    (value.model === null || typeof value.model === "string") &&
    "draft_output" in value &&
    (value.draft_output === null || (typeof value.draft_output === "object" && !Array.isArray(value.draft_output))) &&
    "approved_by" in value &&
    (value.approved_by === null || typeof value.approved_by === "string") &&
    "approved_at" in value &&
    (value.approved_at === null || typeof value.approved_at === "string") &&
    "created_at" in value &&
    typeof value.created_at === "string" &&
    "updated_at" in value &&
    typeof value.updated_at === "string"
  );
}

export async function getOrganizations(accessToken: string): Promise<Organization[]> {
  return getArrayResult(
    await requestAuthenticatedJson("/api/organizations", accessToken),
    isOrganization,
    "The organization list is invalid.",
  );
}

export async function createOrganization(accessToken: string, name: string): Promise<Organization> {
  const result = await requestAuthenticatedJson("/api/organizations", accessToken, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name }),
  });
  if (typeof result !== "object" || result === null || !("id" in result) || typeof result.id !== "string" ||
      !("name" in result) || typeof result.name !== "string") {
    throw new Error("The organization response is invalid.");
  }
  return { id: result.id, name: result.name, role: "owner" };
}

function tenantQuery(organizationId: string): string {
  const query = new URLSearchParams({ organization_id: organizationId });
  return `?${query.toString()}`;
}

export async function getOperationTasks(accessToken: string, organizationId: string): Promise<OperationTask[]> {
  return getArrayResult(
    await requestAuthenticatedJson(
      `/api/products/operation-one/tasks${tenantQuery(organizationId)}`,
      accessToken,
    ),
    isOperationTask,
    "The Operation One task list is invalid.",
  );
}

export function createOperationDraft(
  accessToken: string,
  organizationId: string,
  agentId: string,
  taskType: string,
  complexity: "routine" | "complex",
  input: Record<string, unknown>,
): Promise<unknown> {
  return requestAuthenticatedJson(
    `/api/products/operation-one/agents/${encodeURIComponent(agentId)}/drafts${tenantQuery(organizationId)}`,
    accessToken,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ task_type: taskType, complexity, input }),
    },
  );
}

export function regenerateOperationDraft(
  accessToken: string,
  organizationId: string,
  taskId: string,
  taskType: string,
  complexity: "routine" | "complex",
  input: Record<string, unknown>,
): Promise<unknown> {
  return requestAuthenticatedJson(
    `/api/products/operation-one/tasks/${encodeURIComponent(taskId)}/regenerate${tenantQuery(organizationId)}`,
    accessToken,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ task_type: taskType, complexity, input }),
    },
  );
}

export function updateOperationDraft(
  accessToken: string,
  organizationId: string,
  taskId: string,
  draftOutput: Record<string, unknown>,
): Promise<unknown> {
  return requestAuthenticatedJson(
    `/api/products/operation-one/tasks/${encodeURIComponent(taskId)}/draft${tenantQuery(organizationId)}`,
    accessToken,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ draft_output: draftOutput }),
    },
  );
}

export function approveOperationTask(
  accessToken: string,
  organizationId: string,
  taskId: string,
): Promise<unknown> {
  return requestAuthenticatedJson(
    `/api/products/operation-one/tasks/${encodeURIComponent(taskId)}/approve${tenantQuery(organizationId)}`,
    accessToken,
    { method: "POST" },
  );
}