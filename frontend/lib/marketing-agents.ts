/* Talks to the existing backend route:
   POST /api/products/marketing/agents/{agent_id}/run  (shared/agent_router.py)
   Field names and types mirror MARKETING_DATA_FIELDS in agent_runtime.py, and each
   agent's `sources` mirrors the input_allowlist in its JSON file. */

export type Stage = "Plan" | "Create" | "Publish" | "Engage" | "Report";
export type SourceType =
  | "campaign_brief" | "social_metrics" | "market_sources" | "asset_register"
  | "inquiries" | "leads" | "lead_metrics" | "publication_constraints";

export type Field = { key: string; label: string; kind?: "number" | "integer" | "list" | "check" | "id" };

export const SOURCES: Record<SourceType, { title: string; fields: Field[] }> = {
  campaign_brief: { title: "Campaign brief", fields: [
    { key: "goal", label: "Goal (what you want produced or achieved)" },
    { key: "audience", label: "Audience" },
    { key: "cta", label: "Call to action" } ] },
  social_metrics: { title: "Social metrics", fields: [
    { key: "platform", label: "Platform" }, { key: "metric", label: "Metric" },
    { key: "period", label: "Period" }, { key: "current", label: "Current value", kind: "number" },
    { key: "prior_period", label: "Previous period" }, { key: "prior", label: "Previous value", kind: "number" },
    { key: "unit", label: "Unit" } ] },
  market_sources: { title: "Market evidence", fields: [
    { key: "observation", label: "What was observed" }, { key: "scope", label: "Where and who it covers" } ] },
  asset_register: { title: "Approved assets", fields: [
    { key: "approved_assets", label: "Asset names, separated by commas", kind: "list" },
    { key: "rights_status", label: "Usage rights" } ] },
  inquiries: { title: "Inquiry (no names or contact details)", fields: [
    { key: "inquiry_id", label: "Inquiry ID, e.g. INQ-1", kind: "id" },
    { key: "text", label: "What was asked" }, { key: "visibility", label: "Public or private" } ] },
  leads: { title: "Lead (no names or contact details)", fields: [
    { key: "lead_id", label: "Lead ID, e.g. LEAD-1", kind: "id" },
    { key: "service", label: "Service of interest" }, { key: "stage", label: "Stage" },
    { key: "consent_to_follow_up", label: "This lead agreed to be followed up", kind: "check" } ] },
  lead_metrics: { title: "Lead metrics", fields: [
    { key: "metric", label: "Metric" }, { key: "period", label: "Period" },
    { key: "count", label: "Count", kind: "integer" }, { key: "unit", label: "Unit" } ] },
  publication_constraints: { title: "Publishing details", fields: [
    { key: "channels", label: "Channels, separated by commas", kind: "list" },
    { key: "timezone", label: "Time zone" } ] },
};

export type Agent = { id: string; name: string; stage: Stage; role: string; sources: SourceType[] };

export const STAGES: Stage[] = ["Plan", "Create", "Publish", "Engage", "Report"];

export const AGENTS: Agent[] = [
  { id: "research", name: "Market Research", stage: "Plan", role: "Finds opportunities in verified evidence.", sources: ["market_sources", "campaign_brief"] },
  { id: "strategy", name: "Content Strategist", stage: "Plan", role: "Builds bilingual content plans by division.", sources: ["campaign_brief", "social_metrics"] },
  { id: "copy", name: "Copywriter", stage: "Create", role: "Drafts English and Spanish captions, scripts, landing copy and emails.", sources: ["campaign_brief"] },
  { id: "video", name: "Video Producer", stage: "Create", role: "Prepares video briefs, shot lists and caption plans.", sources: ["campaign_brief", "asset_register"] },
  { id: "publish", name: "Social Media Manager", stage: "Publish", role: "Prepares queues and approval checklists. Never publishes.", sources: ["campaign_brief", "publication_constraints"] },
  { id: "engage", name: "Engagement Specialist", stage: "Engage", role: "Triages inquiries and drafts replies for review.", sources: ["inquiries"] },
  { id: "sales", name: "Sales Specialist", stage: "Engage", role: "Prepares follow-up tasks for opted-in leads.", sources: ["leads", "campaign_brief"] },
  { id: "analytics", name: "Performance Analyst", stage: "Report", role: "Interprets verified metrics and flags gaps.", sources: ["social_metrics", "lead_metrics"] },
  { id: "coordinator", name: "Executive Coordinator", stage: "Report", role: "Prepares the CEO briefing and approval priorities.", sources: ["campaign_brief", "social_metrics", "lead_metrics"] },
];

