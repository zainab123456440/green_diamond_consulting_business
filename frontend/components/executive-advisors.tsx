"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import {
  ADVISORS,
  buildRequest,
  type AssessmentRequest,
  type FormValues,
  type Industry,
  type Language,
  type Report,
  type RoleId,
} from "../lib/executive";
import { PILLARS, PILLAR_COLORS } from "../lib/executive-pillars";
import sample from "../lib/executive-sample.json";
import s from "./executive-advisors.module.css";

/* ─────────────────────────────────────────────
   Types
───────────────────────────────────────────── */
type Decision = "Awaiting approval" | "Approved" | "Rejected";

/* ─────────────────────────────────────────────
   Hero – rotating headlines + taglines
───────────────────────────────────────────── */
const HEADLINES = [
  "Seven pillars. One clear view.",
  "Advisors draft. You decide.",
  "Business health, measured properly.",
  "From numbers to next actions.",
  "Clarity before every decision.",
];

const TAGLINES = [
  "Each pillar has a dedicated advisor that prepares drafts from your numbers.",
  "Nothing is published, paid, or changed until a person approves it.",
  "Missing data is stated clearly — never invented.",
  "Leadership, finance, operations, marketing, people, clients, and risk.",
  "Review, edit, approve. The system stays in draft mode by design.",
];

function ExecutiveHero() {
  const [headlineIndex, setHeadlineIndex] = useState(0);
  const [taglineIndex, setTaglineIndex] = useState(0);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const id = setInterval(() => {
      setVisible(false);
      setTimeout(() => {
        setHeadlineIndex((i) => (i + 1) % HEADLINES.length);
        setTaglineIndex((i) => (i + 1) % TAGLINES.length);
        setVisible(true);
      }, 320);
    }, 4200);
    return () => clearInterval(id);
  }, []);

  return (
    <section className={s.hero} aria-label="Overview">
      <div className={s.heroBg} aria-hidden="true">
        <div className={s.orb1} />
        <div className={s.orb2} />
        <div className={s.orb3} />
        <div className={s.noise} />
        <span className={`${s.crystal} ${s.c1}`} />
        <span className={`${s.crystal} ${s.c2}`} />
        <span className={`${s.crystal} ${s.c3}`} />
        <span className={`${s.crystal} ${s.c4}`} />
        <span className={`${s.crystal} ${s.c5}`} />
      </div>

      <div className={s.heroInner}>
        <p className={s.kicker}>
          <span className={s.diamond} aria-hidden="true" />
          Green Diamond
        </p>

        <h1 className={`${s.headline} ${visible ? s.in : s.out}`}>
          {HEADLINES[headlineIndex]}
        </h1>

        <p className={`${s.tagline} ${visible ? s.in : s.out}`}>
          {TAGLINES[taglineIndex]}
        </p>

        <div className={s.heroActions}>
          <a href="#assessment" className={s.btnPrimary}>
            Start an assessment
          </a>
          <a href="#pillars" className={s.btnSecondary}>
            Meet the seven advisors
          </a>
        </div>
      </div>
    </section>
  );
}

/* ─────────────────────────────────────────────
   Icons for pillars
───────────────────────────────────────────── */
const ICONS: Record<RoleId, string> = {
  leadership: "M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6-5.3-3-5.3 3 1.2-6L3.4 9.3l6-.7z",
  finance: "M4 20V11M10 20V5M16 20v-6M3 20h18M15 7l3-3 3 3",
  operations:
    "M12 8.5a3.5 3.5 0 100 7 3.5 3.5 0 000-7zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2",
  marketing: "M4 10v4h3l9 5V5l-9 5zM19 9a4 4 0 010 6",
  hr: "M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM3 20a6 6 0 0112 0M16 5a3 3 0 010 6M17 14a5 5 0 014 5",
  customer: "M12 20S3 15 3 9a4.5 4.5 0 019-1.5A4.5 4.5 0 0121 9c0 6-9 11-9 11z",
  compliance:
    "M12 3l8 3v5c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6zM8.5 12l2.5 2.5 4.5-5",
};

function Icon({ id }: { id: RoleId }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={ICONS[id]} />
    </svg>
  );
}

