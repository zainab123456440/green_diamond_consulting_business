"use client";

import type { CSSProperties } from "react";
import { ADVISORS, type RoleId } from "../lib/executive";
import { PILLARS, PILLAR_COLORS } from "../lib/executive-pillars";
import s from "./executive-pillars.module.css";

const ICONS: Record<RoleId, string> = {
  leadership: "M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6-5.3-3-5.3 3 1.2-6L3.4 9.3l6-.7z",
  finance: "M4 20V11M10 20V5M16 20v-6M3 20h18M15 7l3-3 3 3",
  operations: "M12 8.5a3.5 3.5 0 100 7 3.5 3.5 0 000-7zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2",
  marketing: "M4 10v4h3l9 5V5l-9 5zM19 9a4 4 0 010 6",
  hr: "M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM3 20a6 6 0 0112 0M16 5a3 3 0 010 6M17 14a5 5 0 014 5",
  customer: "M12 20S3 15 3 9a4.5 4.5 0 019-1.5A4.5 4.5 0 0121 9c0 6-9 11-9 11z",
  compliance: "M12 3l8 3v5c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6zM8.5 12l2.5 2.5 4.5-5",
};

const Icon = ({ id }: { id: RoleId }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    <path d={ICONS[id]} />
  </svg>
);

export default function ExecutivePillars({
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
    <div className={s.page}>
      {/* ambient background layers */}
      <div className={s.bg} aria-hidden="true">
        <div className={s.gradientOrb1} />
        <div className={s.gradientOrb2} />
        <div className={s.gradientOrb3} />
        <div className={s.noise} />
        {/* floating diamond crystals */}
        <span className={`${s.crystal} ${s.c1}`} />
        <span className={`${s.crystal} ${s.c2}`} />
        <span className={`${s.crystal} ${s.c3}`} />
        <span className={`${s.crystal} ${s.c4}`} />
        <span className={`${s.crystal} ${s.c5}`} />
        <span className={`${s.crystal} ${s.c6}`} />
      </div>

      <div className={s.wrap}>
        <header className={s.hero}>
          <div className={s.heroInner}>
            <p className={s.kicker}>
              <span className={s.diamondMark} aria-hidden="true" />
              Green Diamond · Executive
            </p>
            <h1>Seven pillars. One clear view of your business.</h1>
            <p className={s.lead}>
              Choose a pillar to see what it means, what its advisor will do, and when a person must step in.
            </p>
          </div>
        </header>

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
                style={{ "--accent": PILLAR_COLORS[a.id].solid } as CSSProperties}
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
          style={{ "--accent": accent } as CSSProperties}
          aria-live="polite"
        >
          <div className={s.detailAccent} aria-hidden="true" />

          <header className={s.head}>
            <span className={s.bigIcon}>
              <Icon id={selected} />
            </span>
            <div>
              <h2>{advisor.pillar}</h2>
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
                <h3>{title}</h3>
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

          <section className={s.section}>
            <h3>What it measures</h3>
            <div className={s.chips}>
              {info.kpis.map((k) => (
                <span key={k} className={s.chip}>
                  {k}
                </span>
              ))}
            </div>
          </section>

          <section className={s.section}>
            <h3>Planned review rhythm</h3>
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

          <footer className={s.foot}>
            <span className={s.footNote}>
              Advisors draft and recommend. People decide and act.
            </span>
            <button type="button" className={s.cta} onClick={onStart}>
              Start {advisor.name}&apos;s assessment
              <span className={s.ctaArrow} aria-hidden="true">
                →
              </span>
            </button>
          </footer>
        </article>
      </div>
    </div>
  );
}