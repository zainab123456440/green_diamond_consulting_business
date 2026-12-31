"use client";

import { FormEvent, useEffect, useState } from "react";
import s from "./marketing-dashboard.module.css";

/* ------------------------------------------------------------------
   SAMPLE DATA. Replace with responses from your own API routes.
   Never call the social platforms from the browser: tokens stay on
   the server.
------------------------------------------------------------------- */
type PlatformId = "youtube" | "tiktok" | "facebook" | "instagram";

type Platform = {
  id: PlatformId;
  name: string;
  short: string;
  color: string;
  followers: number;
  views: number;
  engagement: number; // percent
  change: number; // percent vs previous 7 days
  trend: number[]; // views in thousands, oldest first
};

const PLATFORMS: Platform[] = [
  { id: "youtube", name: "YouTube", short: "YT", color: "#e5383b", followers: 48200, views: 312400, engagement: 5.8, change: 12.4, trend: [31, 36, 42, 39, 48, 55, 61] },
  { id: "tiktok", name: "TikTok", short: "TT", color: "#0f9d9a", followers: 92700, views: 804100, engagement: 9.3, change: 24.1, trend: [72, 88, 95, 121, 117, 146, 165] },
  { id: "facebook", name: "Facebook", short: "FB", color: "#2f6fed", followers: 35600, views: 128900, engagement: 2.4, change: -3.2, trend: [21, 20, 19, 18, 19, 16, 16] },
  { id: "instagram", name: "Instagram", short: "IG", color: "#c13584", followers: 61300, views: 421700, engagement: 6.7, change: 8.9, trend: [52, 55, 58, 57, 63, 66, 71] },
];

type Post = { id: number; title: string; platforms: PlatformId[]; at: Date; approved?: boolean };

const TOP_CONTENT: { title: string; platform: PlatformId; views: number; likes: number; comments: number }[] = [
  { title: "Behind the scenes: packing day", platform: "tiktok", views: 218000, likes: 19400, comments: 642 },
  { title: "Spring collection reveal", platform: "instagram", views: 96400, likes: 7810, comments: 311 },
  { title: "How we test every product", platform: "youtube", views: 74100, likes: 4020, comments: 268 },
  { title: "Customer story: one year on", platform: "facebook", views: 28300, likes: 902, comments: 87 },
];

const byId = (id: PlatformId) => PLATFORMS.find((p) => p.id === id)!;
const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const DAY = 86_400_000;

function samplePosts(): Post[] {
  const at = (days: number, hour: number) => {
    const d = new Date(Date.now() + days * DAY);
    d.setHours(hour, 0, 0, 0);
    return d;
  };
  return [
    { id: 1, title: "Weekend offer teaser", platforms: ["instagram", "facebook"], at: at(1, 11) },
    { id: 2, title: "Unboxing short", platforms: ["tiktok", "youtube"], at: at(2, 18) },
    { id: 3, title: "Founder Q&A", platforms: ["youtube"], at: at(4, 15) },
  ];
}

function Badge({ id }: { id: PlatformId }) {
  const p = byId(id);
  return (
    <span className={s.badge} style={{ background: p.color }} title={p.name} aria-label={p.name}>
      {p.short}
    </span>
  );
}

function Chart({ series }: { series: Platform[] }) {
  const W = 640, H = 220, L = 34, B = 24, T = 10;
  const max = Math.ceil(Math.max(...series.flatMap((p) => p.trend)) / 20) * 20;
  const x = (i: number) => L + (i * (W - L - 8)) / 6;
  const y = (v: number) => T + (1 - v / max) * (H - T - B);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={s.chart} role="img" aria-label="Daily views for the last 7 days, in thousands">
      {[0, 0.5, 1].map((f) => (
        <g key={f}>
          <line x1={L} x2={W - 8} y1={y(max * f)} y2={y(max * f)} className={s.grid} />
          <text x={0} y={y(max * f) + 4} className={s.axis}>{max * f}k</text>
        </g>
      ))}
      {series.map((p) => (
        <g key={p.id}>
          <polyline fill="none" stroke={p.color} strokeWidth={2.5} strokeLinejoin="round"
            points={p.trend.map((v, i) => `${x(i)},${y(v)}`).join(" ")} />
          {p.trend.map((v, i) => (
            <circle key={i} cx={x(i)} cy={y(v)} r={3.5} fill={p.color}>
              <title>{`${p.name}: ${v}k views`}</title>
            </circle>
          ))}
        </g>
      ))}
      {["6d ago", "5d", "4d", "3d", "2d", "1d", "Today"].map((d, i) => (
        <text key={d} x={x(i)} y={H - 4} className={s.axis} textAnchor={i === 0 ? "start" : i === 6 ? "end" : "middle"}>{d}</text>
      ))}
    </svg>
  );
}

