import React from "react";
import { hash } from "./Stage";

// Shared pieces for the "energy" animations (LightningSurge, PlayerCard): jagged lightning paths, a glowing
// bolt, the white V of light behind the person and the orange crackle along the person's outline.

export type Pt = [number, number];

// Split a segment again and again, pushing each midpoint sideways by a seeded amount: a lightning line.
const split = (a: Pt, b: Pt, seed: number, rough: number, depth: number): Pt[] => {
  if (depth <= 0) return [a, b];
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy) || 1;
  const off = (hash(seed) - 0.5) * 2 * rough * len;
  const m: Pt = [(a[0] + b[0]) / 2 + (-dy / len) * off, (a[1] + b[1]) / 2 + (dx / len) * off];
  const l = split(a, m, seed * 1.7 + 3.1, rough, depth - 1);
  const r = split(m, b, seed * 2.3 + 7.7, rough, depth - 1);
  return l.concat(r.slice(1));
};

// A jagged line through the given waypoints.
export const jag = (pts: Pt[], seed: number, rough = 0.2, depth = 4): Pt[] => {
  let out: Pt[] = [pts[0]];
  for (let i = 0; i < pts.length - 1; i++) out = out.concat(split(pts[i], pts[i + 1], seed + i * 17.31, rough, depth).slice(1));
  return out;
};

// The first `k` (0-1) of a line, for a bolt that travels.
export const part = (pts: Pt[], k: number): Pt[] => pts.slice(0, Math.max(2, Math.ceil(pts.length * Math.max(0, Math.min(1, k)))));

export const pathOf = (pts: Pt[]) => (pts.length ? `M ${pts.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" L ")}` : "");

// Point `t` (0-1) of the way along a polyline.
export const along = (pts: Pt[], t: number): Pt => {
  const seg: number[] = [];
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    seg.push(l);
    total += l;
  }
  let d = Math.max(0, Math.min(1, t)) * total;
  for (let i = 0; i < seg.length; i++) {
    if (d <= seg[i] || i === seg.length - 1) {
      const k = seg[i] ? Math.min(1, d / seg[i]) : 0;
      return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k];
    }
    d -= seg[i];
  }
  return pts[pts.length - 1];
};

export type BoltLook = { core: string; mid: string; outer: string };
export const WHITE_BOLT: BoltLook = { core: "#ffffff", mid: "#fff2b8", outer: "#ffc86a" };
export const ORANGE_BOLT: BoltLook = { core: "#fff1b8", mid: "#ff8a1c", outer: "#ff3a0a" };

// Glow filters for the bolts (one set per svg, named by `id`).
export const BoltFilters: React.FC<{ id: string; u: number }> = ({ id, u }) => (
  <defs>
    <filter id={`${id}a`} x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation={2.2 * u} />
    </filter>
    <filter id={`${id}b`} x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation={7 * u} />
    </filter>
    <filter id={`${id}c`} x="-50%" y="-50%" width="200%" height="200%">
      <feGaussianBlur stdDeviation={20 * u} />
    </filter>
  </defs>
);

// One glowing bolt: a wide soft outer glow, a warm middle and a white-hot core. Measured on the reference:
// the main bolt's white core is about 30 px wide in a 1080-wide frame, its glow about 100 px.
export const Bolt: React.FC<{ d: string; id: string; u: number; on: number; w?: number; look?: BoltLook }> = ({ d, id, u, on, w = 1, look = WHITE_BOLT }) =>
  on <= 0 || !d ? null : (
    <g fill="none" strokeLinejoin="round" strokeLinecap="round">
      <path d={d} stroke={look.outer} strokeWidth={60 * u * w} opacity={0.5 * on} filter={`url(#${id}c)`} />
      <path d={d} stroke={look.mid} strokeWidth={22 * u * w} opacity={0.95 * on} filter={`url(#${id}b)`} />
      <path d={d} stroke={look.mid} strokeWidth={12 * u * w} opacity={on} filter={`url(#${id}a)`} />
      <path d={d} stroke={look.core} strokeWidth={7 * u * w} opacity={on} />
    </g>
  );

// The white V of light behind the person: two beams from the top corners meeting at (vx, vy), `half` degrees
// off the vertical (measured on the reference: 29.5, meeting at 0.535 of the height, behind the chest).
export const VBeams: React.FC<{ W: number; H: number; vx: number; vy: number; half?: number; u: number; on?: number; id: string; endY?: number }> = ({
  W,
  H,
  vx,
  vy,
  half = 29.5,
  u,
  on = 1,
  id,
  endY,
}) => {
  if (on <= 0) return null;
  const t = Math.tan((half * Math.PI) / 180);
  const y0 = -H * 0.05;
  const y1 = endY ?? vy;
  const line = (k: 1 | -1) => `M ${vx + k * (vy - y0) * t} ${y0} L ${vx + k * (vy - y1) * t} ${y1}`;
  const d = `${line(-1)} ${line(1)}`;
  return (
    <svg width={W} height={H} style={{ position: "absolute", inset: 0, opacity: on }}>
      <defs>
        <filter id={`${id}g1`} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation={6 * u} />
        </filter>
        <filter id={`${id}g2`} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation={26 * u} />
        </filter>
      </defs>
      <g fill="none" strokeLinecap="round">
        <path d={d} stroke="#ff8aa6" strokeWidth={80 * u} opacity={0.28} filter={`url(#${id}g2)`} />
        <path d={d} stroke="#ffe0ea" strokeWidth={34 * u} opacity={0.65} filter={`url(#${id}g1)`} />
        <path d={d} stroke="#ffffff" strokeWidth={17 * u} />
      </g>
    </svg>
  );
};

