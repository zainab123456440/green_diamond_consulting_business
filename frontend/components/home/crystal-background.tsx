"use client";

import { useEffect, useRef } from "react";
import styles from "./diamond-home.module.css";

const COLORS = ["#ff4f9a", "#ffbe4d", "#38d6ff", "#a78bfa", "#ffffff"];
const pick = () => COLORS[Math.floor(Math.random() * COLORS.length)];
const rand = (min: number, max: number) => min + Math.random() * (max - min);

type Crystal = { x: number; y: number; vx: number; vy: number; size: number; angle: number; spin: number; color: string };
type Shard = Crystal & { life: number };
type Ring = { x: number; y: number; r: number; life: number; color: string };

function diamond(ctx: CanvasRenderingContext2D, c: Crystal, alpha: number) {
  const s = c.size;
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(c.angle);
  ctx.strokeStyle = ctx.fillStyle = c.color;
  ctx.beginPath();
  ctx.moveTo(0, -s);
  ctx.lineTo(s * 0.65, 0);
  ctx.lineTo(0, s);
  ctx.lineTo(-s * 0.65, 0);
  ctx.closePath();
  ctx.globalAlpha = alpha * 0.18;
  ctx.fill();
  ctx.globalAlpha = alpha;
  ctx.stroke();
  // facet lines
  ctx.beginPath();
  ctx.moveTo(-s * 0.65, 0);
  ctx.lineTo(s * 0.65, 0);
  ctx.moveTo(0, -s);
  ctx.lineTo(0, s);
  ctx.globalAlpha = alpha * 0.4;
  ctx.stroke();
  ctx.restore();
}

export default function CrystalBackground() {
  const backRef = useRef<HTMLCanvasElement>(null);
  const fxRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const back = backRef.current;
    const fx = fxRef.current;
    const bg = back?.getContext("2d");
    const top = fx?.getContext("2d");
    if (!back || !fx || !bg || !top) return;

    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let width = 0;
    let height = 0;
    let crystals: Crystal[] = [];
    let shards: Shard[] = [];
    let rings: Ring[] = [];
    const mouse = { x: -999, y: -999 };
    let lastTrail = 0;
    let frame = 0;
    let previous = performance.now();

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      for (const [canvas, ctx] of [[back, bg], [fx, top]] as const) {
        canvas.width = width * dpr;
        canvas.height = height * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      const count = Math.min(80, Math.round((width * height) / 17000));
      crystals = Array.from({ length: count }, () => ({
        x: rand(0, width), y: rand(0, height),
        vx: rand(-0.18, 0.18), vy: rand(-0.3, -0.05),
        size: rand(3, 13), angle: rand(0, 6.28), spin: rand(-0.006, 0.006),
        color: pick(),
      }));
      if (still) draw(previous);
    };

    const draw = (now: number) => {
      const dt = Math.min((now - previous) / 16.7, 3);
      previous = now;
      bg.clearRect(0, 0, width, height);
      top.clearRect(0, 0, width, height);

      for (const c of crystals) {
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.angle += c.spin * dt;
        const dx = c.x - mouse.x;
        const dy = c.y - mouse.y;
        const distance = Math.hypot(dx, dy);
        if (distance < 180 && distance > 0) {
          // crystals move away from the cursor and link to it
          const push = (1 - distance / 180) * 2.2 * dt;
          c.x += (dx / distance) * push;
          c.y += (dy / distance) * push;
          bg.globalAlpha = (1 - distance / 180) * 0.55;
          bg.strokeStyle = c.color;
          bg.beginPath();
          bg.moveTo(c.x, c.y);
          bg.lineTo(mouse.x, mouse.y);
          bg.stroke();
        }
        if (c.y < -20) c.y = height + 20;
        if (c.x < -20) c.x = width + 20;
        if (c.x > width + 20) c.x = -20;
        diamond(bg, c, 0.45);
      }

      shards = shards.filter((s) => s.life > 0);
      for (const s of shards) {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vy += 0.07 * dt;
        s.angle += s.spin * dt;
        s.life -= 0.018 * dt;
        diamond(top, s, Math.max(s.life, 0));
      }

      rings = rings.filter((r) => r.life > 0);
      for (const r of rings) {
        r.r += 7 * dt;
        r.life -= 0.028 * dt;
        top.globalAlpha = Math.max(r.life, 0) * 0.8;
        top.strokeStyle = r.color;
        top.lineWidth = 2;
        top.beginPath();
        // six-sided ring, like a cut gem
        for (let i = 0; i <= 6; i++) {
          const a = (Math.PI / 3) * i;
          top.lineTo(r.x + Math.cos(a) * r.r, r.y + Math.sin(a) * r.r);
        }
        top.stroke();
        top.lineWidth = 1;
      }

      if (!still) frame = requestAnimationFrame(draw);
    };

    const shard = (x: number, y: number, speed: number, size: number, life: number): Shard => {
      const a = rand(0, 6.28);
      return { x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, size, angle: a, spin: rand(-0.15, 0.15), color: pick(), life };
    };

    const move = (e: PointerEvent) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      if (!still && e.timeStamp - lastTrail > 45) {
        lastTrail = e.timeStamp;
        shards.push(shard(e.clientX, e.clientY, rand(0.3, 1), rand(2, 5), 0.8));
      }
    };
    const leave = () => { mouse.x = mouse.y = -999; };
    const burst = (e: PointerEvent) => {
      if (still) return;
      for (let i = 0; i < 26; i++) shards.push(shard(e.clientX, e.clientY, rand(2, 8), rand(4, 12), 1));
      rings.push({ x: e.clientX, y: e.clientY, r: 6, life: 1, color: pick() });
      rings.push({ x: e.clientX, y: e.clientY, r: 0, life: 0.7, color: "#ffffff" });
    };

    resize();
    if (!still) frame = requestAnimationFrame(draw);
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerdown", burst);
    document.documentElement.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", burst);
      document.documentElement.removeEventListener("pointerleave", leave);
    };
  }, []);

  return (
    <>
      <div className={styles.aurora} aria-hidden="true"><i /><i /><i /></div>
      <canvas ref={backRef} className={styles.backCanvas} aria-hidden="true" />
      <canvas ref={fxRef} className={styles.fxCanvas} aria-hidden="true" />
    </>
  );
}