"use client";

import type { CSSProperties } from "react";
import { ADVISORS, type RoleId } from "../lib/executive";
import { PILLARS } from "../lib/executive-pillars";
import s from "./executive-pillars.module.css";

const ICONS: Record<RoleId, string> = {
  leadership: "M12 3l2.6 5.6 6 .7-4.5 4.100 1.2 6-5.3-3-5.300 3 1.200-6L3.400 9.300l6-.700z",
  finance: "M4 20V11M10 20V5M16 20v-6M3 20h18M15 7l3-3 3 3",
  operations: "M12 8.500a3.500 3.500 0 100 7 3.500 3.500 0 000-7zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2",
  marketing: "M4 10v4h3l9 5V5l-9 5zM19 9a4 4 0 010 6M8 14l1 6h3",
  hr: "M9 11a3.500 3.500 0 100-7 3.500 3.500 0 000 7zM3 20a6 6 0 0112 0M16 5a3 3 0 010 6M17 14a5 5 0 014 5",
  customer: "M12 20S3 15 3 9a4.500 4.500 0 019-1.500A4.500 4.500 0 0121 9c0 6-9 11-9 11z",
  compliance: "M12 3l8 3v5c0 5-3.500 8.500-8 10-4.500-1.500-8-5-8-10V6zM8.500 12l2.500 2.500 4.500-5",
};

const Icon = ({ id }: { id: RoleId }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.700" strokeLinecap="round" strokeLinejoin="round">
    <path d={ICONS[id]} />
  </svg>
);

const tint = (color: string, index = 0) => ({ "--accent": color, "--i": index }) as CSSProperties;

export default function ExecutivePillars({ selected, onSelect, onStart }: { selected: RoleId; onSelect: (id: RoleId) => void; onStart: () => void }) {
  const advisor = ADVISORS.find((a) => a.id === selected)!;
  const info = PILLARS[selected];

  return (
    <div className={s.wrap}>
      <div className={s.hero}>
        <p className={s.kicker}>Green Diamond Executive Layer</p>
        <h2>Seven pillars. One clear view of your business.</h2>
        <p>Choose a pillar to see what it means, what its advisor will do and when a person must step in.</p>
      </div>

      <div className={s.pillars}>
        {ADVISORS.map((a, i) => (
          <button key={a.id} type="button" className={s.pillar} style={tint(PILLARS[a.id].color, i)}
            aria-pressed={a.id === selected} aria-controls="pillar-detail" onClick={() => onSelect(a.id)}>
            <span className={s.number}>0{i + 1}</span>
            <span className={s.icon}><Icon id={a.id} /></span>
            <b>{a.pillar}</b>
            <small>{a.name}</small>
          </button>
        ))}
      </div>

      {/* The key restarts the entrance animation for each pillar. */}
      <article id="pillar-detail" key={selected} className={s.detail} style={tint(info.color)} aria-live="polite">
        <header className={s.head}>
          <span className={s.bigIcon}><Icon id={selected} /></span>
          <div>
            <h3>{advisor.pillar}</h3>
            <p>{advisor.name} · {info.title} · Reviewed by your {info.owner}</p>
          </div>
        </header>

        <p className={s.definition}>{info.definition}</p>

        <div className={s.columns}>
          {([["What this pillar will do", info.duties], ["What you receive", info.deliverables], ["When a person steps in", info.escalation]] as const).map(([title, items], i) => (
            <section key={title} className={s.block} style={{ "--i": i } as CSSProperties}>
              <h4>{title}</h4>
              <ul>{items.map((x) => <li key={x}>{x}</li>)}</ul>
            </section>
          ))}
        </div>

        <section>
          <h4>What it measures</h4>
          <div className={s.chips}>{info.kpis.map((k, i) => <span key={k} style={{ "--i": i } as CSSProperties}>{k}</span>)}</div>
        </section>

        <section>
          <h4>Planned review rhythm</h4>
          <ol className={s.rhythm}>
            {info.rhythm.map(([when, what]) => <li key={when}><b>{when}</b><span>{what}</span></li>)}
          </ol>
          <p className={s.small}>Scheduled reviews are not switched on yet.</p>
        </section>

        <footer className={s.foot}>
          <span>Advisors draft and recommend. People decide and act.</span>
          <button type="button" onClick={onStart}>Start {advisor.name}&apos;s assessment →</button>
        </footer>
      </article>
    </div>
  );
}