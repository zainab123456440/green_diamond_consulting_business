"use client";

import { Oswald } from "next/font/google";
import Link from "next/link";
import { useEffect, useState, type CSSProperties, type PointerEvent } from "react";
import CrystalBackground from "./crystal-background";
import styles from "./diamond-home.module.css";

// Edit your headlines, ticker words and card text here.
const headlineFont = Oswald({ subsets: ["latin"], weight: "700" });

// "text" shows on computers and tablets, "short" shows on phones. Both stay on one line.
const HEADLINES = [
  { text: "All your work, beautifully united in one place.", short: "Your work, in one place.", color: "#a78bfa" },
  { text: "Market your brand with brilliance and impact.", short: "Market with brilliance.", color: "#ff4f9a" },
  { text: "Lead your business with clarity and confidence.", short: "Lead with clarity.", color: "#3dffc0" },
  { text: "Run every operation with precision and ease.", short: "Operate with precision.", color: "#38d6ff" },
];

const TICKER_ONE = ["Marketing", "Executive", "Operation One", "One unified platform"];
const TICKER_TWO = ["Clarity", "Precision", "Growth", "Brilliance", "Focus"];

const THEMES = [
  {
    match: /market/i,
    name: "Marketing",
    text: "Campaigns, audience and growth, with everything your marketing needs.",
    a: "#ff4f9a",
    b: "#ff8a5c",
    from: "color-mix(in srgb, #ff4f9a 22%, #100f2b)",
    to: "color-mix(in srgb, #ff8a5c 10%, #0a0a1c)",
  },
  {
    match: /exec/i,
    name: "Executive",
    text: "The big picture for leaders: direction, priorities and decisions.",
    a: "#3dffc0",
    b: "#22d3ee",
    from: "#0b7a60",
    to: "#063b3d",
  },
  {
    match: /oper/i,
    name: "Operation One",
    text: "Day-to-day work, processes and delivery in one organised space.",
    a: "#38d6ff",
    b: "#6366f1",
    from: "color-mix(in srgb, #38d6ff 22%, #100f2b)",
    to: "color-mix(in srgb, #6366f1 10%, #0a0a1c)",
  },
];

function Headline() {
  const [index, setIndex] = useState(0);
  const [length, setLength] = useState(0);
  const [deleting, setDeleting] = useState(false);
  const [phone, setPhone] = useState(false);
  const { color } = HEADLINES[index];
  const text = phone ? HEADLINES[index].short : HEADLINES[index].text;

  useEffect(() => {
    const query = window.matchMedia("(max-width: 700px)");
    const update = () => setPhone(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setLength(text.length);
      return;
    }
    const full = !deleting && length >= text.length;
    const empty = deleting && length === 0;
    const timer = setTimeout(() => {
      if (full) setDeleting(true);
      else if (empty) {
        setDeleting(false);
        setIndex((i) => (i + 1) % HEADLINES.length);
      } else setLength((n) => Math.min(n, text.length) + (deleting ? -1 : 1));
    }, full ? 2500 : deleting ? 22 : 60);
    return () => clearTimeout(timer);
  }, [length, deleting, text]);

  return (
    <h1 className={`${styles.title} ${headlineFont.className}`} aria-label={HEADLINES[0].text}>
      <span aria-hidden="true" className={styles.line}>
        <span className={styles.typed} style={{ "--a": color } as CSSProperties}>{text.slice(0, length)}</span>
        <span className={styles.caret} />
        {/* the untyped letters stay invisible, so the sentence never shifts while typing */}
        <span className={styles.rest}>{text.slice(length)}</span>
      </span>
    </h1>
  );
}

function Ticker({ words, reverse = false }: { words: string[]; reverse?: boolean }) {
  const row = [...words, ...words, ...words];
  return (
    <div className={styles.ticker} aria-hidden="true">
      <div className={`${styles.track} ${reverse ? styles.reverse : ""}`}>
        {[0, 1].map((copy) => (
          <div key={copy} className={styles.group}>
            {row.map((word, i) => (
              <span key={i}>{word}<b>◆</b></span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function tilt(e: PointerEvent<HTMLAnchorElement>) {
  if (e.pointerType !== "mouse") return;
  const el = e.currentTarget;
  const box = el.getBoundingClientRect();
  const x = (e.clientX - box.left) / box.width;
  const y = (e.clientY - box.top) / box.height;
  el.style.setProperty("--x", `${x * 100}%`);
  el.style.setProperty("--y", `${y * 100}%`);
  el.style.setProperty("--rx", `${(0.5 - y) * 10}deg`);
  el.style.setProperty("--ry", `${(x - 0.5) * 10}deg`);
}

function reset(e: PointerEvent<HTMLAnchorElement>) {
  e.currentTarget.style.setProperty("--rx", "0deg");
  e.currentTarget.style.setProperty("--ry", "0deg");
}

export default function DiamondHome({ productIds }: { productIds: readonly string[] }) {
  return (
    <main className={styles.page}>
      <CrystalBackground />
      <div className={styles.content}>
        <header className={styles.hero}>
          <div className={styles.brand}>
            <span className={styles.mark} aria-hidden="true"><span>GD</span></span>
            Green Diamond
          </div>
          <Headline />
          <p className={styles.lede}>
            Marketing, Executive and Operation One, each with its own overview and navigation.
          </p>
          <a className={styles.cta} href="#products">Explore modules →</a>
        </header>

        <Ticker words={TICKER_ONE} />

        <section id="products" className={styles.modules} aria-labelledby="products-heading">
          <p className={styles.eyebrow}>Product modules</p>
          <h2 id="products-heading">Choose a product module</h2>
          <div className={styles.grid}>
            {productIds.map((id, i) => {
              const theme = THEMES.find((t) => t.match.test(id)) ?? THEMES[i % THEMES.length];
              return (
                <Link
                  key={id}
                  href={`/${id}`}
                  className={styles.card}
                  style={{ "--a": theme.a, "--b": theme.b, "--from": theme.from, "--to": theme.to, "--delay": `${i * 0.12}s` } as CSSProperties}
                  onPointerMove={tilt}
                  onPointerLeave={reset}
                >
                  <span className={styles.gem} aria-hidden="true"><i /></span>
                  <span className={styles.number}>Module {i + 1}</span>
                  <h3>{theme.name}</h3>
                  <p>{theme.text}</p>
                  <span className={styles.open}>Open module <em>→</em></span>
                </Link>
              );
            })}
          </div>
        </section>

        <Ticker words={TICKER_TWO} reverse />
      </div>
    </main>
  );
}