/* ─────────────────────────────────────────────
   Pillars selector + detail
───────────────────────────────────────────── */
function ExecutivePillars({
  selected,
  onSelect,
  onStart,
}: {
  selected: RoleId;
  onSelect: (id: RoleId) => void;
  onStart: () => void;
}) {
  const advisor = ADVISORS.find((a) => a.id === selected)!;
  const info = PILLARS[selected];
  const accent = PILLAR_COLORS[selected].solid;

  return (
    <div id="pillars" className={s.pillarsSection}>
      <div className={s.sectionHeader}>
        <p className={s.sectionKicker}>The seven advisors</p>
        <h2>Choose a pillar</h2>
        <p className={s.sectionLead}>
          Select an advisor to see what it covers and start an assessment.
        </p>
      </div>

      <div className={s.pillars} role="listbox" aria-label="Executive pillars">
        {ADVISORS.map((a, i) => {
          const isActive = a.id === selected;
          return (
            <button
              key={a.id}
              type="button"
              role="option"
              aria-selected={isActive}
              className={`${s.pillar} ${isActive ? s.pillarActive : ""}`}
              style={{ "--accent": PILLAR_COLORS[a.id].solid } as React.CSSProperties}
              onClick={() => onSelect(a.id)}
            >
              <span className={s.pillarGlow} aria-hidden="true" />
              <span className={s.number}>0{i + 1}</span>
              <span className={s.iconWrap}>
                <span className={s.icon}>
                  <Icon id={a.id} />
                </span>
              </span>
              <b className={s.pillarTitle}>{a.pillar}</b>
              <small className={s.pillarName}>{a.name}</small>
            </button>
          );
        })}
      </div>

      <article
        className={s.detail}
        style={{ "--accent": accent } as React.CSSProperties}
        aria-live="polite"
      >
        <div className={s.detailAccent} aria-hidden="true" />

        <header className={s.detailHead}>
          <span className={s.bigIcon}>
            <Icon id={selected} />
          </span>
          <div>
            <h3>{advisor.pillar}</h3>
            <p>
              {advisor.name} · {info.title} · Reviewed by your {info.owner}
            </p>
          </div>
        </header>

        <p className={s.definition}>{info.definition}</p>

        <div className={s.columns}>
          {(
            [
              ["What this pillar will do", info.duties],
              ["What you receive", info.deliverables],
              ["When a person steps in", info.escalation],
            ] as const
          ).map(([title, items]) => (
            <section key={title} className={s.block}>
              <h4>{title}</h4>
              <ul>
                {items.map((x) => (
                  <li key={x}>
                    <span className={s.diamondBullet} aria-hidden="true" />
                    {x}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <section className={s.sectionBlock}>
          <h4>What it measures</h4>
          <div className={s.chips}>
            {info.kpis.map((k) => (
              <span key={k} className={s.chip}>
                {k}
              </span>
            ))}
          </div>
        </section>

        <section className={s.sectionBlock}>
          <h4>Planned review rhythm</h4>
          <ol className={s.rhythm}>
            {info.rhythm.map(([when, what]) => (
              <li key={when}>
                <b>{when}</b>
                <span>{what}</span>
              </li>
            ))}
          </ol>
          <p className={s.note}>Scheduled reviews are not switched on yet.</p>
        </section>

        <footer className={s.detailFoot}>
          <span>Advisors draft and recommend. People decide and act.</span>
          <button type="button" className={s.cta} onClick={onStart}>
            Start {advisor.name}&apos;s assessment →
          </button>
        </footer>
      </article>
    </div>
  );
}

/* ─────────────────────────────────────────────
   Main component
───────────────────────────────────────────── */
export default function ExecutiveAdvisors({
  onRun,
}: {
  onRun?: (request: AssessmentRequest) => Promise<Report>;
}) {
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

  const set = (key: string, value: string) =>
    setValues((v) => ({ ...v, [`${selected}.${key}`]: value }));
  const get = (key: string) => values[`${selected}.${key}`] ?? "";

  function show(next: Report, fromSample: boolean) {
    setReport(next);
    setIsSample(fromSample);
    setDecisions({});
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setMessage("");
    setReport(null);
    setRunning(true);
    try {
      const request = buildRequest(
        values,
        industry,
        language,
        asOf,
        "fictional-preview"
      );
      if (!onRun) {
        setMessage(
          "Inputs are valid. The assessment server is not connected yet, so nothing was run."
        );
      } else {
        show(await onRun(request), false);
      }
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "The assessment failed.");
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className={s.page}>
      {/* 1. Hero */}
      <ExecutiveHero />

      {/* 2. Pillars */}
      <div className={s.content}>
        <ExecutivePillars
          selected={selected}
          onSelect={setSelected}
          onStart={() =>
            formRef.current?.scrollIntoView({ behavior: "smooth" })
          }
        />

        {/* 3. Assessment form */}
        <form
          id="assessment"
          ref={formRef}
          onSubmit={submit}
          className={s.form}
        >
          <div className={s.formHeader}>
            <div>
              <p className={s.formKicker}>New assessment</p>
              <h3>Assessment inputs</h3>
            </div>
            <p className={s.note}>
              Use made-up data only. Pick a pillar above to fill in its figures.
            </p>
          </div>

          <div className={s.grid}>
            <label>
              Industry
              <select
                value={industry}
                onChange={(e) => setIndustry(e.target.value as Industry)}
              >
                <option value="home_care">Home care</option>
                <option value="construction">Construction</option>
                <option value="hospitality">Hospitality</option>
                <option value="consulting">Consulting</option>
              </select>
            </label>
            <label>
              Data date
              <input
                type="date"
                required
                value={asOf}
                onChange={(e) => setAsOf(e.target.value)}
              />
            </label>
            <label>
              Recommendation language
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as Language)}
              >
                <option value="en">English</option>
                <option value="es">Español</option>
              </select>
            </label>
          </div>

          <fieldset key={selected} className={s.fieldset}>
            <legend>
              <span className={s.legendMark} aria-hidden="true" />
              {advisor.name}: {advisor.pillar}
            </legend>
            <div className={s.grid}>
              {advisor.fields.map((f) => (
                <label key={f.key}>
                  {f.label}
                  {f.kind === "boolean" ? (
                    <select
                      value={get(f.key)}
                      onChange={(e) => set(f.key, e.target.value)}
                    >
                      <option value="">Unknown</option>
                      <option value="yes">Yes</option>
                      <option value="no">No</option>
                    </select>
                  ) : (
                    <input
                      type={f.kind === "date" ? "date" : "number"}
                      step={
                        f.kind === "money" || f.kind === "percent" ? "0.01" : "1"
                      }
                      value={get(f.key)}
                      onChange={(e) => set(f.key, e.target.value)}
                    />
                  )}
                </label>
              ))}
              {[
                [advisor.counts[0], advisor.counts[1]],
                [advisor.counts[2], advisor.counts[3]],
              ].map(([key, label]) => (
                <label key={key}>
                  {label}, last 30 days
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={get(key)}
                    onChange={(e) => set(key, e.target.value)}
                  />
                </label>
              ))}
            </div>
          </fieldset>

          <div className={s.actions}>
            <button type="submit" className={s.primary} disabled={running}>
              {running ? "Working…" : "Run all seven advisors"}
            </button>
            <button
              type="button"
              className={s.secondary}
              onClick={() => {
                setMessage("");
                show(sample as unknown as Report, true);
              }}
            >
              Show sample report
            </button>
          </div>

          {message && (
            <p role="status" className={s.message}>
              {message}
            </p>
          )}
        </form>

        {/* 4. Review queue */}
        <div id="review" className={s.review}>
          {!report && (
            <p className={s.empty}>Review queue: no assessment results yet.</p>
          )}

          {report && (
            <>
              <div className={s.reviewHeader}>
                <div>
                  <p className={s.formKicker}>Review queue</p>
                  <h3>Advisor recommendations</h3>
                </div>
                <p className={s.meta}>
                  <b>{report.decision}</b> · data as of {report.as_of}
                </p>
              </div>

              {isSample && (
                <p className={s.message}>
                  Sample: fictional home care data. It is not your data and not
                  AI output.
                </p>
              )}

              <div className={s.results}>
                {report.roles.map((r) => {
                  const decision = decisions[r.role_id] ?? "Awaiting approval";
                  return (
                    <article
                      key={r.role_id}
                      className={s.result}
                      data-health={r.health}
                      data-decision={decision}
                    >
                      <header className={s.resultHead}>
                        <div>
                          <b>{r.advisor}</b>
                          <span className={s.rolePillar}>{r.role_id}</span>
                        </div>
                        <div className={s.badges}>
                          <span className={s.badge}>{r.priority}</span>
                          <span className={s.badge} data-health={r.health}>
                            {r.health}
                          </span>
                          <span className={s.badge} data-decision={decision}>
                            {decision}
                          </span>
                        </div>
                      </header>

                      <p className={s.rec}>{r.recommendation}</p>
                      <p className={s.sector}>{r.sector_recommendation}</p>

                      <div className={s.metricRow}>
                        <span>
                          {r.sector_metric.label}:{" "}
                          {r.sector_metric.value_pct === null
                            ? "Unknown"
                            : `${r.sector_metric.value_pct}%`}
                        </span>
                        <span className={s.target}>
                          Target {r.sector_metric.target_pct}%
                        </span>
                      </div>

                      <p className={s.owner}>
                        Owner: {r.owner} · Due {r.deadline}
                      </p>

                      <p className={s.evidence}>
                        Evidence:{" "}
                        {r.evidence.map((x) => `${x.id} (${x.date})`).join(", ") ||
                          "None"}
                      </p>

                      {r.gaps.length + r.sector_metric.gaps.length > 0 && (
                        <p className={s.gaps}>
                          Missing or unverified:{" "}
                          {[...r.gaps, ...r.sector_metric.gaps].join(", ")}
                        </p>
                      )}

                      <details className={s.details}>
                        <summary>Figures (money in cents)</summary>
                        <pre>{JSON.stringify(r.metrics, null, 2)}</pre>
                      </details>

                      <div className={s.actions}>
                        <button
                          type="button"
                          className={s.approve}
                          onClick={() =>
                            setDecisions((d) => ({
                              ...d,
                              [r.role_id]: "Approved",
                            }))
                          }
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          className={s.reject}
                          onClick={() =>
                            setDecisions((d) => ({
                              ...d,
                              [r.role_id]: "Rejected",
                            }))
                          }
                        >
                          Reject
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>

              <p className={s.note}>
                Approvals here are not saved and reset on reload.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}