// Colour grade as a gradient map: the clip's brightness (lifted by `lift`, a gamma below 1 opens up dark
// footage) is mapped through the given colour ramps (values 0-1 at evenly spaced brightness steps), then mixed
// with `keep` of the lifted original colour so skin does not go flat. Put it on the clip AND on its cut-out
// with filter="url(#id)" so they stay identical.
export type Ramp = { r: number[]; g: number[]; b: number[] };
// measured on the reference reel: dark walls (93,45,44), deep shadows (47,21,23), pink mid tones, near-white highlights
export const RED_RAMP: Ramp = {
  r: [0.08, 0.26, 0.48, 0.68, 0.86, 1],
  g: [0.015, 0.1, 0.23, 0.42, 0.72, 0.98],
  b: [0.02, 0.1, 0.22, 0.41, 0.7, 0.97],
};
// the high-key pink of the reference's player-card shot: dark red shadows, pink walls, near-white highlights
export const PINK_RAMP: Ramp = {
  r: [0.12, 0.38, 0.6, 0.78, 0.92, 1],
  g: [0.03, 0.13, 0.3, 0.52, 0.8, 0.97],
  b: [0.04, 0.14, 0.31, 0.53, 0.8, 0.96],
};
export const GradeFilter: React.FC<{ id: string; lift?: number; keep?: number; ramp?: Ramp }> = ({ id, lift = 0.5, keep = 0.22, ramp = RED_RAMP }) => (
  <svg width={0} height={0} style={{ position: "absolute" }}>
    <filter id={id} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
      <feComponentTransfer in="SourceGraphic" result="lifted">
        <feFuncR type="gamma" exponent={lift} amplitude={1} offset={0} />
        <feFuncG type="gamma" exponent={lift} amplitude={1} offset={0} />
        <feFuncB type="gamma" exponent={lift} amplitude={1} offset={0} />
      </feComponentTransfer>
      <feColorMatrix in="lifted" type="matrix" values="0.3 0.59 0.11 0 0  0.3 0.59 0.11 0 0  0.3 0.59 0.11 0 0  0 0 0 1 0" result="lum" />
      <feComponentTransfer in="lum" result="map">
        <feFuncR type="table" tableValues={ramp.r.join(" ")} />
        <feFuncG type="table" tableValues={ramp.g.join(" ")} />
        <feFuncB type="table" tableValues={ramp.b.join(" ")} />
      </feComponentTransfer>
      <feComposite in="map" in2="lifted" operator="arithmetic" k1={0} k2={1 - keep} k3={keep} k4={0} />
    </filter>
  </svg>
);

// SVG filter that turns a cut-out person (alpha) into a broken, jagged orange line along their outline.
// Put it on a copy of the cut-out clip drawn above the person.
export const EdgeCrackleFilter: React.FC<{ id: string; u: number; seed: number; color?: string; amount?: number }> = ({ id, u, seed, color = "#ff4a12", amount = 0.55 }) => {
  // amount: share of the outline that is lit (0-1)
  const cut = 0.62 - 0.2 * amount;
  return (
    <svg width={0} height={0} style={{ position: "absolute" }}>
      <filter id={id} x="-5%" y="-5%" width="110%" height="110%" colorInterpolationFilters="sRGB">
        <feMorphology in="SourceAlpha" operator="erode" radius={2.6 * u} result="er" />
        <feComposite in="SourceAlpha" in2="er" operator="out" result="edge" />
        <feTurbulence type="turbulence" baseFrequency={0.03 / u} numOctaves={2} seed={seed} result="n1" />
        <feDisplacementMap in="edge" in2="n1" scale={18 * u} xChannelSelector="R" yChannelSelector="G" result="jagged" />
        <feTurbulence type="fractalNoise" baseFrequency={0.011 / u} numOctaves={1} seed={seed + 31} result="n2" />
        <feColorMatrix in="n2" type="matrix" values={`0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 16 ${-16 * cut}`} result="patch" />
        <feComposite in="jagged" in2="patch" operator="in" result="seg" />
        <feFlood floodColor={color} result="col" />
        <feComposite in="col" in2="seg" operator="in" result="line" />
        <feFlood floodColor="#ffe6a0" result="hotc" />
        <feMorphology in="seg" operator="erode" radius={0.6 * u} result="thin" />
        <feComposite in="hotc" in2="thin" operator="in" result="hot" />
        <feGaussianBlur in="line" stdDeviation={3 * u} result="g1" />
        <feGaussianBlur in="line" stdDeviation={10 * u} result="g2" />
        <feMerge>
          <feMergeNode in="g2" />
          <feMergeNode in="g1" />
          <feMergeNode in="line" />
          <feMergeNode in="hot" />
        </feMerge>
      </filter>
    </svg>
  );
};