export default function MarketingDashboard() {
  const [filter, setFilter] = useState<PlatformId | "all">("all");
  // Filled after mount so server and browser render the same HTML.
  const [posts, setPosts] = useState<Post[]>([]);
  const [now, setNow] = useState<Date | null>(null);
  const [title, setTitle] = useState("");
  const [when, setWhen] = useState("");
  const [targets, setTargets] = useState<PlatformId[]>(["instagram"]);
  const [message, setMessage] = useState("");

  useEffect(() => {
    setPosts(samplePosts());
    setNow(new Date());
  }, []);

  const shown = filter === "all" ? PLATFORMS : [byId(filter)];
  const sum = (key: "followers" | "views") => shown.reduce((n, p) => n + p[key], 0);
  const weighted = (key: "engagement" | "change") =>
    shown.reduce((n, p) => n + p[key] * p.views, 0) / sum("views");

  const kpis = [
    { label: "Followers", value: compact.format(sum("followers")), note: "across selected channels" },
    { label: "Views, 7 days", value: compact.format(sum("views")), note: `${weighted("change") >= 0 ? "▲" : "▼"} ${Math.abs(weighted("change")).toFixed(1)}% vs previous week` },
    { label: "Engagement rate", value: `${weighted("engagement").toFixed(1)}%`, note: "weighted by views" },
    { label: "Scheduled posts", value: String(posts.filter((p) => filter === "all" || p.platforms.includes(filter)).length), note: "upcoming" },
  ];

  const week = now ? Array.from({ length: 7 }, (_, i) => new Date(now.getTime() + i * DAY)) : [];
  const visiblePosts = posts
    .filter((p) => filter === "all" || p.platforms.includes(filter))
    .sort((a, b) => a.at.getTime() - b.at.getTime());

  function toggle(id: PlatformId) {
    setTargets((t) => (t.includes(id) ? t.filter((x) => x !== id) : [...t, id]));
  }

  function schedule(e: FormEvent) {
    e.preventDefault();
    const at = new Date(when);
    if (!targets.length) return setMessage("Pick at least one platform.");
    if (at.getTime() <= Date.now()) return setMessage("Choose a time in the future.");
    // TODO: POST to /api/social/posts (multipart, with the media file).
    setPosts((p) => [...p, { id: Date.now(), title: title.trim(), platforms: targets, at }]);
    setTitle("");
    setWhen("");
    setMessage("Added to the calendar for approval. Nothing is published yet.");
  }

  return (
    <div className={s.page}>
      <header className={s.hero}>
        <div>
          <h1>Marketing hub</h1>
          <p>Plan, schedule and measure every channel in one place.</p>
        </div>
        <span className={s.demo}>Sample data · accounts not connected</span>
      </header>

      <nav className={s.tabs} aria-label="Filter by platform">
        {(["all", ...PLATFORMS.map((p) => p.id)] as const).map((id) => (
          <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}>
            {id === "all" ? "All channels" : byId(id).name}
          </button>
        ))}
      </nav>

      <section className={s.kpis}>
        {kpis.map((k) => (
          <article key={k.label} className={s.card}>
            <span className={s.muted}>{k.label}</span>
            <strong>{k.value}</strong>
            <small>{k.note}</small>
          </article>
        ))}
      </section>

      <section className={s.channels}>
        {PLATFORMS.map((p) => (
          <article key={p.id} className={s.card} style={{ borderTop: `4px solid ${p.color}` }}>
            <div className={s.row}>
              <Badge id={p.id} />
              <b>{p.name}</b>
              <span className={p.change >= 0 ? s.up : s.down}>{p.change >= 0 ? "▲" : "▼"} {Math.abs(p.change)}%</span>
            </div>
            <strong>{compact.format(p.followers)}</strong>
            <span className={s.muted}>followers · {compact.format(p.views)} views</span>
            {/* TODO: link to /api/social/{id}/connect to start OAuth */}
            <button type="button" className={s.ghost} disabled title="Needs OAuth setup">Connect account</button>
          </article>
        ))}
      </section>

      <div className={s.split}>
        <section className={s.card}>
          <h2>Views trend</h2>
          <div className={s.legend}>
            {shown.map((p) => (<span key={p.id}><i style={{ background: p.color }} />{p.name}</span>))}
          </div>
          <Chart series={shown} />
        </section>

        <section className={s.card}>
          <h2>Schedule a post</h2>
          <form onSubmit={schedule} className={s.form}>
            <div className={s.chips}>
              {PLATFORMS.map((p) => (
                <button key={p.id} type="button" aria-pressed={targets.includes(p.id)} onClick={() => toggle(p.id)}>
                  <Badge id={p.id} /> {p.name}
                </button>
              ))}
            </div>
            <label>Caption / title
              <textarea required rows={3} maxLength={2200} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="What are you posting?" />
            </label>
            <label>Photo or video
              <input type="file" accept="image/*,video/*" />
            </label>
            <label>Publish at (your local time)
              <input required type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
            </label>
            <button type="submit" className={s.primary}>Schedule</button>
            <p role="status" className={s.muted}>{message}</p>
          </form>
        </section>
      </div>

      <section className={s.card}>
        <h2>Next 7 days</h2>
        <div className={s.calendar}>
          {week.map((day) => (
            <div key={day.toDateString()} className={s.day}>
              <b>{day.toLocaleDateString("en", { weekday: "short", day: "numeric" })}</b>
              {visiblePosts.filter((p) => p.at.toDateString() === day.toDateString()).map((p) => (
                <div key={p.id} className={s.event} style={{ borderLeftColor: byId(p.platforms[0]).color }}>
                  <small>{p.at.toLocaleTimeString("en", { hour: "numeric", minute: "2-digit" })}</small>
                  <span>{p.title}</span>
                  {p.approved ? <small>Approved</small> : (
                    <button type="button" onClick={() => setPosts((all) => all.map((x) => (x.id === p.id ? { ...x, approved: true } : x)))}>Approve</button>
                  )}
                  <div className={s.row}>{p.platforms.map((id) => <Badge key={id} id={id} />)}</div>
                </div>
              ))}
            </div>
          ))}
        </div>
      </section>

      <section className={s.card}>
        <h2>Top content</h2>
        <div className={s.scroll}>
          <table className={s.table}>
            <thead><tr><th>Post</th><th>Views</th><th>Likes</th><th>Comments</th></tr></thead>
            <tbody>
              {TOP_CONTENT.filter((c) => filter === "all" || c.platform === filter).map((c) => (
                <tr key={c.title}>
                  <td><Badge id={c.platform} /> {c.title}</td>
                  <td>{compact.format(c.views)}</td>
                  <td>{compact.format(c.likes)}</td>
                  <td>{compact.format(c.comments)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}