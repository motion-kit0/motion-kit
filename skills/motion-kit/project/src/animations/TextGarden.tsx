import React, { useId, useMemo } from "react";
import { AbsoluteFill, Easing, interpolate, random, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { Cue, SfxCues } from "../sfx";
import { langOf, lineFor, lineUnits, measureEm, withFonts } from "../lang";
// English uses DM Serif Display; every other language gets its own serif (Tiro Bangla, Tiro Devanagari, Amiri,
// Noto Serif SC/JP/KR…), Urdu its Nastaliq.

// Background + text colours. petal/petalLine/vine are used by the "illustrated" look only.
export const GARDEN_PALETTES = {
  roseNoir: { bg: "#050505", text: "#ffffff", petal: "#f2261b", petalLine: "#ffd2c2", vine: "#2f4bff" },
  paper: { bg: "#f3eee3", text: "#161616", petal: "#e5432f", petalLine: "#ffe0d2", vine: "#1f3a8a" },
  midnight: { bg: "#0a1238", text: "#f5f1e8", petal: "#ff8fab", petalLine: "#ffe3ea", vine: "#9db8ff" },
  moss: { bg: "#0d1a12", text: "#efe9d6", petal: "#f08a3c", petalLine: "#ffe1c6", vine: "#79c26b" },
  lime: { bg: "#040704", text: "#ffffff", petal: "#9be53c", petalLine: "#efffd9", vine: "#4f9a35" },
  mono: { bg: "#0a0a0a", text: "#ffffff", petal: "#ffffff", petalLine: "#8a8a8a", vine: "#c4c4c4" },
} as const;
export type GardenPalette = keyof typeof GARDEN_PALETTES;

// Rose colours for the "realistic" look: shadow, body and lit edge of a petal.
export const FLOWER_COLORS = {
  red: { dark: "#260004", mid: "#8a0a1b", light: "#cf2a3d" },
  pink: { dark: "#6e1834", mid: "#d65a82", light: "#f9bccf" },
  white: { dark: "#9d917b", mid: "#e6ddcc", light: "#fffaf1" },
  yellow: { dark: "#93540a", mid: "#eeb02a", light: "#ffe79c" },
  peach: { dark: "#963b22", mid: "#ee8a5f", light: "#ffd6ba" },
} as const;
export type FlowerColor = keyof typeof FLOWER_COLORS;
const DEFAULT_FLOWER: Record<GardenPalette, FlowerColor> = {
  roseNoir: "red",
  paper: "red",
  midnight: "white",
  moss: "peach",
  lime: "white",
  mono: "white",
};
const GREEN = { dark: "#183310", mid: "#376522", light: "#8fb558", stemDark: "#22421a", stemLight: "#7aa64a" };
const GREY = { dark: "#2a2a2a", mid: "#5b5b5b", light: "#a8a8a8", stemDark: "#333333", stemLight: "#8c8c8c" };

export type TextGardenProps = {
  text: string; // use "\n" for a new line
  look?: "realistic" | "illustrated"; // realistic = shaded roses and leaves (default), illustrated = flat cartoon style
  palette?: GardenPalette;
  flower?: FlowerColor; // realistic look: rose colour
  textColor?: string; // overrides the palette
  petal?: string; // any CSS hex colour for the roses
  vine?: string; // any CSS hex colour for stems and leaves
  density?: number; // 0.5 = few vines, 1 = normal, 2 = lush
  seed?: number; // change to get a different garden for the same text
  transparent?: boolean;
  sfx?: boolean; // sound effects (default on)
  sfxVolume?: number;
};

type P = { x: number; y: number };
type Leaf = { t: number; side: number; size: number; compound: boolean };
type Flower = { t: number; size: number; spin: number };
type Vine = {
  pts: P[];
  cum: number[];
  len: number;
  leaves: Leaf[];
  flowers: Flower[];
  thorns: { t: number; side: number }[];
  bud: number; // bud size at the tip, 0 = none
  phase: number;
  front: boolean;
  key: string;
};

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const GROW = 42; // frames a vine takes to reach full length
const STAGGER = 4;
const START = 10;

const hexRgb = (h: string) => {
  const s = h.replace("#", "");
  const f = s.length === 3 ? s.split("").map((c) => c + c).join("") : s;
  return [0, 2, 4].map((i) => parseInt(f.slice(i, i + 2), 16));
};
const mix = (a: string, b: string, t: number) => {
  const A = hexRgb(a);
  const B = hexRgb(b);
  return "#" + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, "0")).join("");
};
const isLight = (h: string) => {
  const [r, g, b] = hexRgb(h);
  return 0.299 * r + 0.587 * g + 0.114 * b > 150;
};

