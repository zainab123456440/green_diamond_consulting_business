import type { EntitlementDefinition, OperationAgentCatalog, ProductId } from "./contracts";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
const PRODUCT_IDS = new Set(["marketing", "executive", "operation-one"]);
const TIER_IDS = new Set(["essential", "growth", "enterprise"]);

async function requestJson(url: string, init?: RequestInit): Promise<unknown> {
  const response = await fetch(url, init);
  const body: unknown = await response.json();
  if (!response.ok) {
    const detail =
      typeof body === "object" && body !== null && "detail" in body
        ? String(body.detail)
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
    value.execution_mode === "not_configured"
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
    value.mode !== "role_definitions_only" ||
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

export function getSyntheticProductDemo(productId: Exclude<ProductId, "operation-one">) {
  return requestJson(`${API_BASE}/api/products/${productId}/demo`, { method: "POST" });
}
