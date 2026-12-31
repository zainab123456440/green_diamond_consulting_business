"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

import { getSyntheticProductDemo } from "../lib/api";
import type { ProductId } from "../lib/contracts";

type OverviewProductId = Exclude<ProductId, "operation-one">;
type JsonRecord = Record<string, unknown>;

function asRecord(value: unknown): JsonRecord | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? value as JsonRecord
    : null;
}

function asRecordList(value: unknown): JsonRecord[] | null {
  if (!Array.isArray(value)) return null;
  const records: JsonRecord[] = [];
  for (const item of value) {
    const record = asRecord(item);
    if (!record) return null;
    records.push(record);
  }
  return records;
}

function text(value: unknown, fallback = "Not available"): string {
  return typeof value === "string" && value.trim() ? value : fallback;
}

function stringList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function SummaryCard({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <article className="overview-stat">
      <p className="eyebrow">{label}</p>
      <strong>{value}</strong>
      {detail && <p>{detail}</p>}
    </article>
  );
}

function SampleHeader({
  productName,
  busy,
  onRefresh,
}: {
  productName: string;
  busy: boolean;
  onRefresh: () => void;
}) {
  return (
    <div className="overview-sample-heading">
      <div>
        <p className="eyebrow">FULL MODULE OVERVIEW</p>
        <h2>{productName} components</h2>
        <p className="privacy-note">Bundled offline/synthetic sample. No live AI or external actions.</p>
      </div>
      <button className="secondary-button" disabled={busy} onClick={onRefresh} type="button">
        {busy ? "Refreshing…" : "Refresh sample"}
      </button>
    </div>
  );
}

function MarketingOverview({ data }: { data: JsonRecord }) {
  const run = asRecord(data.run);
  const agents = asRecordList(run?.agents) ?? [];
  const deliverables = agents.flatMap((agent) => asRecordList(asRecord(agent.output)?.deliverables) ?? []);
  const usage = asRecord(run?.usage_totals) ?? {};

  return (
    <>
      <section className="overview-panel" aria-labelledby="marketing-summary-title">
        <div className="overview-panel-heading">
          <div>
            <p className="eyebrow">MARKETING SUMMARY</p>
            <h2 id="marketing-summary-title">All available Marketing components</h2>
          </div>
          <span className="mode-label">Synthetic · review-only</span>
        </div>
        <div className="overview-stat-grid">
          <SummaryCard label="Agents" value={String(agents.length)} detail="Bundled roles shown below" />
          <SummaryCard label="Run status" value={text(run?.run_status)} detail="Fixture pipeline status" />
          <SummaryCard label="Draft deliverables" value={String(deliverables.length)} detail="Review before any use" />
          <SummaryCard label="External actions" value="Disabled" detail="No publishing or messaging" />
        </div>
      </section>

      <section className="overview-panel" aria-labelledby="marketing-agents-title">
        <div className="overview-panel-heading">
          <div>
            <p className="eyebrow">AGENTS</p>
            <h2 id="marketing-agents-title">Nine-role marketing workforce</h2>
          </div>
          <Link className="text-link" href="/marketing/agents">Open Agents view</Link>
        </div>
        <div className="agent-grid">
          {agents.map((agent) => {
            const output = asRecord(agent.output);
            const agentDeliverables = asRecordList(output?.deliverables) ?? [];
            return (
              <article className="agent-card" key={text(agent.agent_id)}>
                <p className="eyebrow">{text(agent.execution_status, "Status unavailable")}</p>
                <h3>{text(agent.name)}</h3>
                <p>{text(output?.summary, agent.error ? "This synthetic agent did not complete." : "No summary in sample output.")}</p>
                {stringList(output?.data_gaps).length > 0 && (
                  <p><strong>Data gaps:</strong> {stringList(output?.data_gaps).join(", ")}</p>
                )}
                {agentDeliverables.length > 0 && (
                  <details className="overview-details">
                    <summary>{agentDeliverables.length} review-only deliverable(s)</summary>
                    {agentDeliverables.map((item, index) => (
                      <div className="overview-deliverable" key={`${text(item.title, "draft")}-${index}`}>
                        <strong>{text(item.title, "Untitled draft")}</strong>
                        <p>{text(item.body, "No body supplied.")}</p>
                      </div>
                    ))}
                  </details>
                )}
              </article>
            );
          })}
        </div>
      </section>

      <section className="overview-panel" aria-labelledby="marketing-campaigns-title">
        <div className="overview-panel-heading">
          <div>
            <p className="eyebrow">CONTENT & CAMPAIGNS</p>
            <h2 id="marketing-campaigns-title">Draft content and campaign status</h2>
          </div>
          <Link className="text-link" href="/marketing/campaigns">Open Content & campaigns</Link>
        </div>
        <p className="notice">
          {deliverables.length > 0
            ? `${deliverables.length} synthetic draft item(s) are available above for review.`
            : "No synthetic content items were returned by this sample."}{" "}
          Live campaign records, connected channels, and publishing are not configured.
        </p>
      </section>

      <section className="overview-panel" aria-labelledby="marketing-reports-title">
        <div className="overview-panel-heading">
          <div>
            <p className="eyebrow">REPORTS</p>
            <h2 id="marketing-reports-title">Run and reporting summary</h2>
          </div>
          <Link className="text-link" href="/marketing/reports">Open Reports</Link>
        </div>
        <div className="overview-stat-grid">
          <SummaryCard label="Sample mode" value={text(run?.execution_mode)} />
          <SummaryCard label="Approval state" value={text(run?.approval_state)} />
          <SummaryCard label="API attempts" value={String(run?.api_attempts ?? "Not reported")} detail="This offline fixture makes no provider calls" />
          <SummaryCard
            label="Fixture usage"
            value={`${usage.total_tokens ?? 0} tokens`}
            detail="No live provider usage is reported"
          />
        </div>
        <p className="privacy-note">Organization-backed Marketing workspaces require sign-in and organization selection; they are not represented by this synthetic report.</p>
      </section>
    </>
  );
}