const bez = (a: P, b: P, c: P, d: P, t: number): P => {
  const u = 1 - t;
  return {
    x: u * u * u * a.x + 3 * u * u * t * b.x + 3 * u * t * t * c.x + t * t * t * d.x,
    y: u * u * u * a.y + 3 * u * u * t * b.y + 3 * u * t * t * c.y + t * t * t * d.y,
  };
};

const pointAt = (v: Vine, t: number): { p: P; angle: number } => {
  const target = t * v.len;
  let i = 1;
  while (i < v.cum.length - 1 && v.cum[i] < target) i++;
  const a = v.pts[i - 1];
  const b = v.pts[i];
  const segLen = v.cum[i] - v.cum[i - 1] || 1;
  const f = Math.min(1, Math.max(0, (target - v.cum[i - 1]) / segLen));
  return { p: { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f }, angle: Math.atan2(b.y - a.y, b.x - a.x) };
};

// Rough width of a character in em, so the text box can be sized before fonts are measured.

const buildVines = (
  seed: number,
  text: string,
  count: number,
  box: { x0: number; y0: number; w: number; h: number },
  W: number,
  H: number,
  fs: number,
  tendrils: boolean,
): Vine[] => {
  const cx = W / 2;
  const m = fs * 0.35; // keep vines inside the frame
  const vines: Vine[] = [];
  for (let i = 0; i < count; i++) {
    const r = (k: number) => random(`${seed}|${text}|${i}|${k}`);
    // sprout from the letters, spread evenly across the text with some jitter
    const start: P = {
      x: box.x0 + box.w * ((i + 0.2 + r(1) * 0.6) / count),
      y: box.y0 + box.h * (0.22 + r(2) * 0.56),
    };
    const up = i % 2 === 0 ? -1 : 1;
    let heading = Math.atan2(up * (0.6 + r(3)), (start.x - cx) / Math.max(box.w / 2, 1) + (r(4) - 0.5) * 0.8);
    const length = fs * (0.75 + r(5) * 0.85);
    const step = length / 3;
    const pts: P[] = [start];
    let p0 = start;
    for (let s = 0; s < 3; s++) {
      heading += (r(10 + s) - 0.5) * 1.2;
      const curl = (r(20 + s) - 0.5) * 1.8;
      let p3 = { x: p0.x + Math.cos(heading) * step, y: p0.y + Math.sin(heading) * step };
      if (p3.x < m || p3.x > W - m || p3.y < m || p3.y > H - m) {
        heading += Math.PI * 0.8; // turn back before leaving the frame
        p3 = { x: Math.min(W - m, Math.max(m, p0.x + Math.cos(heading) * step)), y: Math.min(H - m, Math.max(m, p0.y + Math.sin(heading) * step)) };
      }
      const c1 = { x: p0.x + Math.cos(heading - curl) * step * 0.55, y: p0.y + Math.sin(heading - curl) * step * 0.55 };
      const c2 = { x: p3.x - Math.cos(heading + curl) * step * 0.55, y: p3.y - Math.sin(heading + curl) * step * 0.55 };
      for (let k = 1; k <= 16; k++) pts.push(bez(p0, c1, c2, p3, k / 16));
      p0 = p3;
    }
    const endFlower = r(30) > 0.3;
    if (!endFlower && tendrils) {
      // finish with a small curling tendril
      const dir = r(31) > 0.5 ? 1 : -1;
      const rad = fs * (0.06 + r(32) * 0.05);
      const centerAngle = heading + (dir * Math.PI) / 2;
      const c = { x: p0.x + Math.cos(centerAngle) * rad, y: p0.y + Math.sin(centerAngle) * rad };
      const a0 = centerAngle + Math.PI;
      for (let k = 1; k <= 24; k++) {
        const t = k / 24;
        const ang = a0 + dir * t * Math.PI * 1.7;
        const rr = rad * (1 - t * 0.55);
        pts.push({ x: c.x + Math.cos(ang) * rr, y: c.y + Math.sin(ang) * rr });
      }
    }
    const cum = [0];
    for (let k = 1; k < pts.length; k++) cum.push(cum[k - 1] + Math.hypot(pts[k].x - pts[k - 1].x, pts[k].y - pts[k - 1].y));
    const leafCount = 3 + Math.floor(r(40) * 3);
    const leaves: Leaf[] = Array.from({ length: leafCount }, (_, k) => ({
      t: 0.16 + ((k + r(41 + k) * 0.6) / leafCount) * 0.7,
      side: k % 2 === 0 ? 1 : -1,
      size: fs * (0.17 + r(50 + k) * 0.1),
      compound: r(80 + k) > 0.45,
    }));
    const flowers: Flower[] = [];
    if (endFlower) flowers.push({ t: 1, size: fs * (0.24 + r(60) * 0.12), spin: r(61) * 360 });
    if (r(62) > 0.6) flowers.push({ t: 0.45 + r(63) * 0.2, size: fs * (0.17 + r(64) * 0.07), spin: r(65) * 360 });
    const thornCount = 2 + Math.floor(r(90) * 3);
    const thorns = Array.from({ length: thornCount }, (_, k) => ({ t: 0.08 + ((k + r(91 + k)) / thornCount) * 0.8, side: r(95 + k) > 0.5 ? 1 : -1 }));
    vines.push({
      pts,
      cum,
      len: cum[cum.length - 1],
      leaves,
      flowers,
      thorns,
      bud: !endFlower ? fs * (0.13 + r(33) * 0.05) : 0,
      phase: r(70) * Math.PI * 2,
      front: i % 2 === 1,
      key: `${seed}|${text}|${i}`,
    });
  }
  return vines;
};

