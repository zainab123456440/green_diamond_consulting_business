"use client";

import { useEffect, useState } from "react";
import { ADVISORS } from "../lib/executive";
import { PILLARS } from "../lib/executive-pillars";
import s from "./executive-sidebar.module.css";

const QUICK = [
  { hash: "#overview", label: "Overview" },
  { hash: "#assessment", label: "New assessment" },
  { hash: "#review", label: "Review queue" },
  { hash: "#plans", label: "Membership plans" },
];

const MODULES = [
  { href: "/", label: "Home" },
  { href: "/marketing", label: "Marketing" },
  { href: "/operation-one", label: "Operation One" },
];

export default function ExecutiveSidebar() {
  const [hash, setHash] = useState("#overview");

  useEffect(() => {
    const sync = () => setHash(window.location.hash || "#overview");
    sync();
    window.addEventListener("hashchange", sync);
    window.addEventListener("pillar-selected", sync);
    return () => {
      window.removeEventListener("hashchange", sync);
      window.removeEventListener("pillar-selected", sync);
    };
  }, []);

  const link = (to: string) => ({ href: to, className: s.link, "aria-current": hash === to ? ("location" as const) : undefined });

  return (
    <nav className={s.sidebar} aria-label="Executive">
      <div className={s.brand}>
        <b>Executive</b>
        <span>Green Diamond</span>
      </div>

      <p className={s.heading}>Workspace</p>
      {QUICK.map((q) => <a key={q.hash} {...link(q.hash)}>{q.label}</a>)}

      <p className={s.heading}>Seven pillars</p>
      {ADVISORS.map((a) => (
        <a key={a.id} {...link(`#pillar-${a.id}`)}>
          <i style={{ background: PILLARS[a.id].color }} />
          {a.pillar}
        </a>
      ))}

      <p className={s.heading}>Modules</p>
      {MODULES.map((m) => <a key={m.href} href={m.href} className={s.link}>{m.label}</a>)}

      <p className={s.foot}>Drafts only. A person reviews every result.</p>
    </nav>
  );
}