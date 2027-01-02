"use client";

import { useEffect, useState } from "react";
import s from "./executive-hero.module.css";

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

export default function ExecutiveHero() {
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
    <section className={s.hero} aria-label="Executive overview">
      <div className={s.bg} aria-hidden="true">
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

      <div className={s.inner}>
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

        <div className={s.actions}>
          <a href="#assessment" className={s.primary}>
            Start an assessment
          </a>
          <a href="#pillars" className={s.secondary}>
            Meet the seven advisors
          </a>
        </div>
      </div>
    </section>
  );
}