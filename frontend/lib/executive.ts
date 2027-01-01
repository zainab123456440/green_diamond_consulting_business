// Shapes match the v4 Python engine (runner.py FIELDS, sector.py SPEC and evaluate()).
// The browser collects inputs and shows results. It never calculates them.

export type RoleId = "leadership" | "finance" | "operations" | "marketing" | "hr" | "customer" | "compliance";
export type Industry = "home_care" | "construction" | "hospitality" | "consulting";
export type Language = "en" | "es";

type FieldKind = "number" | "money" | "percent" | "boolean" | "date";
export type Field = { key: string; label: string; kind: FieldKind; signed?: boolean };

export type Advisor = {
  id: RoleId;
  name: string;
  pillar: string;
  mission: string;
  section: string;
  fields: Field[];
  // 30-day counts: [numerator key, label, denominator key, label]
  counts: [string, string, string, string];
};

const f = (key: string, label: string, kind: FieldKind = "number", signed = false): Field => ({ key, label, kind, signed });

export const ADVISORS: Advisor[] = [
  { id: "leadership", name: "Victoria", pillar: "Leadership & Strategy", mission: "Set priorities and evaluate growth readiness", section: "strategy",
    fields: [f("growth_requested", "Is growth requested?", "boolean"), f("goal_revenue_cents", "Revenue goal ($)", "money")],
    counts: ["milestones_completed", "Milestones completed on time", "milestones_due", "Milestones due"] },
  { id: "finance", name: "Gabriel", pillar: "Financial Management", mission: "Analyze profitability, cash and ROI", section: "finance",
    fields: [f("revenue_cents", "Revenue ($)", "money"), f("direct_cost_cents", "Direct costs ($)", "money"), f("overhead_cents", "Overhead ($)", "money"),
      f("cash_cents", "Cash on hand ($)", "money"), f("monthly_net_outflow_cents", "Monthly net cash outflow ($)", "money", true),
      f("fixed_cost_cents", "Fixed costs ($)", "money"), f("contribution_margin_bps", "Contribution margin (%)", "percent")],
    counts: ["collected_cents", "Collected (cents)", "invoiced_cents", "Invoiced (cents)"] },
  { id: "operations", name: "Daniel", pillar: "Operations & Systems", mission: "Diagnose workflow and delegation", section: "operations",
    fields: [f("backlog", "Backlog items"), f("backlog_target", "Backlog target"), f("cycle_days", "Cycle time (days)"), f("cycle_target_days", "Cycle target (days)")],
    counts: ["units_on_time", "Units delivered on time", "units_due", "Units due"] },
  { id: "marketing", name: "Lucía", pillar: "Marketing & Sales", mission: "Assess acquisition and qualified pipeline", section: "marketing",
    fields: [f("qualified_leads", "Qualified leads"), f("won_clients", "Clients won"), f("spend_cents", "Marketing spend ($)", "money"),
      f("attributed_gross_profit_cents", "Attributed gross profit ($)", "money", true), f("growth_requested", "Is expansion requested?", "boolean")],
    counts: ["qualified_conversions", "Qualified conversions", "qualified_inquiries", "Qualified inquiries"] },
  { id: "hr", name: "Adriana", pillar: "HR & Team", mission: "Assess role coverage and training capacity", section: "hr",
    fields: [f("capacity_hours", "Available staff hours"), f("required_hours", "Required hours")],
    counts: ["covered_critical_shifts", "Critical shifts covered", "required_critical_shifts", "Critical shifts required"] },
  { id: "customer", name: "Emilia", pillar: "Customer Experience", mission: "Review aggregate service quality", section: "customer",
    fields: [f("open_complaints", "Open complaints"), f("response_hours", "Response time (hours)"), f("response_target_hours", "Response target (hours)")],
    counts: ["issues_closed_on_time", "Issues closed on time", "issues_due", "Issues due"] },
  { id: "compliance", name: "Sebastián", pillar: "Compliance & Risk", mission: "Flag deadlines and missing evidence", section: "compliance",
    fields: [f("review_due", "Next review due", "date"), f("evidence_complete", "Is the evidence complete?", "boolean")],
    counts: ["reviewed_releases", "Releases independently reviewed", "regulated_releases", "Releases needing review"] },
];

export type FormValues = Record<string, string>; // key: "<roleId>.<field>"

export type AssessmentRequest = {
  industry: Industry;
  language: Language;
  input: { schema_version: "1.0"; tenant_id: string; data_mode: "synthetic"; as_of: string; source_records: object[] };
  aggregates: Partial<Record<RoleId, object>>;
};

export type RoleResult = {
  role_id: RoleId;
  advisor: string;
  health: "review" | "risk" | "unknown";
  status: "ready_for_review" | "needs_data";
  priority: "P0" | "P1" | "P2";
  owner: string;
  deadline: string;
  metrics: Record<string, unknown>;
  evidence: { id: string; date: string }[];
  gaps: string[];
  recommendation: string;
  sector_recommendation: string;
  sector_metric: { label: string; value_pct: string | null; target_pct: string; gaps: string[] };
};

export type Report = { tenant_id: string; as_of: string; mode: string; model_calls: number; decision: string; blockers: string[]; roles: RoleResult[] };

function parse(field: { label: string; kind: FieldKind; signed?: boolean }, raw: string): number | boolean | string | null {
  const text = raw.trim();
  if (!text) return null; // unknown stays unknown, never zero
  if (field.kind === "boolean") return text === "yes";
  if (field.kind === "date") return text;
  const n = Number(text);
  if (!Number.isFinite(n) || (n < 0 && !field.signed)) throw new Error(`${field.label}: enter a valid number.`);
  if (field.kind === "money" || field.kind === "percent") return Math.round(n * 100);
  if (!Number.isInteger(n)) throw new Error(`${field.label}: enter a whole number.`);
  return n;
}

export function buildRequest(values: FormValues, industry: Industry, language: Language, asOf: string, tenantId: string): AssessmentRequest {
  if (!asOf) throw new Error("Choose the data date.");
  const records: object[] = [];
  const aggregates: AssessmentRequest["aggregates"] = {};
  const start = new Date(`${asOf}T00:00:00Z`);
  start.setUTCDate(start.getUTCDate() - 29); // the engine requires a 30-day period

  for (const a of ADVISORS) {
    const data = Object.fromEntries(a.fields.map((x) => [x.key, parse(x, values[`${a.id}.${x.key}`] ?? "")]));
    if (Object.values(data).some((v) => v !== null)) {
      records.push({ id: `S-${a.id}`, tenant_id: tenantId, section: a.section, observed_at: asOf, data });
    }
    const [num, numLabel, den, denLabel] = a.counts;
    const n = parse({ label: numLabel, kind: "number" }, values[`${a.id}.${num}`] ?? "") as number | null;
    const d = parse({ label: denLabel, kind: "number" }, values[`${a.id}.${den}`] ?? "") as number | null;
    if (n !== null && d !== null && n > d) throw new Error(`${numLabel} cannot be more than ${denLabel.toLowerCase()}.`);
    if (n !== null || d !== null) {
      aggregates[a.id] = { id: `A-${a.id}`, tenant_id: tenantId, role_id: a.id, observed_at: asOf,
        period_start: start.toISOString().slice(0, 10), period_end: asOf, data: { [num]: n, [den]: d } };
    }
  }
  return { industry, language, aggregates,
    input: { schema_version: "1.0", tenant_id: tenantId, data_mode: "synthetic", as_of: asOf, source_records: records } };
}