/* ---------- illustrated look ---------- */

const FlatRose: React.FC<{ size: number; petal: string; line: string }> = ({ size, petal, line }) => {
  const ring = Array.from({ length: 6 }, (_, k) => (k / 6) * Math.PI * 2);
  const spiral = Array.from({ length: 40 }, (_, k) => {
    const t = k / 39;
    const a = t * Math.PI * 4.4;
    const rr = size * 0.06 + t * size * 0.5;
    return `${k === 0 ? "M" : "L"}${(Math.cos(a) * rr).toFixed(1)} ${(Math.sin(a) * rr).toFixed(1)}`;
  }).join(" ");
  const arc = (a: number, rr: number) => {
    const a1 = a - 0.5;
    const a2 = a + 0.5;
    return `M${Math.cos(a1) * rr} ${Math.sin(a1) * rr} A${rr} ${rr} 0 0 1 ${Math.cos(a2) * rr} ${Math.sin(a2) * rr}`;
  };
  return (
    <g>
      <circle r={size * 0.62} fill={petal} />
      {ring.map((a, k) => (
        <circle key={k} cx={Math.cos(a) * size * 0.45} cy={Math.sin(a) * size * 0.45} r={size * 0.48} fill={petal} />
      ))}
      <path d={spiral} fill="none" stroke={line} strokeWidth={size * 0.06} strokeLinecap="round" />
      {[0.4, 2.3, 4.2].map((a, k) => (
        <path key={k} d={arc(a, size * 0.78)} fill="none" stroke={line} strokeWidth={size * 0.05} strokeLinecap="round" />
      ))}
    </g>
  );
};

/* ---------- realistic look ---------- */

type Ids = { petal: string; petalIn: string; leaf: string; shade: string; shadow: string };

// A rose petal pointing up (-y) from its base at 0,0, with a soft dip at the tip.
const petalPath = (L: number, w: number) =>
  `M0 0 C${-w * 0.95} ${-L * 0.22} ${-w * 1.08} ${-L * 0.84} ${-w * 0.36} ${-L * 0.98} Q0 ${-L * 0.9} ${w * 0.36} ${-L * 0.98} C${w * 1.08} ${-L * 0.84} ${w * 0.95} ${-L * 0.22} 0 0 Z`;

