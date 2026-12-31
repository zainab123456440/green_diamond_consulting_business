"use client";

import { FormEvent, useState } from "react";
import { AGENTS, SOURCES, STAGES, Agent, AgentOutput, SourceType, Values, buildInput, runAgent } from "../lib/marketing-agents";
import { DEFINITIONS } from "../lib/agent-definitions";
import s from "./marketing-agents.module.css";

type Draft = { id: number; agent: Agent; output: AgentOutput; status: "Awaiting approval" | "Approved" | "Rejected" };

const nameOf = (id: string) => AGENTS.find((a) => a.id === id)?.name ?? id;

export default function MarketingAgents({ only }: { only?: string[] }) {
  const visible = only ? AGENTS.filter((a) => only.includes(a.id)) : AGENTS;
  const [agent, setAgent] = useState<Agent>(visible[0]);
  // Values are kept per agent so switching cards never mixes their inputs.
  const [forms, setForms] = useState<Record<string, Values>>({});
  const [sourceName, setSourceName] = useState("");
  const [realData, setRealData] = useState(false);
  const [complexity, setComplexity] = useState<"routine" | "complex">("routine");
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");
  const [drafts, setDrafts] = useState<Draft[]>([]);

  const values = forms[agent.id] ?? {};
  const setValue = (type: SourceType, key: string, value: string | boolean) =>
    setForms((all) => ({ ...all, [agent.id]: { ...all[agent.id], [type]: { ...all[agent.id]?.[type], [key]: value } } }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    const current = agent;
    setRunning(true);
    setError("");
    try {
      const input = buildInput(current, values, sourceName, realData);
      const output = await runAgent(current.id, input, complexity);
      setDrafts((d) => [{ id: Date.now(), agent: current, output, status: "Awaiting approval" }, ...d]);
    } catch (err) {
      setError(`${current.name}: ${err instanceof Error ? err.message : "Request failed."}`);
    } finally {
      setRunning(false);
    }
  }

  // TODO: save decisions on the server; this list resets on reload.
  const decide = (id: number, status: Draft["status"]) =>
    setDrafts((d) => d.map((x) => (x.id === id ? { ...x, status } : x)));

  return (
    <section className={s.team}>
      <h2>AI marketing team</h2>
      <p className={s.note}>Agents prepare drafts. A person approves them. Nothing is published or sent automatically.</p>

      <div className={s.cards}>
        {STAGES.flatMap((stage) => visible.filter((a) => a.stage === stage)).map((a) => {
          const def = DEFINITIONS[a.id];
          return (
            <article key={a.id} className={s.agent} data-selected={a.id === agent.id}>
              <small>{a.stage}</small>
              <h3>{a.name}</h3>
              <p>{def.mission}</p>
              <p><b>Produces:</b> {def.outputs.join(", ")}</p>
              <details>
                <summary>Rules and workflow</summary>
                <ul>{def.instructions.map((x) => <li key={x}>{x}</li>)}</ul>
                <p><b>Works after:</b> {def.dependencies.map(nameOf).join(", ") || "No other agent"}</p>
                <p><b>When:</b> {def.cadence}</p>
              </details>
              <button type="button" aria-pressed={a.id === agent.id} onClick={() => {
                setAgent(a);
                document.getElementById("agent-form")?.scrollIntoView({ behavior: "smooth" });
              }}>
                {a.id === agent.id ? "Selected" : "Use this agent"}
              </button>
            </article>
          );
        })}
      </div>

      <form id="agent-form" onSubmit={submit} className={s.form}>
        {agent.sources.map((type) => (
          <fieldset key={`${agent.id}-${type}`}>
            <legend>{SOURCES[type].title}</legend>
            {SOURCES[type].fields.map((f) =>
              f.kind === "check" ? (
                <label key={f.key} className={s.check}>
                  <input type="checkbox" checked={values[type]?.[f.key] === true} onChange={(e) => setValue(type, f.key, e.target.checked)} />
                  {f.label}
                </label>
              ) : (
                <label key={f.key}>
                  {f.label}
                  <input maxLength={2000} inputMode={f.kind === "number" || f.kind === "integer" ? "decimal" : undefined}
                    value={String(values[type]?.[f.key] ?? "")} onChange={(e) => setValue(type, f.key, e.target.value)} />
                </label>
              ),
            )}
          </fieldset>
        ))}
        <label>
          Where does this information come from?
          <input required value={sourceName} onChange={(e) => setSourceName(e.target.value)} placeholder="e.g. Made-up test data" />
        </label>
        <label className={s.check}>
          <input type="checkbox" checked={realData} onChange={(e) => setRealData(e.target.checked)} />
          This is real, non-sensitive business data and I am authorised to use it (owner or admin only). Leave unticked for test data.
        </label>
        <div className={s.actions}>
          <select aria-label="Task complexity" value={complexity} onChange={(e) => setComplexity(e.target.value as "routine" | "complex")}>
            <option value="routine">Routine task</option>
            <option value="complex">Complex task</option>
          </select>
          <button type="submit" className={s.primary} disabled={running}>
            {running ? "Working…" : `Ask ${agent.name}`}
          </button>
        </div>
        {error && <p role="alert" className={s.error}>{error}</p>}
      </form>

      <h3>Review queue</h3>
      {!drafts.length && <p className={s.note}>No drafts yet.</p>}
      {drafts.map((d) => (
        <article key={d.id} className={s.draft}>
          <header><b>{d.agent.name}</b><span data-status={d.status}>{d.status}</span></header>
          <p>{d.output.summary}</p>
          {d.output.status === "needs_data" && <p className={s.error}>The agent needs more data.</p>}
          {d.output.deliverables.map((x, i) => (
            <div key={i}>
              <b>{x.title}</b>
              <pre>{x.body}</pre>
            </div>
          ))}
          {([["Missing data", d.output.data_gaps], ["Next steps", d.output.recommended_actions], ["Warnings", d.output.warnings]] as const).map(
            ([label, items]) =>
              items.length > 0 && (
                <div key={label}>
                  <b>{label}</b>
                  <ul>{items.map((x, i) => <li key={i}>{x}</li>)}</ul>
                </div>
              ),
          )}
          <div className={s.actions}>
            {d.status === "Awaiting approval" && (
              <>
                <button type="button" onClick={() => decide(d.id, "Approved")}>Approve</button>
                <button type="button" onClick={() => decide(d.id, "Rejected")}>Reject</button>
              </>
            )}
          </div>
        </article>
      ))}
    </section>
  );
}