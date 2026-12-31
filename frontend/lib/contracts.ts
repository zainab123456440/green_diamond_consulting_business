export const PRODUCTS = [
  {
    id: "marketing",
    name: "Marketing",
    status: "available",
    description: "Nine-role workforce with deterministic, synthetic review fixtures.",
  },
  {
    id: "executive",
    name: "Executive",
    status: "available",
    description: "Seven-pillar advisory with offline, synthetic review fixtures.",
  },
  {
    id: "operation-one",
    name: "Operation One",
    status: "catalog",
    description:
      "Five-role all-operations overview; role definitions only, with no enabled workflows or integrations.",
  },
] as const;

export type ProductId = (typeof PRODUCTS)[number]["id"];
export type Product = (typeof PRODUCTS)[number];
export type TierId = "essential" | "growth" | "enterprise";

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
};

export type OperationAgentCatalog = {
  product: "operation-one";
  overview: string;
  mode: "role_definitions_only";
  draft_runtime_enabled: boolean;
  execution_enabled: false;
  live_ai_enabled: boolean;
  data_sources: [];
  external_actions_enabled: false;
  approval_required: true;
  agents: OperationAgent[];
};