// A serrated rose leaflet pointing along +x from 0,0.
const leafletPath = (L: number, W: number) => {
  const n = 18;
  const top: string[] = [];
  const bot: string[] = [];
  for (let k = 1; k < n; k++) {
    const t = k / n;
    const half = W * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.04)), 0.85) * (1 - 0.3 * t);
    const tooth = k % 2 === 1 ? W * 0.07 : 0;
    const x = t * L + (tooth ? L / n * 0.45 : 0);
    top.push(`${x.toFixed(1)} ${(-half - tooth).toFixed(1)}`);
    bot.push(`${x.toFixed(1)} ${(half + tooth).toFixed(1)}`);
  }
  return `M0 0 L${top.join(" L")} L${L.toFixed(1)} 0 L${bot.reverse().join(" L")} Z`;
};

const Leaflet: React.FC<{ L: number; ids: Ids; vein: string }> = ({ L, ids, vein }) => {
  const W = L * 0.3;
  return (
    <g>
      <path d={leafletPath(L, W)} fill={`url(#${ids.leaf})`} />
      <path d={`M${L * 0.02} 0 Q${L * 0.5} ${-W * 0.08} ${L * 0.94} 0`} fill="none" stroke={vein} strokeOpacity={0.75} strokeWidth={L * 0.022} strokeLinecap="round" />
      {[0.22, 0.4, 0.58, 0.74].map((t, k) => (
        <g key={k}>
          <path d={`M${t * L} 0 Q${(t + 0.08) * L} ${-W * 0.35} ${(t + 0.17) * L} ${-W * 0.7}`} fill="none" stroke={vein} strokeOpacity={0.4} strokeWidth={L * 0.011} />
          <path d={`M${t * L} 0 Q${(t + 0.08) * L} ${W * 0.35} ${(t + 0.17) * L} ${W * 0.7}`} fill="none" stroke={vein} strokeOpacity={0.4} strokeWidth={L * 0.011} />
        </g>
      ))}
    </g>
  );
};

const RealLeaf: React.FC<{ size: number; compound: boolean; ids: Ids; vein: string; stem: string }> = ({ size, compound, ids, vein, stem }) => {
  if (!compound) return <Leaflet L={size} ids={ids} vein={vein} />;
  // rose leaves grow as a small stalk with a leaflet at the end and a pair along the side
  const stalk = size * 0.55;
  const l = size * 0.7;
  return (
    <g>
      <path d={`M0 0 Q${stalk * 0.5} ${-size * 0.03} ${stalk} 0`} fill="none" stroke={stem} strokeWidth={size * 0.04} strokeLinecap="round" />
      <g transform={`translate(${stalk * 0.45} 0) rotate(-48)`}>
        <Leaflet L={l * 0.82} ids={ids} vein={vein} />
      </g>
      <g transform={`translate(${stalk * 0.45} 0) rotate(48)`}>
        <Leaflet L={l * 0.82} ids={ids} vein={vein} />
      </g>
      <g transform={`translate(${stalk} 0)`}>
        <Leaflet L={l} ids={ids} vein={vein} />
      </g>
    </g>
  );
};

const RINGS = [
  { n: 5, L: 1.0, w: 0.62, off: 0, delay: 0.42, inner: false },
  { n: 5, L: 0.8, w: 0.52, off: 36, delay: 0.3, inner: false },
  { n: 5, L: 0.6, w: 0.42, off: 14, delay: 0.16, inner: true },
  { n: 4, L: 0.42, w: 0.34, off: 52, delay: 0, inner: true },
];

// A rose seen from above: four rings of shaded petals that open from the centre outwards.
const RealRose: React.FC<{ R: number; open: number; ids: Ids; dark: string; mid: string; light: string; seedKey: string }> = ({ R, open, ids, dark, mid, light, seedKey }) => {
  const spiral = Array.from({ length: 34 }, (_, k) => {
    const t = k / 33;
    const a = t * Math.PI * 3.6;
    const rr = R * 0.03 + t * R * 0.24;
    return `${k === 0 ? "M" : "L"}${(Math.cos(a) * rr).toFixed(1)} ${(Math.sin(a) * rr).toFixed(1)}`;
  }).join(" ");
  return (
    <g>
      {RINGS.map((ring, ri) => {
        const o = Math.min(1, Math.max(0, (open - ring.delay) / (1 - ring.delay)));
        if (o <= 0) return null;
        return Array.from({ length: ring.n }, (_, k) => {
          const j = (n: number) => random(`${seedKey}|${ri}|${k}|${n}`);
          const ang = ring.off + (k * 360) / ring.n + (j(1) - 0.5) * 16;
          const L = R * ring.L * (0.9 + j(2) * 0.2);
          const w = R * ring.w * (0.9 + j(3) * 0.2);
          const s = 0.3 + 0.7 * o;
          const d = petalPath(L, w);
          return (
            <g key={`${ri}-${k}`} transform={`rotate(${ang}) scale(${s})`} opacity={Math.min(1, o * 3)}>
              <path d={d} fill={`url(#${ring.inner ? ids.petalIn : ids.petal})`} stroke={dark} strokeOpacity={0.5} strokeWidth={R * 0.014} />
              {/* lit, slightly curled petal rim */}
              <path d={d} fill="none" stroke={light} strokeOpacity={ring.inner ? 0.35 : 0.55} strokeWidth={R * 0.022} strokeLinecap="round" pathLength={1} strokeDasharray="0 0.27 0.46 0.27" />
            </g>
          );
        });
      })}
      <circle r={R * 0.22} fill={mid} />
      <path d={spiral} fill="none" stroke={dark} strokeOpacity={0.6} strokeWidth={R * 0.035} strokeLinecap="round" />
      <circle r={R * 0.62} fill={`url(#${ids.shade})`} />
    </g>
  );
};

