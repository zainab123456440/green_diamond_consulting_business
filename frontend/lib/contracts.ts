export const PRODUCTS = [
  {
    id: "marketing",
    name: "Marketing",
    status: "catalog",
    description: "Nine preserved role definitions; live campaign workflows and client data setup are required.",
  },
  {
    id: "executive",
    name: "Executive",
    status: "catalog",
    description: "Seven preserved pillar definitions; approved client evidence and live assessment workflows are required.",
  },
  {
    id: "operation-one",
    name: "Operation One",
    status: "catalog",
    description:
      "Five role-specific advisory workflows that generate reviewable drafts; no external actions or integrations.",
  },
] as const;

export type ProductId = (typeof PRODUCTS)[number]["id"];
export type Product = (typeof PRODUCTS)[number];

export const TIERS = [
  { id: "essential", name: "Essential" },
  { id: "growth", name: "Growth" },
  { id: "enterprise", name: "Enterprise" },
] as const;

export type TierId = (typeof TIERS)[number]["id"];

export type EntitlementDefinition = {
  id: string;
  product_id: ProductId;
  tier_id: TierId;
  name: string;
  provider: "kajabi";
  offer_id: null;
  status: "unconfigured";
  price: null;
  quotas: null;
};

export type OperationAgent = {
  id: string;
  name: string;
  role_focus: string;
  boundaries: string;
  prompt: string;
  input_contract: {
    type: "object";
    required: string[];
    additionalProperties: false;
    properties: Record<string, unknown>;
  };
  output_contract: {
    type: "object";
    required: string[];
    additionalProperties: false;
    properties: Record<string, unknown>;
  };
  safety_boundaries: string[];
  data_classification: string;
  approval_required: true;
  can_execute: false;
  execution_mode: "not_configured";
  workflow: {
    task_types: Array<{ id: string; label: string }>;
    input_fields: Array<{
      name: string;
      label: string;
      type: "text" | "textarea" | "select" | "checkbox";
      max_length?: number;
      help?: string;
      options?: Array<{ id: string; label: string }>;
    }>;
    input_contract: Record<string, unknown>;
    output_contract: Record<string, unknown>;
    admin_only: boolean;
  };
};

export type OperationAgentCatalog = {
  product: "operation-one";
  overview: string;
  mode: "advisory_draft_workflows";
  draft_runtime_enabled: boolean;
  execution_enabled: false;
  live_ai_enabled: boolean;
  data_sources: [];
  external_actions_enabled: false;
  approval_required: true;
  agents: OperationAgent[];
};

export type Organization = {
  id: string;
  name: string;
  role: "owner" | "admin" | "member";
};

export type OperationTask = {
  id: string;
  organization_id: string;
  agent_role_id: OperationAgent["id"];
  title: string;
  task_type: string | null;
  complexity: "routine" | "complex" | null;
  model: string | null;
  draft_output: Record<string, unknown> | null;
  status: "draft" | "pending_approval" | "approved" | "cancelled";
  created_by: string;
  approved_by: string | null;
  approved_at: string | null;
  created_at: string;
  updated_at: string;
};