function ExecutiveOverview({ data }: { data: JsonRecord }) {
  const report = asRecord(data.report);
  const pillars = asRecordList(report?.pillar_results) ?? [];
  const blockers = stringList(report?.blockers);

  return (
    <>
      <section className="overview-panel" aria-labelledby="executive-summary-title">
        <div className="overview-panel-heading">
          <div>
            <p className="eyebrow">EXECUTIVE SUMMARY</p>
            <h2 id="executive-summary-title">All seven pillars and review status</h2>
          </div>
          <span className="mode-label">Offline · synthetic · no decisions</span>
        </div>
        <div className="overview-stat-grid">
          <SummaryCard label="Pillars" value={String(pillars.length)} detail="All advisory pillars shown below" />
          <SummaryCard label="Decision" value="Review only" detail={text(report?.decision)} />
          <SummaryCard label="Blockers" value={String(blockers.length)} detail={blockers.length ? blockers.join(", ") : "No blocker IDs supplied"} />
          <SummaryCard label="Action authority" value="None" detail="No actions executed or approved" />
        </div>
      </section>

      <section className="overview-panel" aria-labelledby="executive-pillars-title">
        <div className="overview-panel-heading">
          <div>
            <p className="eyebrow">SEVEN PILLARS</p>
            <h2 id="executive-pillars-title">Pillar assessments</h2>
          </div>
          <Link className="text-link" href="/executive/pillars">Open Seven pillars</Link>
        </div>
        <div className="agent-grid">
          {pillars.map((pillar) => {
            const action = asRecord(pillar.action);
            return (
              <article className="agent-card" key={text(pillar.role_id)}>
                <p className="eyebrow">{text(pillar.health)} · {text(pillar.status)}</p>
                <h3>{text(pillar.pillar)}</h3>
                <p><strong>{text(pillar.advisor)}</strong></p>
                <p>{text(pillar.finding)}</p>
                <p><strong>Evidence:</strong> {stringList(pillar.evidence_ids).join(", ") || "None supplied"}</p>
                <p><strong>Gaps:</strong> {stringList(pillar.data_gaps).join(", ") || "None reported"}</p>
                {action && (
                  <details className="overview-details">
                    <summary>Proposed action · {text(action.status)}</summary>
                    <p>{text(action.proposal)}</p>
                    <p>Human owner role: {text(action.owner_role)}</p>
                  </details>
                )}
              </article>
            );
          })}
        </div>
      </section>

      <section className="overview-panel" aria-labelledby="executive-assessments-title">
        <div className="overview-panel-heading">
          <div>
            <p className="eyebrow">ASSESSMENTS</p>
            <h2 id="executive-assessments-title">Assessment and report summary</h2>
          </div>
          <Link className="text-link" href="/executive/assessments">Open Assessments</Link>
        </div>
        <div className="overview-stat-grid">
          <SummaryCard label="Assessment mode" value={text(report?.mode)} />
          <SummaryCard label="Review date" value={text(report?.as_of)} />
          <SummaryCard label="Model calls" value={String(report?.model_calls ?? "Not reported")} detail="Offline deterministic sample" />
          <SummaryCard label="Action allowed" value={report?.action_allowed === false ? "No" : "Not reported"} detail="No live action is authorized" />
        </div>
      </section>

      <section className="overview-panel" aria-labelledby="executive-actions-title">
        <div className="overview-panel-heading">
          <div>
            <p className="eyebrow">ACTIONS & REPORTS</p>
            <h2 id="executive-actions-title">Suggested and tenant-backed actions</h2>
          </div>
          <Link className="text-link" href="/executive/actions">Open Actions & reports</Link>
        </div>
        <p className="notice">
          The sample includes {pillars.filter((pillar) => asRecord(pillar.action)).length} advisory action proposal(s), all pending human review.
          Tenant-backed assessment/action views are not configured on this page; no saved organization records are implied.
        </p>
      </section>
    </>
  );
}

