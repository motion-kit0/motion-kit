import React, { useEffect, useState } from "react";
import {
  AbsoluteFill,
  CalculateMetadataFunction,
  Easing,
  Html5Audio,
  Sequence,
  continueRender,
  delayRender,
  interpolate,
  random,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { getInfo as fraunces } from "@remotion/google-fonts/Fraunces";
import { getInfo as instrumentSerif } from "@remotion/google-fonts/InstrumentSerif";
import { getInfo as jetbrainsMono } from "@remotion/google-fonts/JetBrainsMono";
import { clamp } from "../components/kit";
import { Lang, langOf, lineFor, lineUnits, measureEm, splitWords, trackFor, upper, withFonts } from "../lang";

// Editorial word animation: short lines, one scene each, in a magazine style.
// Lead words in a fine serif italic, one big key word, and a different move per scene:
//   orbit  - the words ride a curved, turning band; the newest comes in sharp, older ones blur away
//   ribbon - lead words float in, the key word lands big, a shaded ribbon draws itself around it
//   type   - lead words are typed with a block cursor, the key word is wiped open from under a block
//   count  - a glowing number counts up with a meter under it, then glitches out
//   stack  - three lines leaning down to the right: small sans pops in, big bold rises, serif italic slides in with motion blur
//   drop   - centred lines drop in one by one and bounce to rest, a dashed corner guide draws itself beside them
//   chrome - a short bold line pops in, the key word lands in glossy chrome italic with sparks
export type EditorialKind = "orbit" | "ribbon" | "type" | "count" | "stack" | "drop" | "chrome";
export type EditorialBackground = "auto" | "paper" | "dark" | "transparent";

export type EditorialBeat = {
  text: string; // mark the key word with *stars*: "behind my *head?*"; without stars the last word is the key word
  kind?: EditorialKind; // chosen automatically when left out (a number makes it "count")
  background?: EditorialBackground; // overrides the animation's background for this scene
  note?: string; // small mono line under the key word (type) or above the meter (count)
  seconds?: number; // scene length; worked out from the text when left out
};

export type EditorialWordsProps = {
  text?: string; // one scene per line ("\n"); same *star* rule as beats
  beats?: EditorialBeat[]; // instead of text, for full control
  background?: EditorialBackground; // auto = paper for ribbon and type, warm dark for the rest (default)
  accent?: string; // ribbon, cursor and wipe colour (copper)
  chrome?: string; // colour of the chrome key word (deep red)
  glow?: string; // colour of the counting number (amber)
  safeZone?: boolean; // vertical video: keep text clear of the Reels/Shorts buttons and caption (true)
  sfx?: boolean; // built-in sound effects (true)
  sfxVolume?: number; // 0-1 (0.6); lower it over a talking video
};

const FPS = 30;
const EXIT = 8;
const PAPER_INK = "#16120e";
const DARK_INK = "#f6efe4";

// ---------- fonts that only this animation uses (real italics and a mono), loaded before the first frame ----------
type Meta = { fontFamily: string; fonts: Partial<Record<string, Record<string, Record<string, string>>>>; unicodeRanges: Record<string, string> };
const EXTRA: Array<{ m: () => unknown; style: "normal" | "italic"; weights: string[] }> = [
  { m: instrumentSerif, style: "italic", weights: ["400"] },
  { m: fraunces, style: "italic", weights: ["600", "800"] },
  { m: jetbrainsMono, style: "normal", weights: ["500", "800"] },
];
let extraReady: Promise<void> | null = null;
const loadExtra = () => {
  if (extraReady) return extraReady;
  const jobs: Promise<unknown>[] = [];
  for (const { m, style, weights } of EXTRA) {
    const meta = m() as Meta;
    for (const w of weights) {
      for (const [subset, url] of Object.entries(meta.fonts[style]?.[w] ?? {})) {
        const face = new FontFace(meta.fontFamily, `url(${url}) format("woff2")`, { weight: w, style, unicodeRange: meta.unicodeRanges[subset] });
        (document.fonts as unknown as { add: (f: FontFace) => void }).add(face);
        jobs.push(face.load());
      }
    }
  }
  extraReady = Promise.all(jobs).then(() => undefined);
  return extraReady;
};
const LEAD_SERIF = `"${instrumentSerif().fontFamily}"`;
const BIG_SERIF = `"${fraunces().fontFamily}"`;
const MONO = `"${jetbrainsMono().fontFamily}", ui-monospace, monospace`;

// ---------- reading the scenes ----------
type Beat = { kind: EditorialKind; lead: string[]; big: string; after: string[]; bg: Exclude<EditorialBackground, "auto">; note?: string; frames: number; L: Lang; raw: string };
const DIGIT = /[\p{Nd}]/u;
const AUTO_KINDS: EditorialKind[] = ["ribbon", "stack", "chrome", "type", "drop", "orbit"];

const parseBeat = (b: EditorialBeat, i: number, bgProp: EditorialBackground, auto: number): Beat => {
  const clean = b.text.replace(/\*/g, "").trim();
  const L = langOf(clean);
  const kind = b.kind ?? (DIGIT.test(clean) ? "count" : i === 0 ? "orbit" : AUTO_KINDS[auto % AUTO_KINDS.length]);
  const star = b.text.match(/\*([^*]+)\*/);
  const words = splitWords(clean, L);
  let lead: string[];
  let big: string;
  let after: string[];
  if (star) {
    const [pre, post] = [b.text.slice(0, star.index).replace(/\*/g, ""), b.text.slice((star.index ?? 0) + star[0].length).replace(/\*/g, "")];
    lead = splitWords(pre.trim(), L);
    big = star[1].trim();
    after = splitWords(post.trim(), L);
  } else {
    lead = words.slice(0, -1);
    big = words[words.length - 1] ?? clean;
    after = [];
  }
  const want = b.background ?? bgProp;
  const bg = want !== "auto" ? want : kind === "ribbon" || kind === "type" ? "paper" : "dark";
  const units = lineUnits(lead.join(L.spaceless ? "" : " "), L).length;
  const natural = {
    orbit: 10 + words.length * 6 + 20,
    ribbon: 6 + lead.length * 5 + 12 + 26,
    type: 4 + Math.min(22, units) + 5 + 12 + 26,
    count: 24 + 26,
    stack: 4 + lead.length * 2 + 18 + 30,
    drop: 4 + 3 * 7 + 34,
    chrome: 4 + lead.length * 3 + 16 + (after.length ? 8 : 0) + 28,
  }[kind];
  const frames = Math.max(24, Math.round(b.seconds ? b.seconds * FPS : natural + EXIT));
  return { kind, lead, big, after, bg, note: b.note, frames, L, raw: clean };
};

const beatsOf = (p: EditorialWordsProps): Beat[] => {
  const list: EditorialBeat[] = p.beats?.length ? p.beats : (p.text ?? "").split("\n").filter((l) => l.trim()).map((t) => ({ text: t }));
  let auto = 0;
  return list.map((b, i) => {
    const counted = !b.kind && i > 0 && !DIGIT.test(b.text);
    const beat = parseBeat(b, i, p.background ?? "auto", auto);
    if (counted) auto++;
    return beat;
  });
};

export const editorialWordsSeconds = (p: Record<string, unknown>) => beatsOf(p as EditorialWordsProps).reduce((a, b) => a + b.frames, 0) / FPS;
export const calculateEditorialWordsMetadata: CalculateMetadataFunction<EditorialWordsProps> = ({ props }) => ({
  durationInFrames: Math.max(30, Math.round(editorialWordsSeconds(props as Record<string, unknown>) * FPS)),
});

// ---------- small shared pieces ----------
const ease = Easing.out(Easing.cubic);
const prog = (f: number, a: number, len: number, e = ease) => interpolate(f, [a, a + len], [0, 1], { ...clamp, easing: e });

// a word that rises out of a blur
const Rise: React.FC<{ p: number; children: React.ReactNode; style?: React.CSSProperties; lift?: number; tilt?: number }> = ({ p, children, style, lift = 0.45, tilt = 0 }) => (
  <span
    style={{
      display: "inline-block",
      whiteSpace: "pre",
      opacity: p,
      transform: `translateY(${(1 - p) * lift}em) rotate(${(1 - p) * tilt}deg) scale(${0.9 + p * 0.1})`,
      filter: p < 0.999 ? `blur(${(1 - p) * 0.14}em)` : undefined,
      ...style,
    }}
  >
    {children}
  </span>
);

const Corners: React.FC<{ w: number; h: number; color: string; p: number; size: number }> = ({ w, h, color, p, size }) => {
  const s = 1 + (1 - p) * 0.35;
  const arm = size;
  const t = Math.max(2, size * 0.14);
  const c = (x: number, y: number, rot: number) => (
    <div style={{ position: "absolute", left: x, top: y, width: arm, height: arm, borderLeft: `${t}px solid ${color}`, borderTop: `${t}px solid ${color}`, transform: `rotate(${rot}deg)`, transformOrigin: "0 0" }} />
  );
  return (
    <div style={{ position: "absolute", left: "50%", top: "50%", width: w, height: h, transform: `translate(-50%,-50%) scale(${s})`, opacity: p }}>
      {c(0, 0, 0)}
      {c(w, 0, 90)}
      {c(w, h, 180)}
      {c(0, h, 270)}
    </div>
  );
};

const Backdrop: React.FC<{ bg: Beat["bg"]; glow: string }> = ({ bg, glow }) => {
  const frame = useCurrentFrame();
  if (bg === "transparent") return null;
  if (bg === "paper")
    return (
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 80% 70% at 50% 42%, #f6f1e8 0%, #ece4d6 60%, #ddd2bf 100%)" }}>
      </AbsoluteFill>
    );
  const y = 40 + Math.sin(frame / 20) * 3;
  return (
    <AbsoluteFill style={{ background: "#0b0705" }}>
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 70% 50% at 50% ${y}%, ${glow}33 0%, #3a1d0b55 40%, transparent 75%)` }} />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, transparent 50%, rgba(0,0,0,0.7) 100%)" }} />
    </AbsoluteFill>
  );
};

type Ctx = { b: Beat; frame: number; dur: number; width: number; height: number; u: number; box: number; ink: string; accent: string; glow: string; chrome: string; fps: number };

const latin = (L: Lang) => L.script === "latin";
const leadFamily = (L: Lang) => (latin(L) ? `${LEAD_SERIF}, ${L.serif}` : L.serif);
const leadStyle = (L: Lang): React.CSSProperties => ({ fontFamily: leadFamily(L), fontStyle: latin(L) ? "italic" : "normal", fontWeight: 400, direction: L.dir });
const bigFamily = (L: Lang) => (latin(L) ? `${BIG_SERIF}, ${L.display}` : L.display);
const bigStyle = (L: Lang): React.CSSProperties => ({ fontFamily: bigFamily(L), fontStyle: latin(L) ? "italic" : "normal", fontWeight: latin(L) ? 800 : 900, direction: L.dir });
const sep = (L: Lang) => (L.spaceless ? "" : " ");
const fit = (text: string, family: string, weight: number, target: number, min: number, max: number, extra = 0) =>
  Math.max(min, Math.min(max, target / Math.max(0.3, measureEm(text, family, weight) + extra)));

// ---------- orbit: the words ride a tilted ring around the subject's head ----------
// They come out from behind on the right, cross the front, turn away on the left and pass behind, small and dim.
// Everything is in em of the word size so the sound cues can use the same track.
const ORBIT_TILT = 0.3; // radians the ring leans back; the near side rides higher, like a halo seen from below
const orbitTrack = (b: Beat) => {
  const { L } = b;
  const words = [...b.lead, b.big, ...b.after];
  const keyAt = b.lead.length;
  const em = (w: string, i: number) => (i === keyAt ? measureEm(w, leadFamily(L), 400) * 1.25 : measureEm(w, L.sans, 700));
  const widths = words.map(em);
  const longest = Math.max(...widths, 1);
  const R = Math.max(4.0, longest * 1.0); // ring radius in em
  const gap = L.spaceless ? 0.15 : 0.48;
  const centers: number[] = [];
  let acc = 0;
  widths.forEach((w, i) => {
    centers.push(acc + w / 2);
    acc += w + gap;
  });
  const start = centers[0] - R * (Math.PI / 2 + 0.25);
  const end = centers[centers.length - 1] - R * 0.1;
  const t0 = 2;
  const t1 = b.frames - EXIT - 6;
  const cam = (f: number) => {
    const p = interpolate(f, [t0, t1], [0, 1], clamp);
    const e = 0.55 * p + 0.45 * (1 - (1 - p) ** 3);
    return start + (end - start) * e + Math.max(0, f - t1) * 0.012 * R;
  };
  const theta = (i: number, f: number) => (centers[i] - cam(f)) / R;
  const enters = words.map((_, i) => {
    for (let f = 0; f < b.frames; f++) if (theta(i, f) < Math.PI / 2) return f;
    return b.frames;
  });
  return { words, widths, keyAt, R, theta, enters };
};

const Orbit: React.FC<Ctx> = ({ b, frame, box, ink }) => {
  const { L } = b;
  const tr = orbitTrack(b);
  const fs = (box * 0.5) / tr.R;
  const R = tr.R * fs;
  const P = R * 3.4;
  const sinT = Math.sin(ORBIT_TILT);
  const cosT = Math.cos(ORBIT_TILT);
  const placed = tr.words.map((w, i) => {
    const th = tr.theta(i, frame);
    const X = R * Math.sin(th) * L.side;
    const Z = R * Math.cos(th);
    const zz = Z * cosT;
    const sc = P / (P - zz);
    const x = X * sc;
    const y = (-Z * sinT + R * 0.18) * sc;
    // slope of the ring where the word sits, so it follows the curve
    const dx = Math.cos(th) * L.side;
    const dy = Math.sin(th) * sinT;
    const slope = Math.abs(dx) < 1e-3 ? 0 : (Math.atan(dy / dx) * 180) / Math.PI;
    // arriving from behind on the right, leaving behind on the left
    const inA = interpolate(th, [Math.PI / 2 - 0.35, Math.PI / 2 + 0.2], [1, 0], clamp);
    const outA = interpolate(th, [-Math.PI - 0.6, -Math.PI - 0.1, -Math.PI / 2 - 0.45, -Math.PI / 2 + 0.15], [0, 0.3, 0.42, 1], clamp);
    const side = 1 - Math.cos(th); // 0 at the front, 2 straight behind
    const blur = (1 - inA) * fs * 0.22 + Math.max(0, side - 0.35) * fs * 0.07;
    return { w, i, th, x, y, zz, sc, slope, o: inA * outA, blur };
  });
  return (
    <div style={{ position: "relative", width: 0, height: 0, transform: `rotate(${-4 * L.side}deg)` }}>
      {placed
        .filter((q) => q.o > 0.002)
        .sort((a, c) => a.zz - c.zz)
        .map((q) => {
          const key = q.i === tr.keyAt;
          const style: React.CSSProperties = key
            ? { ...leadStyle(L), fontSize: fs * 1.25, lineHeight: 1 }
            : { fontFamily: L.sans, fontWeight: 700, fontSize: fs, lineHeight: 1, letterSpacing: trackFor(L, "-0.01em") };
          return (
            <span
              key={q.i}
              style={{
                ...style,
                position: "absolute",
                left: 0,
                top: 0,
                color: ink,
                direction: L.dir,
                whiteSpace: "pre",
                opacity: q.o,
                transform: `translate(${q.x}px, ${q.y}px) translate(-50%,-50%) rotate(${q.slope}deg) perspective(${P}px) rotateY(${(q.th * 180 * L.side) / Math.PI}deg) scale(${q.sc})`,
                filter: q.blur > 0.3 ? `blur(${q.blur}px)` : undefined,
                textShadow: "0 0.08em 0.4em rgba(0,0,0,0.35)",
              }}
            >
              {q.w}
            </span>
          );
        })}
    </div>
  );
};

// ---------- ribbon: a flat satin band, sampled along a curve; its width and shade follow how it twists ----------
type Pt = { x: number; y: number };
const bez = (a: Pt, b: Pt, c: Pt, d: Pt, t: number): Pt => {
  const m = 1 - t;
  return {
    x: m * m * m * a.x + 3 * m * m * t * b.x + 3 * m * t * t * c.x + t * t * t * d.x,
    y: m * m * m * a.y + 3 * m * m * t * b.y + 3 * m * t * t * c.y + t * t * t * d.y,
  };
};
const sampleCurve = (segs: Pt[][], per: number): Pt[] => {
  const out: Pt[] = [];
  segs.forEach((g, k) => {
    for (let i = k === 0 ? 0 : 1; i <= per; i++) out.push(bez(g[0], g[1], g[2], g[3], i / per));
  });
  return out;
};
const mix = (a: number[], b: number[], t: number) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const rgbOf = (hex: string) => {
  const h = hex.replace("#", "");
  const f = h.length === 3 ? h.split("").map((x) => x + x).join("") : h.slice(0, 6);
  const n = parseInt(f, 16);
  return Number.isNaN(n) ? [184, 116, 58] : [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

// The band as quads. p = how much of it is drawn (0-1); seed shifts the twist so two strands differ.
const Band: React.FC<{ pts: Pt[]; p: number; width: number; accent: string; seed: number; frame: number; shadow?: boolean }> = ({ pts, p, width, accent, seed, frame, shadow }) => {
  const n = pts.length;
  const upto = p * (n - 1);
  if (upto <= 0) return null;
  const base = rgbOf(accent);
  const dark = mix(base, [28, 12, 4], 0.72);
  const light = mix(base, [255, 214, 170], 0.38);
  const light2 = mix(base, [255, 240, 220], 0.62);
  const L = { x: -0.45, y: -0.89 };
  const edge = (i: number) => {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(n - 1, i + 1)];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const s = i / (n - 1);
    const phi = 0.95 * Math.sin(s * Math.PI * 2.3 + seed) + 0.25 * Math.sin(frame / 22 + seed * 2);
    const c = Math.cos(phi);
    const hw = (width / 2) * (0.22 + 0.78 * Math.abs(c));
    const face = (nx * L.x + ny * L.y) * Math.sign(c || 1);
    const lum = Math.max(0, Math.min(1, 0.34 + 0.34 * face + 0.26 * Math.abs(c) - 0.2 * (1 - Math.abs(c))));
    return { x: pts[i].x, y: pts[i].y, nx: nx * hw, ny: ny * hw, lum };
  };
  const polys: React.ReactNode[] = [];
  const last = Math.floor(upto);
  for (let i = 0; i < Math.min(last + 1, n - 1); i++) {
    const a = edge(i);
    let b = edge(i + 1);
    if (i === last) {
      const f = upto - last;
      b = { ...b, x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
    }
    const t = (a.lum + b.lum) / 2;
    const col = shadow ? [70, 36, 14] : t < 0.6 ? mix(dark, base, t / 0.6) : t < 0.88 ? mix(base, light, (t - 0.6) / 0.28) : mix(light, light2, (t - 0.88) / 0.12);
    const fill = `rgb(${col.join(",")})`;
    const pts4 = `${a.x + a.nx},${a.y + a.ny} ${b.x + b.nx},${b.y + b.ny} ${b.x - b.nx},${b.y - b.ny} ${a.x - a.nx},${a.y - a.ny}`;
    polys.push(<polygon key={i} points={pts4} fill={fill} stroke={fill} strokeWidth={1.2} strokeLinejoin="round" />);
  }
  return <g>{polys}</g>;
};

const Ribbon: React.FC<Ctx> = ({ b, frame, box, u, ink, accent, width, height }) => {
  const { L } = b;
  const leadText = b.lead.join(sep(L));
  const lfs = fit(leadText || "a", leadFamily(L), 400, box * 0.8, u * 0.05, u * 0.09);
  const bfs = fit(b.big, bigFamily(L), latin(L) ? 800 : 900, box * 0.98, u * 0.1, u * 0.3, 0.05);
  const leadIn = (i: number) => prog(frame, 6 + i * 5, 8);
  const bigAt = 6 + b.lead.length * 5 + 2;
  const bp = prog(frame, bigAt, 10, Easing.out(Easing.back(1.4)));
  const drift = Math.sin(frame / 16) * u * 0.005;
  const bw = u * 0.11;
  // the scene centre is the origin; the band starts above the top edge, sweeps down the left in a wide C,
  // crosses behind the key word and leaves the right edge; a second strand comes back across the front of it
  const top = -height * 0.5 - bw;
  const right = width * 0.62;
  const left = -width * 0.62;
  const y1 = bfs * 0.42;
  const back = sampleCurve(
    [
      [{ x: width * 0.06, y: top }, { x: -width * 0.08, y: top + height * 0.12 }, { x: -width * 0.52, y: -bfs * 1.6 }, { x: -width * 0.4, y: -bfs * 0.1 }],
      [{ x: -width * 0.4, y: -bfs * 0.1 }, { x: -width * 0.3, y: y1 + bfs * 0.6 }, { x: width * 0.05, y: y1 + bfs * 0.1 }, { x: right, y: y1 - bfs * 0.25 }],
    ],
    70,
  );
  const front = sampleCurve(
    [[{ x: right, y: y1 + bfs * 0.55 }, { x: width * 0.25, y: y1 + bfs * 0.45 }, { x: -width * 0.1, y: y1 + bfs * 1.6 }, { x: left, y: y1 + bfs * 2.1 }]],
    70,
  );
  const p1 = prog(frame, 1, 15, Easing.inOut(Easing.cubic));
  const p2 = prog(frame, 13, 9, Easing.out(Easing.cubic));
  const layer = (pts: Pt[], p: number, seed: number, key: string) => (
    <svg key={key} width={width} height={height} viewBox={`${-width / 2} ${-height / 2} ${width} ${height}`} style={{ position: "absolute", left: -width / 2, top: -height / 2, overflow: "visible", transform: `translateY(${drift}px) scaleX(${L.side})` }}>
      <defs>
        <filter id={`sh-${key}`} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation={bw * 0.35} />
        </filter>
      </defs>
      <g filter={`url(#sh-${key})`} opacity={0.22} transform={`translate(${bw * 0.15} ${bw * 0.45})`}>
        <Band pts={pts} p={p} width={bw} accent={accent} seed={seed} frame={frame} shadow />
      </g>
      <Band pts={pts} p={p} width={bw} accent={accent} seed={seed} frame={frame} />
    </svg>
  );
  return (
    <div style={{ position: "relative", width: 0, height: 0 }}>
      {layer(back, p1, 0.4, "back")}
      <div style={{ position: "absolute", left: 0, top: 0, transform: "translate(-50%,-50%)", textAlign: "center", width: box * 1.15 }}>
        <div style={{ ...leadStyle(L), fontSize: lfs, lineHeight: lineFor(L, 1.1), color: ink, marginBottom: -bfs * 0.1 }}>
          {b.lead.map((w, i) => (
            <Rise key={i} p={leadIn(i)} tilt={-6}>
              {w}
              {i < b.lead.length - 1 ? sep(L) : ""}
            </Rise>
          ))}
        </div>
        <div
          style={{
            ...bigStyle(L),
            fontSize: bfs,
            lineHeight: lineFor(L, 0.95),
            color: ink,
            letterSpacing: trackFor(L, "-0.03em"),
            opacity: bp > 0 ? Math.min(1, bp * 1.5) : 0,
            transform: `scale(${1.35 - 0.35 * bp})`,
            filter: bp < 0.99 ? `blur(${(1 - bp) * bfs * 0.09}px)` : undefined,
            whiteSpace: "pre",
          }}
        >
          {b.big}
        </div>
        {b.after.length > 0 && <div style={{ ...leadStyle(L), fontSize: lfs, color: ink, opacity: prog(frame, bigAt + 8, 8) }}>{b.after.join(sep(L))}</div>}
      </div>
      {layer(front, p2, 2.1, "front")}
    </div>
  );
};

// ---------- type ----------
const Type: React.FC<Ctx> = ({ b, frame, box, u, ink, accent }) => {
  const { L } = b;
  const leadText = b.lead.join(sep(L));
  const units = lineUnits(leadText, L);
  const per = units.length > 22 ? 22 / units.length : 1; // never longer than ~0.7 s of typing
  const typed = Math.max(0, Math.min(units.length, Math.floor((frame - 4) / per)));
  const typeEnd = 4 + units.length * per;
  const lfs = fit(leadText || "a", leadFamily(L), 400, box * 0.8, u * 0.045, u * 0.085);
  const word = upper(b.big, true);
  const track = L.track ? 0.2 : 0;
  const bfs = fit(word, L.display, 900, box * 0.92, u * 0.08, u * 0.24, track * Math.max(1, [...word].length));
  const W = (measureEm(word, L.display, 900) + track * [...word].length) * bfs;
  const wipeAt = typeEnd + 5;
  const grow = prog(frame, wipeAt, 5, Easing.out(Easing.quad));
  const open = prog(frame, wipeAt + 5, 7, Easing.inOut(Easing.cubic));
  const cursorOn = frame < wipeAt && Math.floor(frame / 8) % 2 === 0 ? 1 : frame < typeEnd ? 1 : 0;
  const s = frame / FPS;
  const code = `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(Math.floor(s) % 60).padStart(2, "0")}:${String(frame % FPS).padStart(2, "0")}`;
  const note = b.note ?? `REC  ${code}`;
  const showBox = frame >= wipeAt;
  return (
    <div style={{ position: "relative", width: 0, height: 0 }}>
      <div style={{ position: "absolute", left: 0, top: 0, transform: "translate(-50%,-50%)", width: box * 1.1, textAlign: "center" }}>
        <div style={{ ...leadStyle(L), fontSize: lfs, lineHeight: lineFor(L, 1.15), color: ink, whiteSpace: "pre" }}>
          {units.slice(0, typed).join("")}
          <span style={{ display: "inline-block", width: lfs * 0.42, height: lfs * 0.78, marginInlineStart: lfs * 0.06, background: accent, opacity: cursorOn, verticalAlign: "-0.08em" }} />
        </div>
        <div style={{ position: "relative", display: "inline-block", marginTop: bfs * 0.08 }}>
          <div
            style={{
              fontFamily: L.display,
              fontWeight: 900,
              fontSize: bfs,
              lineHeight: lineFor(L, 1),
              letterSpacing: trackFor(L, `${track}em`),
              marginInlineEnd: trackFor(L, `-${track}em`),
              color: ink,
              direction: L.dir,
              whiteSpace: "pre",
              clipPath: `inset(-20% ${L.side === 1 ? 0 : (1 - open) * 100}% -20% ${L.side === 1 ? (1 - open) * 100 : 0}%)`,
              opacity: showBox ? 1 : 0,
            }}
          >
            {word}
          </div>
          {showBox && open < 1 && (
            <div
              style={{
                position: "absolute",
                top: "8%",
                bottom: "8%",
                [L.side === 1 ? "left" : "right"]: `${open * 100}%`,
                width: `${grow * (1 - open) * 100}%`,
                background: accent,
              }}
            />
          )}
          <Corners w={W + bfs * 0.5} h={bfs * 1.25} color={accent} p={prog(frame, wipeAt + 8, 6)} size={bfs * 0.22} />
        </div>
        <div style={{ fontFamily: MONO, fontWeight: 500, fontSize: Math.max(14, u * 0.024), color: ink, opacity: 0.55 * prog(frame, wipeAt + 10, 6), marginTop: bfs * 0.25, letterSpacing: "0.12em" }}>
          {note.startsWith("REC") ? <span style={{ color: "#d4402f" }}>● </span> : null}
          {note}
        </div>
      </div>
    </div>
  );
};

// ---------- count ----------
const DIGIT_SETS = ["0123456789", "০১২৩৪৫৬৭৮৯", "०१२३४५६७८९", "٠١٢٣٤٥٦٧٨٩", "۰۱۲۳۴۵۶۷۸۹", "௦௧௨௩௪௫௬௭௮௯", "๐๑๒๓๔๕๖๗๘๙"];
const parseCount = (text: string) => {
  const m = text.match(/([\p{Nd}]+(?:[.,][\p{Nd}]+)?)(\S*)/u);
  if (!m) return null;
  const set = DIGIT_SETS.find((s) => s.includes(m[1][0])) ?? DIGIT_SETS[0];
  const ascii = [...m[1]].map((c) => (set.includes(c) ? String(set.indexOf(c)) : c === "," ? "." : c)).join("");
  const value = parseFloat(ascii);
  const decimals = ascii.includes(".") ? ascii.split(".")[1].length : 0;
  const before = text.slice(0, m.index).trim();
  const rest = text.slice((m.index ?? 0) + m[0].length).trim();
  const fmt = (v: number) => [...v.toFixed(decimals)].map((c) => (/[0-9]/.test(c) ? set[+c] : c)).join("");
  return { value, fmt, suffix: m[2], before, rest, ascii: set === DIGIT_SETS[0] };
};
const countEnd = 20;

const Count: React.FC<Ctx> = ({ b, frame, box, u, ink, glow, dur }) => {
  const { L } = b;
  const c = parseCount(b.raw) ?? { value: 0, fmt: () => b.big, suffix: "", before: "", rest: b.raw, ascii: true };
  const p = prog(frame, 4, 16, Easing.out(Easing.cubic));
  const v = c.value * p;
  const shown = p < 1 ? c.fmt(Number.isInteger(c.value) ? Math.floor(v) : v) : c.fmt(c.value);
  const fam = c.ascii ? `${MONO}` : L.display;
  const full = `${c.fmt(c.value)}${c.suffix}`;
  const nfs = fit(full, fam, 800, box * 0.62, u * 0.12, u * 0.36);
  const sp = prog(frame, countEnd, 6, Easing.out(Easing.back(2)));
  const sub = [c.before, c.rest].filter(Boolean).join(" ");
  const sfs = fit(sub || "a", L.sans, 700, box * 0.8, u * 0.035, u * 0.06);
  const out = frame > dur - EXIT ? frame - (dur - EXIT) : -1;
  const jit = out >= 0 ? (random(`g${frame}`) - 0.5) * nfs * 0.5 : p < 1 ? (random(`c${frame}`) - 0.5) * nfs * 0.03 : 0;
  const split = out >= 0 ? nfs * 0.06 * (1 + out) : 0;
  const shadow = `0 0 ${nfs * 0.08}px ${glow}, 0 0 ${nfs * 0.3}px ${glow}88${split ? `, ${split}px 0 0 #ff3b6b, ${-split}px 0 0 #31d6ff` : ""}`;
  const W = measureEm(full, fam, 800) * nfs;
  return (
    <div style={{ position: "relative", width: 0, height: 0 }}>
      <div style={{ position: "absolute", left: 0, top: 0, transform: `translate(-50%,-50%) translateX(${jit}px)`, textAlign: "center", width: box * 1.1, opacity: out >= 0 ? interpolate(out, [0, EXIT], [1, 0], clamp) : 1 }}>
        {b.note && <div style={{ fontFamily: MONO, fontWeight: 500, fontSize: Math.max(14, u * 0.022), color: ink, opacity: 0.6 * prog(frame, 2, 6), letterSpacing: "0.14em", marginBottom: nfs * 0.06 }}>{b.note}</div>}
        <div style={{ position: "relative", display: "inline-block" }}>
          <div style={{ fontFamily: fam, fontWeight: 800, fontSize: nfs, lineHeight: 1, color: glow, textShadow: shadow, whiteSpace: "pre", direction: "ltr", opacity: prog(frame, 2, 4) }}>
            {shown}
            <span style={{ display: "inline-block", transform: `scale(${sp})`, opacity: sp > 0 ? 1 : 0 }}>{c.suffix}</span>
          </div>
          <Corners w={W + nfs * 0.35} h={nfs * 1.15} color={`${glow}cc`} p={prog(frame, 3, 6)} size={nfs * 0.14} />
        </div>
        <div style={{ margin: `${nfs * 0.12}px auto 0`, width: W * 0.9, height: Math.max(3, nfs * 0.025), background: `${ink}22`, borderRadius: 99, overflow: "hidden" }}>
          <div style={{ width: `${p * 100}%`, height: "100%", background: glow, boxShadow: `0 0 12px ${glow}` }} />
        </div>
        {sub && (
          <div style={{ fontFamily: L.sans, fontWeight: 700, fontSize: sfs, lineHeight: lineFor(L, 1.15), color: ink, direction: L.dir, marginTop: nfs * 0.14 }}>
            <Rise p={prog(frame, countEnd - 4, 8)}>{sub}</Rise>
          </div>
        )}
      </div>
    </div>
  );
};

// ---------- motion trail: copies of the text behind it along its own motion, a real directional blur ----------
const Trail: React.FC<{ dx: number; dy: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ dx, dy, children, style }) => {
  const speed = Math.hypot(dx, dy);
  const n = speed > 1.5 ? 6 : 0;
  return (
    <span style={{ position: "relative", display: "inline-block", whiteSpace: "pre", ...style }}>
      {Array.from({ length: n }, (_, k) => (
        <span key={k} aria-hidden style={{ position: "absolute", left: 0, top: 0, opacity: 0.3 * (1 - k / n), textShadow: "none", transform: `translate(${(-dx * (k + 1)) / n}px, ${(-dy * (k + 1)) / n}px)` }}>
          {children}
        </span>
      ))}
      <span style={{ position: "relative" }}>{children}</span>
    </span>
  );
};

// lead / key / after split into three lines; with nothing after the key word the last lead word becomes the middle line
const threeLines = (b: Beat): [string[], string[], string[]] => {
  if (b.after.length) return [b.lead, [b.big], b.after];
  if (b.lead.length >= 2) return [b.lead.slice(0, -1), [b.lead[b.lead.length - 1]], [b.big]];
  return [b.lead, [], [b.big]];
};

// ---------- stack ----------
const Stack: React.FC<Ctx> = ({ b, frame, box, u, ink }) => {
  const { L } = b;
  const [A, B, C] = threeLines(b);
  const a = A.join(sep(L));
  const bb = B.join(sep(L));
  const c = C.join(sep(L));
  const afs = fit(a || "a", L.sans, 700, box * 0.62, u * 0.04, u * 0.066);
  const bfs = fit(bb || "a", L.sans, 800, box * 0.66, u * 0.06, u * 0.12);
  const cfs = fit(c || "a", leadFamily(L), 400, box * 0.62, u * 0.08, u * 0.15);
  const aw = measureEm(a, L.sans, 700) * afs;
  const bw = measureEm(bb, L.sans, 800) * bfs;
  const colW = Math.max(aw, bw);
  const popAt = (i: number) => 3 + i * 2;
  const bAt = popAt(A.length) + 2;
  const cAt = bAt + 8;
  // middle line rises from below, last line slides in from the reading-end side
  const rise = (f: number) => (1 - prog(f, bAt, 8, Easing.out(Easing.cubic))) * bfs * 0.6;
  const slide = (f: number) => (1 - prog(f, cAt, 9, Easing.out(Easing.poly(5)))) * cfs * 2.2 * L.side;
  const shadow = "0 0.06em 0.35em rgba(0,0,0,0.45)";
  return (
    <div style={{ position: "relative", width: 0, height: 0 }}>
      <div style={{ position: "absolute", left: 0, top: 0, transform: `translate(-50%,-50%) rotate(${7 * L.side}deg)`, direction: L.dir }}>
        <div style={{ width: colW, textAlign: "end", whiteSpace: "nowrap" }}>
          {a && (
            <div style={{ fontFamily: L.sans, fontWeight: 700, fontSize: afs, lineHeight: lineFor(L, 1.12), color: ink, textShadow: shadow }}>
              {A.map((w, i) => {
                const p = prog(frame, popAt(i), 5, Easing.out(Easing.back(1.8)));
                return (
                  <span key={i} style={{ display: "inline-block", whiteSpace: "pre", opacity: Math.min(1, p * 2), transform: `scale(${0.6 + 0.4 * p})`, filter: p < 0.98 ? `blur(${(1 - p) * afs * 0.12}px)` : undefined }}>
                    {w}
                    {i < A.length - 1 ? sep(L) : ""}
                  </span>
                );
              })}
            </div>
          )}
          {bb && (
            <div style={{ fontFamily: L.sans, fontWeight: 800, fontSize: bfs, lineHeight: lineFor(L, 1.0), color: ink, letterSpacing: trackFor(L, "-0.02em"), textShadow: shadow, opacity: prog(frame, bAt, 4), transform: `translateY(${rise(frame)}px)` }}>
              <Trail dx={0} dy={rise(frame) - rise(frame - 1)}>{bb}</Trail>
            </div>
          )}
        </div>
        <div style={{ ...leadStyle(L), fontSize: cfs, lineHeight: lineFor(L, 1.0), color: ink, textShadow: shadow, marginInlineStart: -box * 0.05, whiteSpace: "nowrap", opacity: prog(frame, cAt, 4), transform: `translateX(${slide(frame)}px)` }}>
          <Trail dx={slide(frame) - slide(frame - 1)} dy={0}>{c}</Trail>
        </div>
      </div>
    </div>
  );
};

// ---------- drop ----------
const Drop: React.FC<Ctx> = ({ b, frame, box, u, ink, fps }) => {
  const { L } = b;
  const [A, B, C] = threeLines(b);
  const lines = [A, B, C].map((l) => l.join(sep(L)));
  const sizes = [
    fit(lines[0] || "a", L.sans, 800, box * 0.5, u * 0.045, u * 0.07),
    fit(lines[1] || "a", L.sans, 800, box * 0.72, u * 0.06, u * 0.12),
    fit(lines[2] || "a", leadFamily(L), 400, box * 0.6, u * 0.08, u * 0.15),
  ];
  const at = [4, 11, 20];
  const fall = (i: number, f: number) => {
    const s = spring({ frame: f - at[i], fps, config: { damping: 9, stiffness: 210, mass: 0.55 } });
    return { y: (1 - s) * -sizes[i] * 0.9, o: Math.min(1, Math.max(0, s * 2.5)) };
  };
  const shadow = "0 0.06em 0.35em rgba(0,0,0,0.45)";
  const blockW = Math.max(...lines.map((l, i) => measureEm(l, i === 2 ? leadFamily(L) : L.sans, i === 2 ? 400 : 800) * sizes[i])) + u * 0.08;
  const blockH = sizes[0] * 1.15 + sizes[1] * 1.05 + sizes[2] * 1.1 + u * 0.05;
  const vert = prog(frame, 2, 9, Easing.inOut(Easing.cubic));
  const horz = prog(frame, 10, 10, Easing.inOut(Easing.cubic));
  const t = Math.max(2, u * 0.0042);
  const dash = `${t}px dashed ${ink}cc`;
  return (
    <div style={{ position: "relative", width: 0, height: 0 }}>
      <div style={{ position: "absolute", left: 0, top: 0, transform: "translate(-50%,-50%)", width: blockW, height: blockH, textAlign: "center", direction: L.dir }}>
        <div style={{ position: "absolute", [L.side === 1 ? "right" : "left"]: 0, top: 0, height: `${vert * 100}%`, borderInlineEnd: dash, width: 0 }} />
        <div style={{ position: "absolute", [L.side === 1 ? "right" : "left"]: 0, bottom: 0, width: `${horz * 100}%`, borderBottom: dash, height: 0 }} />
        <div style={{ position: "absolute", left: 0, right: 0, top: "50%", transform: "translateY(-50%)" }}>
          {lines.map((l, i) => {
            if (!l) return null;
            const now = fall(i, frame);
            const prev = fall(i, frame - 1);
            const style: React.CSSProperties =
              i === 2
                ? { ...leadStyle(L), fontSize: sizes[i], lineHeight: lineFor(L, 1.05) }
                : { fontFamily: L.sans, fontWeight: 800, fontSize: sizes[i], lineHeight: lineFor(L, 1.05), letterSpacing: trackFor(L, "-0.015em") };
            return (
              <div key={i} style={{ ...style, color: ink, textShadow: shadow, opacity: now.o, transform: `translateY(${now.y}px)` }}>
                <Trail dx={0} dy={now.y - prev.y}>{l}</Trail>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// ---------- chrome ----------
const Chrome: React.FC<Ctx> = ({ b, frame, box, u, ink, chrome }) => {
  const { L } = b;
  const leadText = b.lead.join(sep(L));
  const afs = fit(leadText || "a", L.sans, 800, box * 0.6, u * 0.045, u * 0.075);
  const fam = bigFamily(L);
  const kfs = fit(b.big, fam, latin(L) ? 800 : 900, box * 0.8, u * 0.1, u * 0.26, 0.05);
  const popAt = (i: number) => 3 + i * 3;
  const kAt = popAt(b.lead.length) + 3;
  const kp = prog(frame, kAt, 9, Easing.out(Easing.back(1.6)));
  const base = rgbOf(chrome);
  const c = (t: number[]) => `rgb(${t.join(",")})`;
  const deep = c(mix(base, [10, 0, 0], 0.7));
  const hi = c(mix(base, [255, 245, 240], 0.75));
  const mid = c(base);
  const sheen = interpolate(frame, [kAt, kAt + 40], [-60, 160], clamp);
  const sparks = Array.from({ length: 14 }, (_, k) => {
    const a = random(`a${k}`) * Math.PI * 2;
    const d = (0.35 + random(`d${k}`) * 0.75) * kfs * 1.6;
    const sp = prog(frame, kAt + 1 + random(`t${k}`) * 3, 12, Easing.out(Easing.quad));
    const sz = kfs * (0.025 + random(`s${k}`) * 0.035);
    return { x: Math.cos(a) * d * sp, y: Math.sin(a) * d * sp * 0.6, o: sp > 0 ? 1 - sp : 0, sz };
  });
  return (
    <div style={{ position: "relative", width: 0, height: 0 }}>
      <div style={{ position: "absolute", left: 0, top: 0, transform: "translate(-50%,-50%) rotate(-2deg)", width: box * 1.15, textAlign: "center", direction: L.dir }}>
        {leadText && (
          <div style={{ fontFamily: L.sans, fontWeight: 800, fontSize: afs, lineHeight: lineFor(L, 1.1), color: ink, textShadow: "0 0.06em 0.35em rgba(0,0,0,0.45)" }}>
            {b.lead.map((w, i) => {
              const p = prog(frame, popAt(i), 5, Easing.out(Easing.back(1.8)));
              return (
                <span key={i} style={{ display: "inline-block", whiteSpace: "pre", opacity: Math.min(1, p * 2), transform: `translateY(${(1 - p) * afs * 0.4}px) scale(${0.7 + 0.3 * p})` }}>
                  {w}
                  {i < b.lead.length - 1 ? sep(L) : ""}
                </span>
              );
            })}
          </div>
        )}
        <div style={{ position: "relative", display: "inline-block", marginTop: -kfs * 0.08 }}>
          {sparks.map((s, k) => (
            <div key={k} style={{ position: "absolute", left: "50%", top: "55%", width: s.sz, height: s.sz, background: k % 3 ? mid : hi, opacity: s.o, transform: `translate(${s.x}px, ${s.y}px) rotate(${k * 37}deg)`, boxShadow: `0 0 ${s.sz}px ${mid}` }} />
          ))}
          <div
            style={{
              filter: `drop-shadow(0 ${kfs * 0.04}px ${kfs * 0.06}px rgba(0,0,0,0.6))${kp < 0.98 ? ` blur(${(1 - kp) * kfs * 0.06}px)` : ""}`,
              opacity: kp > 0 ? Math.min(1, kp * 2) : 0,
              transform: `scale(${1.45 - 0.45 * kp}) rotate(${(1 - kp) * -6}deg)`,
            }}
          >
            <div
              style={{
                fontFamily: fam,
                fontStyle: latin(L) ? "italic" : "normal",
                fontWeight: latin(L) ? 800 : 900,
                fontSize: kfs,
                lineHeight: lineFor(L, 1.0),
                letterSpacing: trackFor(L, "-0.02em"),
                whiteSpace: "pre",
                color: "transparent",
                backgroundImage: `linear-gradient(105deg, transparent ${sheen - 12}%, rgba(255,255,255,0.75) ${sheen}%, transparent ${sheen + 12}%), linear-gradient(180deg, ${hi} 0%, ${mid} 24%, ${deep} 50%, ${mid} 64%, ${hi} 78%, ${deep} 100%)`,
                WebkitBackgroundClip: "text",
                backgroundClip: "text",
                WebkitTextStroke: `${Math.max(1.5, kfs * 0.012)}px ${deep}`,
                padding: `0 ${kfs * 0.08}px`,
              }}
            >
              {b.big}
            </div>
          </div>
        </div>
        {b.after.length > 0 && (
          <div style={{ fontFamily: L.sans, fontWeight: 800, fontSize: afs * 0.9, lineHeight: lineFor(L, 1.1), color: ink, marginTop: kfs * 0.02, textShadow: "0 0.06em 0.35em rgba(0,0,0,0.45)" }}>
            <Rise p={prog(frame, kAt + 8, 7)}>{b.after.join(sep(L))}</Rise>
          </div>
        )}
      </div>
    </div>
  );
};

// ---------- colour helper ----------
function shade(hex: string, amt: number) {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? h.split("").map((x) => x + x).join("") : h.slice(0, 6);
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return hex;
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(amt >= 0 ? v + (255 - v) * amt : v * (1 + amt)));
  return `#${ch.map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, "0")).join("")}`;
}

// ---------- one scene ----------
const Scene: React.FC<{ b: Beat; accent: string; glow: string; chrome: string; safe: boolean; flash: boolean }> = ({ b, accent, glow, chrome, safe, flash }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const dur = b.frames;
  const u = Math.min(width, height);
  const vertical = height > width * 1.2;
  const useSafe = safe && vertical;
  const box = useSafe ? width * 0.7 : Math.min(width * 0.62, height * 1.1);
  const cx = useSafe ? width * 0.45 : width / 2;
  const cy = useSafe ? height * 0.43 : height / 2;
  const ink = b.bg === "paper" ? PAPER_INK : DARK_INK;
  const ctx: Ctx = { b, frame, dur, width, height, u, box, ink, accent, glow, chrome, fps };
  const out = b.kind === "count" ? 0 : prog(frame, dur - EXIT, EXIT, Easing.in(Easing.cubic));
  const Body = { orbit: Orbit, ribbon: Ribbon, type: Type, count: Count, stack: Stack, drop: Drop, chrome: Chrome }[b.kind];
  const fl = flash ? interpolate(frame, [0, 2], [0.32, 0], clamp) : 0;
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <Backdrop bg={b.bg} glow={glow} />
      <div
        style={{
          position: "absolute",
          left: cx,
          top: cy,
          opacity: 1 - out,
          transform: `translateY(${-out * u * 0.06}px) scale(${1 + out * 0.04})`,
          filter: out > 0.01 ? `blur(${out * u * 0.02}px)` : undefined,
        }}
      >
        <Body {...ctx} />
      </div>
      {fl > 0 && <AbsoluteFill style={{ background: b.bg === "paper" ? "#2a4bd8" : "#fff4e0", opacity: fl, mixBlendMode: b.bg === "paper" ? "multiply" : "screen" }} />}
    </AbsoluteFill>
  );
};

// ---------- sound: every cue sits on the frame its move happens ----------
type Cue = { at: number; file: string; vol: number };
const cuesFor = (beats: Beat[]): Cue[] => {
  const cues: Cue[] = [];
  let S = 0;
  beats.forEach((b, i) => {
    const add = (at: number, file: string, vol: number) => cues.push({ at: Math.max(0, Math.round(S + at)), file, vol });
    if (i > 0 && beats[i - 1].bg !== b.bg) add(0, "pop", 0.55);
    const n = b.lead.length + 1 + b.after.length;
    if (b.kind === "orbit") {
      const tr = orbitTrack(b);
      add(2, "whoosh-left", 0.5);
      tr.enters.forEach((f, k) => add(f, "tick", k === tr.words.length - 1 ? 0.45 : 0.3));
    } else if (b.kind === "ribbon") {
      add(1, "whoosh-right", 0.7);
      b.lead.forEach((_, k) => add(6 + k * 5, "tick", 0.3));
      add(6 + b.lead.length * 5 + 2, "hit", 0.6);
    } else if (b.kind === "type") {
      const units = lineUnits(b.lead.join(sep(b.L)), b.L).length;
      const per = units > 22 ? 22 / units : 1;
      for (let k = 0; k < units; k += 2) add(4 + k * per, "tick", 0.28);
      const wipe = 4 + units * per + 5;
      add(wipe - 1, "whoosh-right", 0.45);
      add(wipe + 6, "hit", 0.55);
    } else if (b.kind === "count") {
      add(0, "riser", 0.35);
      for (let k = 4; k < countEnd; k += 2) add(k, "tick", 0.32);
      add(countEnd, "hit", 0.75);
      add(countEnd + 1, "sparkle", 0.45);
      add(b.frames - EXIT, "whoosh-out", 0.5);
    } else if (b.kind === "stack") {
      const [A] = threeLines(b);
      A.forEach((_, k) => add(3 + k * 2, "tick", 0.3));
      const bAt = 3 + A.length * 2 + 2;
      add(bAt - 1, "whoosh-up", 0.5);
      add(bAt + 7, b.L.side === 1 ? "whoosh-left" : "whoosh-right", 0.6);
    } else if (b.kind === "drop") {
      add(2, "whoosh-down", 0.3);
      [4, 11, 20].forEach((at, k) => add(at + 3, "pop", k === 2 ? 0.7 : 0.45));
    } else {
      b.lead.forEach((_, k) => add(3 + k * 3, "tick", 0.3));
      const kAt = 3 + b.lead.length * 3 + 3;
      add(kAt, "hit", 0.7);
      add(kAt + 1, "sparkle", 0.6);
    }
    if (b.kind !== "count" && i < beats.length - 1) add(b.frames - EXIT - 2, "whoosh-out", 0.35);
    S += b.frames;
  });
  cues.sort((a, b) => a.at - b.at || b.vol - a.vol);
  // one sound of a kind at a time: repeats closer than 2 frames (3 for whooshes) are dropped
  return cues.filter((c, k) => !cues.slice(0, k).some((d) => d.file === c.file && c.at - d.at < (c.file.startsWith("whoosh") ? 3 : 2)));
};

const EditorialWordsInner: React.FC<EditorialWordsProps> = (props) => {
  const { fps, durationInFrames } = useVideoConfig();
  const [handle] = useState(() => delayRender("EditorialWords fonts", { timeoutInMilliseconds: 120000 }));
  const [ready, setReady] = useState(false);
  useEffect(() => {
    loadExtra()
      .then(() => {
        setReady(true);
        continueRender(handle);
      })
      .catch(() => {
        setReady(true);
        continueRender(handle);
      });
  }, [handle]);
  if (!ready) return null;
  const beats = beatsOf(props);
  const accent = props.accent ?? "#b8743a";
  const glow = props.glow ?? "#ffcf3f";
  const chrome = props.chrome ?? "#c8202a";
  const safe = props.safeZone ?? true;
  const sfx = props.sfx ?? true;
  const vol = props.sfxVolume ?? 0.6;
  let start = 0;
  const seqs = beats.map((b, i) => {
    const s = start;
    start += b.frames;
    const last = i === beats.length - 1;
    return (
      <Sequence key={i} from={s} durationInFrames={last ? Math.max(1, durationInFrames - s) : b.frames} layout="none">
        <Scene b={last ? { ...b, frames: Math.max(b.frames, durationInFrames - s) } : b} accent={accent} glow={glow} chrome={chrome} safe={safe} flash={i > 0 && beats[i - 1].bg !== b.bg} />
      </Sequence>
    );
  });
  const cues = sfx ? cuesFor(beats) : [];
  return (
    <AbsoluteFill>
      {seqs}
      {cues
        .filter((c) => c.at < durationInFrames)
        .map((c, k) => (
          <Sequence key={`s${k}`} from={c.at} durationInFrames={Math.min(Math.round(fps * 2.2), durationInFrames - c.at)} layout="none">
            <Html5Audio src={staticFile(`sfx/${c.file}.wav`)} volume={Math.min(1, c.vol * vol * 1.5)} />
          </Sequence>
        ))}
    </AbsoluteFill>
  );
};

export const EditorialWords = withFonts(EditorialWordsInner, ["sans", "display", "serif"]);
