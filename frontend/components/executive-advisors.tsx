"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { ADVISORS, buildRequest, type AssessmentRequest, type FormValues, type Industry, type Language, type Report, type RoleId } from "../lib/executive";
import ExecutivePillars from "./executive-pillars";
import sample from "../lib/executive-sample.json";
import s from "./executive-advisors.module.css";

type Decision = "Awaiting approval" | "Approved" | "Rejected";

// Pass onRun once the backend exists. Until then the form validates and nothing is sent.
export default function ExecutiveAdvisors({ onRun }: { onRun?: (request: AssessmentRequest) => Promise<Report> }) {
  const [selected, setSelected] = useState<RoleId>("leadership");
  const [values, setValues] = useState<FormValues>({});
  const [industry, setIndustry] = useState<Industry>("home_care");
  const [language, setLanguage] = useState<Language>("en");
  const [asOf, setAsOf] = useState("");
  const [report, setReport] = useState<Report | null>(null);
  const [isSample, setIsSample] = useState(false);
  const [decisions, setDecisions] = useState<Partial<Record<RoleId, Decision>>>({});
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState("");

  const formRef = useRef<HTMLFormElement>(null);
  const advisor = ADVISORS.find((a) => a.id === selected)!;
  const set = (key: string, value: string) => setValues((v) => ({ ...v, [`${selected}.${key}`]: value }));
  const get = (key: string) => values[`${selected}.${key}`] ?? "";

  function show(next: Report, fromSample: boolean) {
    setReport(next);
    setIsSample(fromSample);
    setDecisions({});
  }

  // Sidebar links use the URL hash, for example #pillar-finance.
  useEffect(() => {
    function follow() {
      const hash = window.location.hash.slice(1);
      const pillar = ADVISORS.find((a) => hash === `pillar-${a.id}`);
      if (pillar) setSelected(pillar.id);
      const target = pillar ? "pillar-detail" : hash;
      if (target) requestAnimationFrame(() => document.getElementById(target)?.scrollIntoView({ behavior: "smooth" }));
    }
    follow();
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setMessage("");
    setReport(null);
    setRunning(true);
    try {
      // The server must replace this tenant ID with the signed-in organization's.
      const request = buildRequest(values, industry, language, asOf, "fictional-preview");
      if (!onRun) setMessage("Inputs are valid. The assessment server is not connected yet, so nothing was run.");
      else show(await onRun(request), false);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "The assessment failed.");
    } finally {
      setRunning(false);
    }
  }

  return (
    <section id="overview" className={s.team}>
      <ExecutivePillars selected={selected} onSelect={(id) => {
          setSelected(id);
          // Keep the sidebar highlight in step without scrolling the page.
          window.history.replaceState(window.history.state, "", `#pillar-${id}`);
          window.dispatchEvent(new Event("pillar-selected"));
        }}
        onStart={() => formRef.current?.scrollIntoView({ behavior: "smooth" })} />

      <form id="assessment" ref={formRef} onSubmit={submit} className={s.form}>
        <h3>Assessment inputs</h3>
        <p className={s.note}>Use made-up data only. Pick a pillar above to fill in its figures.</p>
        <div className={s.grid}>
          <label>Industry
            <select value={industry} onChange={(e) => setIndustry(e.target.value as Industry)}>
              <option value="home_care">Home care</option>
              <option value="construction">Construction</option>
              <option value="hospitality">Hospitality</option>
              <option value="consulting">Consulting</option>
            </select>
          </label>
          <label>Data date
            <input type="date" required value={asOf} onChange={(e) => setAsOf(e.target.value)} />
          </label>
          <label>Recommendation language
            <select value={language} onChange={(e) => setLanguage(e.target.value as Language)}>
              <option value="en">English</option>
              <option value="es">Español</option>
            </select>
          </label>
        </div>

        <fieldset key={selected}>
          <legend>{advisor.name}: {advisor.pillar}</legend>
          <div className={s.grid}>
            {advisor.fields.map((f) => (
              <label key={f.key}>{f.label}
                {f.kind === "boolean" ? (
                  <select value={get(f.key)} onChange={(e) => set(f.key, e.target.value)}>
                    <option value="">Unknown</option>
                    <option value="yes">Yes</option>
                    <option value="no">No</option>
                  </select>
                ) : (
                  <input type={f.kind === "date" ? "date" : "number"} step={f.kind === "money" || f.kind === "percent" ? "0.01" : "1"}
                    value={get(f.key)} onChange={(e) => set(f.key, e.target.value)} />
                )}
              </label>
            ))}
            {[[advisor.counts[0], advisor.counts[1]], [advisor.counts[2], advisor.counts[3]]].map(([key, label]) => (
              <label key={key}>{label}, last 30 days
                <input type="number" min="0" step="1" value={get(key)} onChange={(e) => set(key, e.target.value)} />
              </label>
            ))}
          </div>
        </fieldset>

        <div className={s.actions}>
          <button type="submit" className={s.primary} disabled={running}>{running ? "Working…" : "Run all seven advisors"}</button>
          <button type="button" onClick={() => { setMessage(""); show(sample as unknown as Report, true); }}>Show sample report</button>
        </div>
        {message && <p role="status" className={s.message}>{message}</p>}
      </form>

      <div id="review" className={s.team}>
      {!report && <p className={s.note}>Review queue: no assessment results yet.</p>}
      {report && (
        <>
          <h3>Review queue</h3>
          {isSample && <p className={s.message}>Sample: fictional home care data run through the rules engine. It is not your data and not AI output.</p>}
          <p><b>{report.decision}</b> · data as of {report.as_of}</p>
          {report.roles.map((r) => {
            const decision = decisions[r.role_id] ?? "Awaiting approval";
            return (
              <article key={r.role_id} className={s.result} data-health={r.health}>
                <header><b>{r.advisor}</b><span>{r.priority} · {r.health} · {decision}</span></header>
                <p>{r.recommendation}</p>
                <p>{r.sector_recommendation}</p>
                <p>{r.sector_metric.label}: {r.sector_metric.value_pct === null ? "Unknown" : `${r.sector_metric.value_pct}%`} (proposed target {r.sector_metric.target_pct}%)</p>
                <p>Owner: {r.owner} · Due {r.deadline}</p>
                <p>Evidence: {r.evidence.map((x) => `${x.id} (${x.date})`).join(", ") || "None"}</p>
                {r.gaps.length + r.sector_metric.gaps.length > 0 && <p>Missing or unverified: {[...r.gaps, ...r.sector_metric.gaps].join(", ")}</p>}
                <details><summary>Figures (money in cents)</summary><pre>{JSON.stringify(r.metrics, null, 2)}</pre></details>
                <div className={s.actions}>
                  {/* Local only until the server stores decisions. */}
                  <button type="button" onClick={() => setDecisions((d) => ({ ...d, [r.role_id]: "Approved" }))}>Approve</button>
                  <button type="button" onClick={() => setDecisions((d) => ({ ...d, [r.role_id]: "Rejected" }))}>Reject</button>
                </div>
              </article>
            );
          })}
          <p className={s.note}>Approvals here are not saved and reset on reload.</p>
        </>
      )}
      </div>
    </section>
  );
}