export type Values = Partial<Record<SourceType, Record<string, string | boolean>>>;

export function buildInput(agent: Agent, values: Values, sourceName: string, realData: boolean) {
  // A minute in the past, so a fast browser clock is not rejected as "future".
  const asOf = new Date(Date.now() - 60_000).toISOString();
  const records = agent.sources.flatMap((type) => {
    const data: Record<string, unknown> = {};
    let typed = false;
    for (const f of SOURCES[type].fields) {
      const raw = values[type]?.[f.key];
      if (f.kind === "check") continue;
      const text = String(raw ?? "").trim();
      if (!text) continue;
      typed = true;
      if (f.kind === "number" || f.kind === "integer") {
        const n = Number(text);
        if (!Number.isFinite(n) || (f.kind === "integer" && !Number.isInteger(n))) throw new Error(`${f.label} must be a ${f.kind === "integer" ? "whole " : ""}number.`);
        data[f.key] = n;
      } else if (f.kind === "list") {
        data[f.key] = text.split(",").map((x) => x.trim()).filter(Boolean);
      } else {
        if (f.kind === "id" && !/^[A-Za-z0-9_-]{1,64}$/.test(text)) throw new Error(`${f.label}: use only letters, numbers, - and _.`);
        data[f.key] = text;
      }
    }
    if (!typed) return [];
    for (const f of SOURCES[type].fields) if (f.kind === "check") data[f.key] = values[type]?.[f.key] === true;
    return [{ id: `S-${type}`, type, source: sourceName.trim(), observed_at: asOf, data }];
  });
  if (!records.length) throw new Error("Fill in at least one field.");
  return {
    schema_version: "1.0",
    classification: "public_or_synthetic_no_sensitive_data",
    data_mode: realData ? "authorized_observations" : "synthetic",
    ...(realData ? { owner_authorized: true } : {}),
    as_of: asOf,
    source_records: records,
  };
}

export type AgentOutput = {
  summary: string;
  status: "ready_for_review" | "needs_data";
  deliverables: { kind: string; title: string; body: string; language: string }[];
  data_gaps: string[];
  recommended_actions: string[];
  warnings: string[];
};

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "";

// Demo mode: no backend, login or AI. Switch on in .env.local while waiting for the client.
const DEMO = process.env.NEXT_PUBLIC_AGENT_DEMO === "true";

function demoOutput(agentId: string): AgentOutput {
  const name = AGENTS.find((a) => a.id === agentId)?.name ?? "Agent";
  return {
    summary: `DEMO ONLY: this is where the ${name}'s summary will appear.`,
    status: "ready_for_review",
    deliverables: [{ kind: "demo", title: `${name} sample draft`, body: "Placeholder text. No AI was used and nothing you typed was analysed.", language: "en" }],
    data_gaps: ["Real agent not connected."],
    recommended_actions: ["Use Approve or Reject to try the review step."],
    warnings: ["Demo mode. Do not send or publish this."],
  };
}

// TODO: return the same headers your app already sends to
// /api/products/marketing/workspaces (login token, organisation).
async function authHeaders(): Promise<Record<string, string>> {
  return {};
}

export async function runAgent(agentId: string, input: ReturnType<typeof buildInput>, complexity: "routine" | "complex"): Promise<AgentOutput> {
  if (DEMO) return demoOutput(agentId);
  const res = await fetch(`${API_URL}/api/products/marketing/agents/${agentId}/run`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(await authHeaders()) },
    body: JSON.stringify({ complexity, input }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const detail = typeof data?.detail === "string" ? data.detail : "The request was rejected.";
    throw new Error(`${detail} (HTTP ${res.status})`);
  }
  if (!data?.output?.summary) throw new Error("The agent returned no output.");
  return data.output as AgentOutput;
}