// A closed rosebud pointing up (-y), wrapped in green sepals.
const RoseBud: React.FC<{ R: number; ids: Ids; dark: string }> = ({ R, ids, dark }) => {
  const bud = `M0 0 C${-R * 0.55} ${-R * 0.2} ${-R * 0.5} ${-R * 0.95} 0 ${-R * 1.25} C${R * 0.5} ${-R * 0.95} ${R * 0.55} ${-R * 0.2} 0 0 Z`;
  const sepal = (ang: number, L: number) => (
    <path
      transform={`rotate(${ang})`}
      d={`M0 0 C${-R * 0.2} ${-L * 0.3} ${-R * 0.12} ${-L * 0.8} 0 ${-L} C${R * 0.1} ${-L * 0.75} ${R * 0.2} ${-L * 0.3} 0 0 Z`}
      fill={`url(#${ids.leaf})`}
    />
  );
  return (
    <g>
      {sepal(-38, R * 0.9)}
      {sepal(38, R * 0.9)}
      <path d={bud} fill={`url(#${ids.petal})`} stroke={dark} strokeOpacity={0.4} strokeWidth={R * 0.03} />
      <path d={bud} transform={`translate(${R * 0.12} 0) scale(0.8)`} fill={`url(#${ids.petalIn})`} stroke={dark} strokeOpacity={0.4} strokeWidth={R * 0.03} />
      {sepal(-14, R * 0.7)}
      {sepal(16, R * 0.62)}
    </g>
  );
};