export default function ModuleOverview({ productId }: { productId: OverviewProductId }) {
  const productName = productId === "marketing" ? "Marketing" : "Executive";
  const [data, setData] = useState<JsonRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadSample() {
    setLoading(true);
    setError("");
    try {
      const result = asRecord(await getSyntheticProductDemo(productId));
      const content = productId === "marketing" ? asRecord(result?.run) : asRecord(result?.report);
      const items = productId === "marketing"
        ? asRecordList(content?.agents)
        : asRecordList(content?.pillar_results);
      const expectedCount = productId === "marketing" ? 9 : 7;
      if (!result || !content || !items || items.length !== expectedCount) {
        throw new Error(`The bundled ${productName} overview sample is incomplete.`);
      }
      setData(result);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : `Could not load the ${productName} overview.`);
      setData(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    Promise.resolve()
      .then(() => {
        if (!active) return undefined;
        setLoading(true);
        setError("");
        return getSyntheticProductDemo(productId);
      })
      .then((value) => {
        if (!active) return;
        const result = asRecord(value);
        const content = productId === "marketing" ? asRecord(result?.run) : asRecord(result?.report);
        const items = productId === "marketing"
          ? asRecordList(content?.agents)
          : asRecordList(content?.pillar_results);
        const expectedCount = productId === "marketing" ? 9 : 7;
        if (!result || !content || !items || items.length !== expectedCount) {
          throw new Error(`The bundled ${productName} overview sample is incomplete.`);
        }
        setData(result);
      })
      .catch((caught: unknown) => {
        if (!active) return;
        setError(caught instanceof Error ? caught.message : `Could not load the ${productName} overview.`);
        setData(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [productId, productName]);

  return (
    <div className="module-overview" aria-label={`${productName} full module overview`}>
      <SampleHeader productName={productName} busy={loading} onRefresh={() => void loadSample()} />
      {error && <p className="notice error" role="alert">{error}</p>}
      {loading && !data ? (
        <p className="notice" role="status">Loading the bundled synthetic sample and all available module components…</p>
      ) : data ? (
        productId === "marketing" ? <MarketingOverview data={data} /> : <ExecutiveOverview data={data} />
      ) : (
        <p className="notice">The complete module sample is unavailable. No component data has been fabricated.</p>
      )}
    </div>
  );
}