// Vines with leaves and roses grow out of the letters, then sway gently. Works for English and Bangla, any aspect ratio.
const TextGardenInner: React.FC<TextGardenProps> = ({
  text,
  look = "realistic",
  palette = "roseNoir",
  flower,
  textColor,
  petal,
  vine,
  density = 1,
  seed = 1,
  transparent = false,
  sfx = true,
  sfxVolume = 0.6,
}) => {
  const frame = useCurrentFrame();
  const { width, height, fps, durationInFrames } = useVideoConfig();
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const realistic = look !== "illustrated";
  const pal = GARDEN_PALETTES[palette] ?? GARDEN_PALETTES.roseNoir;
  const flat = { text: textColor ?? pal.text, petal: petal ?? pal.petal, line: pal.petalLine, vine: vine ?? pal.vine, bg: pal.bg };
  const rose = petal
    ? { dark: mix(petal, "#000000", 0.62), mid: petal, light: mix(petal, "#ffffff", 0.42) }
    : FLOWER_COLORS[flower ?? DEFAULT_FLOWER[palette] ?? "red"];
  const baseGreen = palette === "mono" ? GREY : GREEN;
  const green = vine
    ? { dark: mix(vine, "#000000", 0.55), mid: vine, light: mix(vine, "#ffffff", 0.4), stemDark: mix(vine, "#000000", 0.45), stemLight: mix(vine, "#ffffff", 0.35) }
    : baseGreen;

  const lines = text.split("\n");
  const L = langOf(text);
  const lineGraphemes = lines.map((l) => lineUnits(l, L));
  const maxEm = Math.max(1, ...lines.map((l) => measureEm(l, L.serif, 400)));
  const lineK = lineFor(L, 1.05);
  const fontSize = Math.min((width * 0.74) / maxEm, (height * 0.46) / (lines.length * lineK), Math.min(width, height) * 0.3);
  const lineH = fontSize * lineK;
  const box = { w: maxEm * fontSize, h: lines.length * lineH, x0: 0, y0: 0 };
  box.x0 = width / 2 - box.w / 2;
  box.y0 = height / 2 - box.h / 2;
  const totalChars = lineGraphemes.reduce((s, g) => s + g.filter((c) => c !== " ").length, 0);
  const count = Math.round(Math.min(18, Math.max(5, totalChars * 1.0 * density)));

  const vines = useMemo(
    () => buildVines(seed, text, count, box, width, height, fontSize, !realistic),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [seed, text, count, width, height, fontSize, realistic],
  );

  const out = interpolate(frame, [durationInFrames - 12, durationInFrames], [1, 0], clamp);
  const strokeW = fontSize * 0.03;
  const stemHalf = fontSize * 0.02;
  const lightBg = isLight(pal.bg);

  const defs = (ids: Ids) => (
    <defs>
      <linearGradient id={ids.petal} x1="0.5" y1="1" x2="0.5" y2="0">
        <stop offset="0" stopColor={rose.dark} />
        <stop offset="0.5" stopColor={rose.mid} />
        <stop offset="1" stopColor={rose.light} />
      </linearGradient>
      <linearGradient id={ids.petalIn} x1="0.5" y1="1" x2="0.5" y2="0">
        <stop offset="0" stopColor={rose.dark} />
        <stop offset="0.65" stopColor={mix(rose.mid, rose.dark, 0.25)} />
        <stop offset="1" stopColor={rose.mid} />
      </linearGradient>
      <linearGradient id={ids.leaf} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={green.light} />
        <stop offset="0.45" stopColor={green.mid} />
        <stop offset="1" stopColor={green.dark} />
      </linearGradient>
      <radialGradient id={ids.shade}>
        <stop offset="0" stopColor="#000000" stopOpacity={0.45} />
        <stop offset="0.55" stopColor="#000000" stopOpacity={0.12} />
        <stop offset="1" stopColor="#000000" stopOpacity={0} />
      </radialGradient>
      <filter id={ids.shadow} x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy={fontSize * 0.018} stdDeviation={fontSize * 0.022} floodColor="#000000" floodOpacity={lightBg && !transparent ? 0.3 : 0.55} />
      </filter>
    </defs>
  );

  const renderRealVine = (v: Vine, i: number, ids: Ids) => {
    const st = START + i * STAGGER;
    const grow = interpolate(frame, [st, st + GROW], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
    if (grow <= 0) return null;
    const sway = Math.sin(((frame / fps) * Math.PI * 2) / 3.6 + v.phase) * 2.2 * grow;
    const reach = (t: number) => st + GROW * (1 - Math.cbrt(1 - Math.min(t, 0.999)));
    const lcur = grow * v.len;

    // centre line up to the growing tip
    const cl: { p: P; c: number }[] = [];
    for (let k = 0; k < v.pts.length; k++) {
      if (v.cum[k] <= lcur) {
        cl.push({ p: v.pts[k], c: v.cum[k] });
      } else {
        const a = v.pts[k - 1];
        const b = v.pts[k];
        const f = (lcur - v.cum[k - 1]) / (v.cum[k] - v.cum[k - 1] || 1);
        cl.push({ p: { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f }, c: lcur });
        break;
      }
    }
    if (cl.length < 2) return null;
    // tapered stem: thick at the base, thin at the tip, with a lit side for a round look
    const left: string[] = [];
    const right: string[] = [];
    const hlL: string[] = [];
    const hlR: string[] = [];
    cl.forEach(({ p, c }, k) => {
      const a = cl[Math.max(0, k - 1)].p;
      const b = cl[Math.min(cl.length - 1, k + 1)].p;
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      let nx = -Math.sin(ang);
      let ny = Math.cos(ang);
      if (ny > 0) {
        nx = -nx;
        ny = -ny; // n always points up, towards the light
      }
      const half = stemHalf * (1 - 0.55 * (c / v.len)) * Math.min(1, Math.max(0.2, (lcur - c) / (stemHalf * 8)));
      left.push(`${(p.x + nx * half).toFixed(1)} ${(p.y + ny * half).toFixed(1)}`);
      right.push(`${(p.x - nx * half).toFixed(1)} ${(p.y - ny * half).toFixed(1)}`);
      const q = { x: p.x + nx * half * 0.42, y: p.y + ny * half * 0.42 };
      hlL.push(`${(q.x + nx * half * 0.25).toFixed(1)} ${(q.y + ny * half * 0.25).toFixed(1)}`);
      hlR.push(`${(q.x - nx * half * 0.25).toFixed(1)} ${(q.y - ny * half * 0.25).toFixed(1)}`);
    });
    const stem = `M${left.join(" L")} L${right.reverse().join(" L")} Z`;
    const highlight = `M${hlL.join(" L")} L${hlR.reverse().join(" L")} Z`;

    return (
      <g key={i} transform={`rotate(${sway} ${v.pts[0].x} ${v.pts[0].y})`}>
        <path d={stem} fill={green.stemDark} />
        <path d={highlight} fill={green.stemLight} opacity={0.6} />
        {v.thorns.map((th, k) => {
          if (th.t * v.len > lcur - stemHalf * 2) return null;
          const { p, angle } = pointAt(v, th.t);
          const w = stemHalf * (1 - 0.55 * th.t);
          const s = th.side;
          return (
            <path
              key={`t${k}`}
              transform={`translate(${p.x} ${p.y}) rotate(${(angle * 180) / Math.PI})`}
              d={`M${-w * 1.4} ${s * w * 0.6} L${w * 0.9} ${s * w * 0.6} L${-w * 1.9} ${s * w * 2.6} Z`}
              fill={mix(green.stemDark, rose.dark, 0.45)}
            />
          );
        })}
        {v.leaves.map((leaf, k) => {
          const s = spring({ frame: frame - reach(leaf.t), fps, config: { damping: 13, stiffness: 120 } });
          if (s <= 0.001) return null;
          const { p, angle } = pointAt(v, leaf.t);
          const deg = (angle * 180) / Math.PI + leaf.side * 50;
          return (
            <g key={k} transform={`translate(${p.x} ${p.y}) rotate(${deg}) scale(${s} ${s * (0.35 + 0.65 * s)})`}>
              <RealLeaf size={leaf.size * 1.15} compound={leaf.compound} ids={ids} vein={green.light} stem={green.stemDark} />
            </g>
          );
        })}
        {v.bud > 0 &&
          (() => {
            const s = spring({ frame: frame - reach(1) + 2, fps, config: { damping: 14, stiffness: 100 } });
            if (s <= 0.001) return null;
            const { p, angle } = pointAt(v, 1);
            return (
              <g transform={`translate(${p.x} ${p.y}) rotate(${(angle * 180) / Math.PI + 90}) scale(${s})`}>
                <RoseBud R={v.bud} ids={ids} dark={rose.dark} />
              </g>
            );
          })()}
        {v.flowers.map((f, k) => {
          const delay = reach(f.t) - 2;
          const open = interpolate(frame, [delay, delay + 34], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
          if (open <= 0) return null;
          const { p } = pointAt(v, f.t);
          const breathe = 1 + Math.sin(((frame / fps) * Math.PI * 2) / 4 + v.phase) * 0.015 * open;
          const rot = f.spin - (1 - open) * 50;
          // tilt each rose a little, as if seen from a slight angle
          const tiltAng = random(`${v.key}|${k}|tilt`) * 180;
          const squash = 0.72 + random(`${v.key}|${k}|sq`) * 0.22;
          return (
            <g key={`f${k}`} transform={`translate(${p.x} ${p.y}) rotate(${tiltAng}) scale(${breathe} ${breathe * squash}) rotate(${rot - tiltAng})`}>
              <RealRose R={f.size * 1.05} open={open} ids={ids} dark={rose.dark} mid={rose.mid} light={rose.light} seedKey={`${v.key}|${k}`} />
            </g>
          );
        })}
      </g>
    );
  };

  const renderFlatVine = (v: Vine, i: number) => {
    const st = START + i * STAGGER;
    const grow = interpolate(frame, [st, st + GROW], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
    if (grow <= 0) return null;
    const sway = Math.sin(((frame / fps) * Math.PI * 2) / 3.6 + v.phase) * 2.2 * grow;
    const d = v.pts.map((p, k) => `${k === 0 ? "M" : "L"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
    // the frame at which the vine tip reaches fraction t (inverse of the easing above)
    const reach = (t: number) => st + GROW * (1 - Math.cbrt(1 - Math.min(t, 0.999)));
    return (
      <g key={i} transform={`rotate(${sway} ${v.pts[0].x} ${v.pts[0].y})`}>
        <path d={d} fill="none" stroke={flat.vine} strokeWidth={strokeW} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - grow} />
        {v.leaves.map((leaf, k) => {
          const s = spring({ frame: frame - reach(leaf.t), fps, config: { damping: 11, stiffness: 140 } });
          if (s <= 0.001) return null;
          const { p, angle } = pointAt(v, leaf.t);
          const deg = (angle * 180) / Math.PI + leaf.side * 55;
          const L = leaf.size;
          const W = L * 0.32;
          return (
            <g key={k} transform={`translate(${p.x} ${p.y}) rotate(${deg}) scale(${s})`}>
              <path d={`M0 0 C${L * 0.3} ${-W} ${L * 0.72} ${-W} ${L} 0 C${L * 0.72} ${W} ${L * 0.3} ${W} 0 0 Z`} fill={flat.vine} />
              <path d={`M${L * 0.08} 0 L${L * 0.82} 0`} stroke={flat.bg} strokeOpacity={0.55} strokeWidth={L * 0.05} strokeLinecap="round" />
            </g>
          );
        })}
        {v.flowers.map((f, k) => {
          const s = spring({ frame: frame - reach(f.t) + 2, fps, config: { damping: 13, stiffness: 110 } });
          if (s <= 0.001) return null;
          const { p } = pointAt(v, f.t);
          const rot = f.spin - (1 - s) * 70;
          return (
            <g key={`f${k}`} transform={`translate(${p.x} ${p.y}) rotate(${rot}) scale(${s})`}>
              <FlatRose size={f.size} petal={flat.petal} line={flat.line} />
            </g>
          );
        })}
      </g>
    );
  };

  const renderLayer = (front: boolean) => {
    const pre = `${uid}${front ? "f" : "b"}`;
    const ids: Ids = { petal: `${pre}petal`, petalIn: `${pre}petalin`, leaf: `${pre}leaf`, shade: `${pre}shade`, shadow: `${pre}shadow` };
    return (
      <svg width={width} height={height} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
        {realistic && defs(ids)}
        <g filter={realistic ? `url(#${ids.shadow})` : undefined}>
          {vines.map((v, i) => (v.front !== front ? null : realistic ? renderRealVine(v, i, ids) : renderFlatVine(v, i)))}
        </g>
      </svg>
    );
  };

  let charIndex = 0;
  // sound: a magic breeze while the vines grow, bell-tree sparkle as the roses open
  const cues: Cue[] = [{ at: START - 4, file: "magic", v: 0.38 }, { at: START + GROW - 8, file: "bells", v: 0.34 }];

  return (
    <AbsoluteFill style={{ backgroundColor: transparent ? undefined : flat.bg }}>
      <AbsoluteFill style={{ opacity: out }}>
        {renderLayer(false)}
        <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
          <div
            style={{
              fontFamily: L.serif,
              direction: L.dir,
              fontSize,
              lineHeight: `${lineH}px`,
              color: flat.text,
              textAlign: "center",
              textShadow: realistic ? `0 ${fontSize * 0.015}px ${fontSize * 0.04}px rgba(0,0,0,${lightBg && !transparent ? 0.18 : 0.45})` : undefined,
            }}
          >
            {lineGraphemes.map((g, li) => (
              <div key={li} style={{ whiteSpace: "pre" }}>
                {g.map((c, ci) => {
                  const local = frame - charIndex++ * 1.6;
                  const p = interpolate(local, [0, 14], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
                  return (
                    <span key={ci} style={{ display: "inline-block", opacity: p, transform: `translateY(${(1 - p) * fontSize * 0.18}px)`, filter: `blur(${(1 - p) * 8}px)` }}>
                      {c}
                    </span>
                  );
                })}
              </div>
            ))}
          </div>
        </AbsoluteFill>
        {renderLayer(true)}
      </AbsoluteFill>
      <SfxCues cues={cues} sfx={sfx} sfxVolume={sfxVolume} boost={2.6} />
    </AbsoluteFill>
  );
};

export const TextGarden = withFonts(TextGardenInner, ["serif"]);
