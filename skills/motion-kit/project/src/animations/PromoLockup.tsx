import React, { useEffect, useState } from "react";
import {
  AbsoluteFill,
  CalculateMetadataFunction,
  Easing,
  Html5Audio,
  Img,
  Sequence,
  continueRender,
  delayRender,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { CameraMotionBlur } from "@remotion/motion-blur";
import { caps, clamp, fadeOut, inkOn } from "../components/kit";
import { collectText, langOf, lineFor, measureEm, trackFor, withFonts } from "../lang";

// Geometric heavy sans (Montserrat) for English and Russian; every other language gets its own heavy face
// (Anek Bangla, Anek Devanagari, Cairo, Noto Nastaliq Urdu, Noto Sans SC/JP/KR, Kanit…).
const BRAND_FAMILY = "MotionKitBrand";

export type PromoScene = {
  lines?: string[]; // one entry per line. *word* = accent colour. "Big {small|small}" = a big word with a small two-line stack beside it
  style?: "stack" | "ring" | "burst" | "logo"; // stack (default) builds a type block; ring: text or logo in a growing ring; burst: a word with sparks; logo: the logo on its own
  side?: string; // stack only: small vertical label left of the block (*word* is bigger and in accent)
  flood?: boolean; // from this scene on the background is the accent colour
  logo?: boolean; // ring: show the logo inside the ring instead of the first line
  ms?: number; // this scene's length (default sceneMs)
  from?: Array<"pop" | "below" | "above" | "left" | "right">; // stack: where each line comes from (default pop, below, left, below, right…)
  exit?: "drop" | "spin" | "left" | "dot" | "cut"; // how the scene leaves (default: into a dot before a ring, otherwise drop / spin / left in turn)
};

export type PromoLockupProps = {
  scenes: PromoScene[];
  cta?: { label: string; lines?: string[]; logo?: boolean }; // closing card; shows the logo on top when one is given
  sceneMs?: number; // default time per scene (1600)
  bg?: string; // background before the flood (white)
  ink?: string; // main text colour (near black)
  accent?: string; // brand colour (amber)
  uppercase?: boolean; // English only (true)
  logo?: string; // logo file in public/ (PNG with transparency or SVG) or an https URL
  font?: string; // brand font file in public/ (ttf, otf, woff, woff2) or an https URL; Bangla still uses Anek Bangla
  motionBlur?: boolean; // real motion blur on every move (true); turn off for faster drafts
  bpm?: number; // music tempo: scene lengths snap to whole beats and lines land on half beats
  sfx?: boolean; // built-in sound effects on every move (true): whooshes follow each line's direction, pop, hit, riser into the flood, sparkle, chime
  sfxVolume?: number; // 0-1 (0.6); lower it over a talking video
  music?: string; // music file in public/ or an https URL; loops under the whole promo with a short fade in and out
  musicVolume?: number; // 0-1 (0.5)
  transparent?: boolean;
};

const D = { sceneMs: 1600, bg: "#ffffff", ink: "#0d0d0d", accent: "#ffb400" };
const CTA_MS = 2600;
const OVERLAP = 4; // frames each scene starts before the previous one has left
const EXIT = 7; // frames of the whip-out
const FLOOD = 11; // frames the accent takes to cover the frame
const ENTER = 7; // frames a line takes to fly in (the reference lands lines in 4-6 frames)
const STAGGER = 7; // frames between lines of one block

// A scene's length in ms; with a bpm it snaps to whole beats (at least two).
const sceneMsOf = (s: PromoScene, p: Partial<PromoLockupProps>) => {
  const ms = s.ms ?? p.sceneMs ?? D.sceneMs;
  if (!p.bpm) return ms;
  const beat = 60000 / p.bpm;
  return Math.max(2, Math.round(ms / beat)) * beat;
};
const sceneFrames = (p: Partial<PromoLockupProps>, fps: number) =>
  (p.scenes?.length ? p.scenes : [{} as PromoScene]).map((s) => Math.round((sceneMsOf(s, p) / 1000) * fps));

// Start frame of every scene and of the CTA card (scenes overlap a little so nothing goes blank).
const timeline = (p: Partial<PromoLockupProps>, fps: number) => {
  const frames = sceneFrames(p, fps);
  const starts: number[] = [];
  let t = 0;
  frames.forEach((f, i) => {
    starts.push(i === 0 ? 0 : t - OVERLAP);
    t += f;
  });
  return { frames, starts, ctaStart: t - OVERLAP };
};

export const promoLockupSeconds = (props: Partial<PromoLockupProps> | Record<string, unknown>) => {
  const p = props as Partial<PromoLockupProps>;
  const ms = (p.scenes?.length ? p.scenes : [{} as PromoScene]).reduce((a, s) => a + sceneMsOf(s, p), 0);
  return (ms + (p.cta ? CTA_MS : 400)) / 1000;
};

export const calculatePromoLockupMetadata: CalculateMetadataFunction<PromoLockupProps> = ({ props }) => ({
  durationInFrames: Math.round(promoLockupSeconds(props) * 30),
});

const srcOf = (s: string) => (/^(https?:|data:|blob:)/.test(s) ? s : staticFile(s));

// ---------- real glyph widths, so any font (also a brand font) fits the frame ----------
const emWidth = (text: string, family: string, weight: number) => measureEm(text, family, weight);
const lineK = (text: string) => lineFor(langOf(text), 0.86);

type Parsed = { main: string; small: string[] };
const parse = (line: string): Parsed => {
  const m = line.match(/^(.*?)\s*\{([^}]*)\}\s*$/);
  return m ? { main: m[1], small: m[2].split("|").map((t) => t.trim()).filter(Boolean) } : { main: line, small: [] };
};
const plain = (t: string) => t.replace(/\*/g, "");
const SMALL = 0.3; // small stack size relative to the big word

const pieces = (line: string) =>
  line
    .split(/(\*[^*]+\*)/)
    .filter(Boolean)
    .map((p) => (p.length > 2 && p.startsWith("*") && p.endsWith("*") ? { t: p.slice(1, -1), a: true } : { t: p, a: false }));

type Look = { family: string; weight: number; ink: string; accent: string; upper: boolean };

const Txt: React.FC<{ text: string; size: number; look: Look; weight?: number; style?: React.CSSProperties; accentScale?: number }> = ({
  text,
  size,
  look,
  weight,
  style,
  accentScale = 1,
}) => {
  const L = langOf(text);
  return (
    <div
      style={{
        fontFamily: look.family,
        fontWeight: weight ?? look.weight,
        fontSize: size,
        lineHeight: lineFor(L, 0.86),
        letterSpacing: trackFor(L, "-0.02em"),
        direction: L.dir,
        whiteSpace: "pre",
        color: look.ink,
        ...style,
      }}
    >
      {pieces(text).map((p, i) => (
        <span key={i} style={{ color: p.a ? look.accent : undefined, fontSize: p.a && accentScale !== 1 ? `${accentScale}em` : undefined }}>
          {caps(p.t, look.upper)}
        </span>
      ))}
    </div>
  );
};

const ease = Easing.bezier(0.1, 0.85, 0.15, 1); // fast start, long soft landing
const prog = (f: number, start: number, len: number, e: (t: number) => number = ease) =>
  interpolate(f, [start, start + len], [0, 1], { ...clamp, easing: e });

type ExitKind = NonNullable<PromoScene["exit"]>;
// How a block leaves, as measured on the reference: it drops with a vertical streak, spins away, slides off left,
// or shrinks into an accent dot that becomes the next ring. Motion blur turns each into a streak.
const exitStyle = (kind: ExitKind, local: number, len: number, last: boolean): React.CSSProperties => {
  if (last || kind === "cut") return {};
  const p = prog(local, len - EXIT, EXIT, Easing.in(Easing.cubic));
  if (p <= 0) return {};
  if (kind === "drop") return { transform: `translateY(${p * 55}%) scale(${1 - p * 0.55})`, opacity: 1 - p * p };
  if (kind === "spin") return { transform: `translate(${-p * 22}%, ${-p * 18}%) rotate(${-p * 75}deg) scale(${1 - p * 0.35})`, opacity: 1 - p * p };
  if (kind === "left") return { transform: `translateX(${-p * 80}%) scale(${1 - p * 0.5})`, opacity: 1 - p * p };
  // dot: the text shrinks into the centre while an accent dot grows over it
  return { transform: `scale(${1 - p * 0.8})`, opacity: 1 - p };
};

type Kind = "left" | "right" | "up" | "down" | "zoom";
const KIND: Record<string, Kind> = { pop: "zoom", below: "up", above: "down", left: "left", right: "right" };
const AUTO_KINDS: Kind[] = ["zoom", "up", "left", "up", "right", "down"];
// A line arriving: pops up from small, rises from below, drops from above, or flies in from a side.
const entry = (kind: Kind, p: number, size: number, width: number): React.CSSProperties => {
  const q = 1 - p;
  if (kind === "zoom") return { transform: `scale(${0.45 + 0.55 * p})`, opacity: Math.min(1, p * 3) };
  if (kind === "up") return { transform: `translateY(${q * size * 3}px)`, opacity: p > 0 ? 1 : 0 };
  if (kind === "down") return { transform: `translateY(${-q * size * 3}px)`, opacity: p > 0 ? 1 : 0 };
  return { transform: `translateX(${(kind === "left" ? -1 : 1) * q * width * 0.75}px)`, opacity: p > 0 ? 1 : 0 };
};
const popEase = Easing.bezier(0.2, 1.4, 0.4, 1); // the first word overshoots a touch

// A big part and, optionally, a small two-line stack beside it.
const LineBody: React.FC<{ line: string; size: number; look: Look; smallShift?: number }> = ({ line, size, look, smallShift = 0 }) => {
  const { main, small } = parse(line);
  if (!main.trim() && small.length)
    return (
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
        {small.map((t, i) => (
          <Txt key={i} text={t} size={size} look={look} />
        ))}
      </div>
    );
  return (
    <div style={{ display: "flex", alignItems: "flex-start", gap: size * 0.08 }}>
      <Txt text={main} size={size} look={look} />
      {small.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", paddingTop: size * 0.06, overflow: "hidden" }}>
          {small.map((t, i) => (
            <Txt key={i} text={t} size={size * SMALL} look={look} weight={800} style={{ lineHeight: 1.02, transform: `translateY(${smallShift * 160}%)` }} />
          ))}
        </div>
      )}
    </div>
  );
};

// Width of a lockup line in em of its big size.
const lineEm = (line: string, look: Look) => {
  const { main, small } = parse(line);
  const em = (t: string, wgt = look.weight) => emWidth(caps(plain(t), look.upper), look.family, wgt);
  if (!main.trim() && small.length) return Math.max(...small.map((t) => em(t)));
  const w = em(main);
  if (!small.length) return w;
  return w + 0.08 + SMALL * Math.max(...small.map((t) => emWidth(caps(plain(t), look.upper), look.family, 800)));
};
// The min size never pushes a long line (Tamil, Malayalam, German…) past `hard` pixels wide.
const fitLine = (line: string, target: number, min: number, max: number, look: Look, hard = target * 1.45) => {
  const em = lineEm(line, look);
  return Math.max(Math.min(min, hard / em), Math.min(max, target / em));
};

type SceneCtx = {
  local: number;
  len: number;
  last: boolean;
  flooded: boolean;
  look: Look;
  width: number;
  height: number;
  fps: number;
  bg: string;
  accent: string;
  logo?: string;
  transparent: boolean;
  wait: number;
  exit: ExitKind;
  fromDot: boolean; // the previous scene shrank into a dot (a ring then opens from it)
  stagger: number;
};

const Stack: React.FC<{ s: PromoScene; c: SceneCtx }> = ({ s, c }) => {
  const { local, len, look, width, height } = c;
  const u = Math.min(width, height);
  const lines = s.lines?.length ? s.lines : [" "];
  const target = width * (s.side ? 0.5 : 0.58);
  const sizes = lines.map((l) => fitLine(l, target, u * 0.07, u * 0.21, look));
  const blockH = sizes.reduce((a, z, i) => a + z * lineK(lines[i]), 0);
  const sideLen = emWidth(caps(plain(s.side ?? ""), look.upper), look.family, 800);
  const sideSize = Math.max(u * 0.026, Math.min(u * 0.05, (blockH * 0.92) / Math.max(1.5, sideLen)));
  const sideP = prog(local, 0, 11, Easing.out(Easing.cubic));
  const kinds = kindsOf(s, lines.length);
  const start = s.side ? 6 : 0;
  const ps = lines.map((_, i) => prog(local, start + i * c.stagger, ENTER, kinds[i] === "zoom" ? popEase : ease));
  // the block stays centred while it builds: lines that have not arrived yet take no room
  const lineH = sizes.map((z, i) => z * lineK(lines[i]));
  return (
    <div style={{ display: "flex", alignItems: "stretch", gap: u * 0.014, ...exitStyle(c.exit, local, len, c.last) }}>
      {s.side && (
        <div style={{ display: "flex", alignItems: "flex-end", clipPath: `inset(${(1 - sideP) * 100}% 0 0 0)` }}>
          <Txt
            text={s.side}
            size={sideSize}
            look={{ ...look, upper: false }}
            weight={800}
            accentScale={1.7}
            style={{ writingMode: "vertical-rl", textOrientation: "sideways", transform: "rotate(180deg)", lineHeight: lineFor(langOf(s.side), 0.95), textTransform: look.upper ? "uppercase" : undefined }}
          />
        </div>
      )}
      <div style={{ display: "flex", flexDirection: "column", alignItems: s.side ? "flex-start" : "center" }}>
        {lines.map((l, i) => {
          const pSmall = prog(local, start + i * c.stagger + 4, ENTER);
          return (
            <div key={i} style={{ ...entry(kinds[i], ps[i], sizes[i], width), marginBottom: -lineH[i] * (1 - Math.min(1, ps[i])) }}>
              <LineBody line={l} size={sizes[i]} look={look} smallShift={1 - pSmall} />
            </div>
          );
        })}
      </div>
    </div>
  );
};

const LogoImg: React.FC<{ src: string; height: number; maxWidth: number; local: number; shineAt: number }> = ({ src, height, maxWidth, local, shineAt }) => {
  const shine = prog(local, shineAt, 18, Easing.inOut(Easing.cubic));
  const url = srcOf(src);
  return (
    <div style={{ position: "relative", display: "inline-block", lineHeight: 0 }}>
      <Img src={url} style={{ height, maxWidth, objectFit: "contain", display: "block" }} />
      {shine > 0 && shine < 1 && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: "linear-gradient(105deg, transparent 38%, rgba(255,255,255,0.9) 50%, transparent 62%)",
            backgroundSize: "260% 100%",
            backgroundPosition: `${(1 - shine) * 130 - 15}% 0`,
            WebkitMaskImage: `url("${url}")`,
            WebkitMaskSize: "contain",
            WebkitMaskRepeat: "no-repeat",
            WebkitMaskPosition: "center",
            maskImage: `url("${url}")`,
            maskSize: "contain",
            maskRepeat: "no-repeat",
            maskPosition: "center",
            mixBlendMode: "screen",
          }}
        />
      )}
    </div>
  );
};

const Ring: React.FC<{ s: PromoScene; c: SceneCtx }> = ({ s, c }) => {
  const { local, len, look, width, height, fps, flooded } = c;
  const u = Math.min(width, height);
  const lines = s.lines ?? [];
  const showLogo = !!(s.logo && c.logo);
  const Dm = Math.min(width * 0.8, height * 0.62);
  const T = Dm * 0.1;
  const grow = spring({ frame: local, fps, config: { damping: 14, mass: 0.8, stiffness: 120 } });
  const dot0 = c.fromDot ? u * 0.1 : 0; // opens from the dot the previous scene shrank into
  const out = c.last ? 0 : prog(local, len - EXIT - OVERLAP, EXIT, Easing.in(Easing.cubic)); // gone before the next scene lands
  const drift = 1 + 0.03 * (local / len);
  // the ring keeps its thickness while it grows, so it opens from a solid dot
  const diam = Math.max(0, (dot0 + (Dm - dot0) * grow) * drift * (1 - out));
  const fill = flooded || showLogo ? "#ffffff" : c.bg;
  const ringColor = flooded ? "#ffffff" : c.accent;
  const hollow = c.transparent && !showLogo && !flooded; // overlay: the ring is empty, so the text sits on the footage
  const inner: Look = hollow ? look : { ...look, ink: inkOn(fill), accent: c.accent };
  // "Logo|2D|3D" = words that take turns inside the ring, pushed in from the right
  const words = (lines[0] ?? " ").split("|").map((w) => w.trim()).filter(Boolean);
  const main = showLogo ? 0 : Math.min(...words.map((w) => fitLine(w, Dm * 0.58, u * 0.05, Dm * 0.26, inner)));
  const hold = len - EXIT - OVERLAP - 12;
  const seg = Math.max(1, hold / Math.max(1, words.length));
  const subLine = showLogo ? lines[0] : lines[1];
  const sub = subLine ? Math.max(u * 0.032, Math.min((main || Dm * 0.2) * 0.36, fitLine(subLine, Dm * 0.56, u * 0.02, u * 0.06, inner))) : 0;
  const pm = prog(local, 4, 10, Easing.out(Easing.exp));
  const pSub = prog(local, 14, 10);
  return (
    <div
      style={{
        width: diam,
        height: diam,
        borderRadius: "50%",
        border: `${Math.min(T, diam / 2)}px solid ${ringColor}`,
        background: hollow ? undefined : fill,
        boxSizing: "border-box",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "center",
        overflow: "hidden",
      }}
    >
      <div style={{ position: "relative", transform: `translateY(${-pSub * sub * 0.55}px) scale(${(0.05 + pm * 0.95) * (1 - out * 0.6)})`, opacity: Math.min(1, pm * 3) }}>
        {showLogo ? (
          <LogoImg src={c.logo!} height={Dm * 0.3} maxWidth={Dm * 0.64} local={local} shineAt={16} />
        ) : (
          <>
            {/* invisible widest word keeps the ring's layout steady while the words take turns */}
            <div style={{ visibility: "hidden" }}>
              <Txt text={words.reduce((x, y) => (plain(y).length > plain(x).length ? y : x))} size={main} look={inner} />
            </div>
            {words.map((w, k) => {
              const pin = k === 0 ? 1 : prog(local, 12 + seg * k, 7);
              const pout = k === words.length - 1 ? 0 : prog(local, 12 + seg * (k + 1), 7);
              if (pin <= 0 || pout >= 1) return null;
              const x = (1 - pin) * Dm * 0.9 - pout * Dm * 0.9;
              return (
                <div key={k} style={{ position: "absolute", left: "50%", top: 0, transform: `translateX(calc(-50% + ${x}px))` }}>
                  <Txt text={w} size={main} look={inner} />
                </div>
              );
            })}
          </>
        )}
      </div>
      {subLine && (
        <div style={{ overflow: "hidden", transform: `translateY(${-pSub * sub * 0.2}px)`, marginTop: sub * 0.1 }}>
          <Txt text={subLine} size={sub} look={inner} weight={600} style={{ transform: `translateY(${(1 - pSub) * 110}%)`, lineHeight: 1.15 }} />
        </div>
      )}
    </div>
  );
};

const Burst: React.FC<{ s: PromoScene; c: SceneCtx }> = ({ s, c }) => {
  const { local, len, look, width, height, flooded } = c;
  const u = Math.min(width, height);
  const lines = s.lines?.length ? s.lines : [" "];
  const main = fitLine(lines[0], width * 0.56, u * 0.08, u * 0.2, look);
  const pop = prog(local, 0, 8, Easing.out(Easing.exp));
  const q = prog(local, 0, 15, Easing.out(Easing.cubic));
  const rayFade = interpolate(q, [0.45, 1], [1, 0], clamp);
  const rays = 12;
  const rayColor = flooded ? look.ink : c.accent;
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", ...exitStyle(c.exit, local, len, c.last) }}>
      <div style={{ position: "relative" }}>
        {Array.from({ length: rays }, (_, k) => {
          const a = (k / rays) * 360 + 8;
          const r = main * (0.95 + q * 1.15);
          return (
            <div
              key={k}
              style={{
                position: "absolute",
                left: "50%",
                top: "50%",
                width: Math.max(2, main * 0.028),
                height: main * 0.3 * (1 - q * 0.6),
                background: rayColor,
                borderRadius: 99,
                opacity: rayFade,
                transform: `translate(-50%, -50%) rotate(${a}deg) translateY(${-r}px)`,
              }}
            />
          );
        })}
        <Txt text={lines[0]} size={main} look={look} style={{ transform: `scale(${1 + (1 - pop) * 0.3})`, opacity: Math.min(1, pop * 2.5) }} />
      </div>
      {lines.slice(1).map((l, i) => {
        const size = fitLine(l, width * 0.5, u * 0.05, main * 0.62, look);
        const p = prog(local, 8 + i * 5, 10);
        const ps = prog(local, 13 + i * 5, 10);
        return (
          // drops down out from under the line above
          <div key={i} style={{ overflow: "hidden" }}>
            <div style={{ transform: `translateY(${(p - 1) * 105}%)` }}>
              <LineBody line={l} size={size} look={look} smallShift={1 - ps} />
            </div>
          </div>
        );
      })}
    </div>
  );
};

const LogoScene: React.FC<{ s: PromoScene; c: SceneCtx }> = ({ s, c }) => {
  const { local, len, look, width, height, fps } = c;
  const u = Math.min(width, height);
  const pop = spring({ frame: local, fps, config: { damping: 14, mass: 0.7 } });
  const lines = s.lines ?? [];
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: u * 0.035, ...exitStyle(c.exit, local, len, c.last) }}>
      <div style={{ transform: `scale(${0.6 + pop * 0.4})`, opacity: Math.min(1, pop * 2), filter: pop < 0.9 ? `blur(${(1 - pop) * 12}px)` : undefined }}>
        {c.logo ? (
          <LogoImg src={c.logo} height={Math.min(height * 0.2, width * 0.34)} maxWidth={width * 0.7} local={local} shineAt={10} />
        ) : (
          <Txt text={lines[0] ?? "LOGO"} size={u * 0.14} look={look} />
        )}
      </div>
      {lines.slice(c.logo ? 0 : 1).map((l, i) => {
        const size = fitLine(l, width * 0.6, u * 0.035, u * 0.07, look);
        const p = prog(local, 12 + i * 4, 10);
        return (
          <div key={i} style={{ overflow: "hidden" }}>
            <div style={{ transform: `translateY(${(1 - p) * 110}%)` }}>
              <LineBody line={l} size={size} look={look} />
            </div>
          </div>
        );
      })}
    </div>
  );
};

const Cta: React.FC<{ cta: NonNullable<PromoLockupProps["cta"]>; c: SceneCtx }> = ({ cta, c }) => {
  const { local, look, width, height } = c;
  const u = Math.min(width, height);
  const lines = (cta.lines ?? []).slice(0, 4);
  const box = "#ffffff";
  const boxLook: Look = { ...look, ink: inkOn(box) };
  const lineLook: Look = { ...look, upper: false };
  const label = fitLine(cta.label, width * 0.5, u * 0.06, u * 0.12, boxLook);
  const lineSize = Math.min(label * 0.9, ...lines.map((l) => fitLine(l, width * 0.8, u * 0.04, u * 0.09, { ...lineLook, weight: 800 }, width * 0.9)));
  const showLogo = !!c.logo && cta.logo !== false;
  const w = c.wait; // the card waits for the flood only when the flood starts with it
  const pl = prog(local, w - 4, 12, Easing.out(Easing.back(1.6)));
  const pb = prog(local, w, 9, Easing.out(Easing.cubic));
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: label * 0.4 }}>
      {showLogo && (
        <div style={{ transform: `scale(${pl})`, opacity: Math.min(1, pl * 2) }}>
          <LogoImg src={c.logo!} height={Math.max(label * 2.4, u * 0.12)} maxWidth={width * 0.6} local={local} shineAt={w + 14} />
        </div>
      )}
      <div style={{ background: box, padding: `${label * 0.16}px ${label * 0.42}px`, opacity: pb, transform: `scale(${0.9 + 0.1 * pb})` }}>
        <Txt text={cta.label} size={label} look={boxLook} />
      </div>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: lineSize * 0.2 }}>
        {lines.map((l, i) => {
          const p = prog(local, w + 5 + i * 3, ENTER);
          return <Txt key={i} text={l} size={lineSize} look={lineLook} weight={800} style={{ lineHeight: 1.1, ...entry("right", p, lineSize, width) }} />;
        })}
      </div>
    </div>
  );
};

type Inner = Required<Pick<PromoLockupProps, "scenes" | "sceneMs" | "bg" | "ink" | "accent" | "uppercase" | "transparent">> &
  Pick<PromoLockupProps, "cta" | "logo" | "bpm"> & { family: string; weight: number };

const floodStart = (p: Partial<PromoLockupProps>, fps: number) => {
  const { starts, ctaStart } = timeline(p, fps);
  const at = (p.scenes ?? []).findIndex((s) => s.flood);
  return at < 0 ? (p.cta ? ctaStart : Infinity) : starts[at];
};

// with a bpm, lines of a block land on half beats
const staggerOf = (p: Partial<PromoLockupProps>, fps: number) => (p.bpm ? Math.max(4, Math.round((30 / p.bpm) * fps)) : STAGGER);
const exitKindOf = (scenes: PromoScene[], i: number): ExitKind => {
  const s = scenes[i];
  if (s.exit) return s.exit;
  if (scenes[i + 1]?.style === "ring" && (s.style ?? "stack") !== "ring") return "dot";
  return (["drop", "spin", "left"] as ExitKind[])[i % 3];
};
const kindsOf = (s: PromoScene, n: number): Kind[] => Array.from({ length: n }, (_, i) => KIND[s.from?.[i] ?? ""] ?? AUTO_KINDS[i % AUTO_KINDS.length]);

// ---------- sound: every cue sits on the frame its move happens, so the sound always matches the picture ----------
type Cue = { at: number; file: string; vol: number };
const WHOOSH: Record<Kind, string> = { left: "whoosh-left", right: "whoosh-right", up: "whoosh-up", down: "whoosh-down", zoom: "pop" };
const soundCues = (p: Inner, fps: number): Cue[] => {
  const { frames, starts, ctaStart } = timeline(p, fps);
  const stagger = staggerOf(p, fps);
  const cues: Cue[] = [];
  const add = (at: number, file: string, vol = 1) => cues.push({ at: Math.max(0, Math.round(at)), file, vol });
  // a whoosh peaks ~2 frames after it starts, so it is cued just before the move
  const whoosh = (at: number, kind: Kind, vol = 0.8) => add(kind === "zoom" ? at : at - 2, WHOOSH[kind], kind === "zoom" ? 1 : vol);
  p.scenes.forEach((s, i) => {
    const S = starts[i];
    const len = frames[i] + (i === 0 ? 0 : OVERLAP);
    const last = i === p.scenes.length - 1 && !p.cta;
    const style = s.style ?? "stack";
    const lines = s.lines ?? [];
    if (style === "stack") {
      const start = s.side ? 6 : 0;
      if (s.side) add(S, "tick", 0.7);
      kindsOf(s, Math.max(1, lines.length)).forEach((k, j) => whoosh(S + start + j * stagger, k, j === 0 ? 0.9 : 0.75));
    } else if (style === "ring") {
      add(S, "hit", 0.75);
      add(S + 4, "pop", 0.5);
      if (s.logo && p.logo) add(S + 16, "chime", 0.8);
      if ((s.logo && p.logo ? lines[0] : lines[1])) add(S + 14, "tick", 0.6);
      const words = (lines[0] ?? "").split("|").filter((w) => w.trim());
      const seg = Math.max(1, (len - EXIT - OVERLAP - 12) / Math.max(1, words.length));
      for (let k = 1; k < words.length; k++) whoosh(S + 12 + seg * k, "right", 0.55);
      if (!last) add(S + len - EXIT - OVERLAP - 3, "whoosh-out", 0.45);
    } else if (style === "burst") {
      add(S, "hit", 0.9);
      add(S + 1, "sparkle", 0.8);
      lines.slice(1).forEach((_, j) => whoosh(S + 8 + j * 5, "down", 0.45));
    } else {
      add(S, "pop", 0.9);
      if (p.logo) add(S + 10, "chime", 0.8);
      lines.forEach((_, j) => add(S + 12 + j * 4, "tick", 0.6));
    }
    const exit = exitKindOf(p.scenes, i);
    if (!last && style !== "ring") {
      if (exit === "dot") add(S + len - EXIT + 1, "pop", 0.8);
      else if (exit !== "cut") add(S + len - EXIT - 4, "whoosh-out", 0.7);
    }
  });
  const fl = p.transparent ? Infinity : floodStart(p, fps);
  if (Number.isFinite(fl)) {
    // the riser swells into the moment the colour starts to spread; the hit lands with it
    add(fl - 12, "riser", 0.7);
    add(fl, "hit", 0.85);
  }
  if (p.cta) {
    const w = !p.transparent && p.scenes.every((s) => !s.flood) ? FLOOD : 0;
    if (p.logo && p.cta.logo !== false) {
      add(ctaStart + w - 4, "pop", 0.8);
      add(ctaStart + w + 14, "chime", 0.9);
    }
    add(ctaStart + w, "hit", 0.6);
    if (p.cta.lines?.length) whoosh(ctaStart + w + 5, "right", 0.6);
  }
  // one sound of a kind at a time: drop repeats closer than 4 frames, keep the louder
  cues.sort((a, b) => a.at - b.at || b.vol - a.vol);
  return cues.filter((c, k) => !cues.slice(0, k).some((d) => d.file === c.file && c.at - d.at < 4) && !(c.file === "hit" && cues.slice(0, k).some((d) => d.file === "hit" && c.at - d.at < 12)));
};

const Sound: React.FC<{ p: Inner; sfx: boolean; sfxVolume: number; music?: string; musicVolume: number }> = ({ p, sfx, sfxVolume, music, musicVolume }) => {
  const { fps, durationInFrames } = useVideoConfig();
  const cues = sfx ? soundCues(p, fps) : [];
  return (
    <>
      {music && (
        <Html5Audio
          src={srcOf(music)}
          loop
          volume={(f) => musicVolume * Math.min(1, f / 8, Math.max(0, (durationInFrames - f) / 24))}
        />
      )}
      {cues
        .filter((c) => c.at < durationInFrames)
        .map((c, k) => (
          <Sequence key={k} from={c.at} durationInFrames={Math.min(Math.round(fps * 2.2), durationInFrames - c.at)} layout="none">
            <Html5Audio src={staticFile(`sfx/${c.file}.wav`)} volume={Math.min(1, c.vol * sfxVolume * 1.13)} />
          </Sequence>
        ))}
    </>
  );
};

const Scenes: React.FC<Inner> = (p) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const { frames, starts, ctaStart } = timeline(p, fps);
  const flooded = !p.transparent && frame >= floodStart(p, fps); // an overlay has no flood, so its colours never switch
  const inkNow = flooded ? inkOn(p.accent) : p.ink;
  const look: Look = {
    family: p.family,
    weight: p.weight,
    ink: inkNow,
    accent: flooded ? (inkNow === "#ffffff" ? "#ffd84d" : "#ffffff") : p.accent,
    upper: p.uppercase,
  };
  const floodsWithCta = !p.transparent && p.scenes.every((s) => !s.flood);
  const stagger = staggerOf(p, fps);
  const base = { flooded, look, width, height, fps, bg: p.bg, accent: p.accent, logo: p.logo, transparent: p.transparent, wait: 0, stagger, fromDot: false, exit: "drop" as ExitKind };
  const exitOf = (i: number) => exitKindOf(p.scenes, i);
  const u = Math.min(width, height);

  const nodes: React.ReactNode[] = [];
  p.scenes.forEach((s, i) => {
    const len = frames[i] + (i === 0 ? 0 : OVERLAP);
    const local = frame - starts[i];
    if (local < 0 || local >= len) return;
    const last = i === p.scenes.length - 1 && !p.cta;
    const exit = exitOf(i);
    const c: SceneCtx = { ...base, local, len, last, exit, fromDot: i > 0 && exitOf(i - 1) === "dot" };
    const style = s.style ?? "stack";
    nodes.push(
      <AbsoluteFill key={i} style={{ justifyContent: "center", alignItems: "center" }}>
        {style === "ring" ? <Ring s={s} c={c} /> : style === "burst" ? <Burst s={s} c={c} /> : style === "logo" ? <LogoScene s={s} c={c} /> : <Stack s={s} c={c} />}
      </AbsoluteFill>,
    );
    if (exit === "dot" && !last) {
      // the accent dot grows over the shrinking text, then the ring opens from it
      const pd = prog(local, len - EXIT, EXIT - 2, Easing.out(Easing.back(1.8)));
      if (pd > 0)
        nodes.push(
          <AbsoluteFill key={`dot${i}`} style={{ justifyContent: "center", alignItems: "center" }}>
            <div style={{ width: u * 0.1 * pd, height: u * 0.1 * pd, borderRadius: "50%", background: flooded ? "#ffffff" : p.accent }} />
          </AbsoluteFill>,
        );
    }
  });
  if (p.cta && frame >= ctaStart) {
    const c: SceneCtx = { ...base, local: frame - ctaStart, len: 9999, last: true, wait: floodsWithCta ? FLOOD : 0 };
    nodes.push(
      <AbsoluteFill key="cta" style={{ justifyContent: "center", alignItems: "center" }}>
        <Cta cta={p.cta} c={c} />
      </AbsoluteFill>,
    );
  }
  return <AbsoluteFill style={{ overflow: "hidden" }}>{nodes}</AbsoluteFill>;
};

const Flood: React.FC<{ p: Partial<PromoLockupProps>; accent: string }> = ({ p, accent }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const start = floodStart(p, fps);
  const k = interpolate(frame, [start, start + FLOOD], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  if (k <= 0) return null;
  return <AbsoluteFill style={{ background: accent, clipPath: `circle(${k * Math.hypot(width, height) * 0.56}px at 50% 50%)` }} />;
};

// Loads a brand font file once; the render waits until it is ready.
const useBrandFont = (font?: string) => {
  const [handle] = useState(() => (font ? delayRender(`brand font ${font}`) : null));
  const [ready, setReady] = useState(!font);
  useEffect(() => {
    if (!font || handle === null) return;
    const face = new FontFace(BRAND_FAMILY, `url("${srcOf(font)}")`, { weight: "100 900" });
    face
      .load()
      .then((f) => {
        (document.fonts as unknown as { add: (x: FontFace) => void }).add(f);
        setReady(true);
        continueRender(handle);
      })
      .catch((e) => {
        console.error("Brand font failed to load, using the default font", e);
        setReady(true);
        continueRender(handle);
      });
  }, [font, handle]);
  return ready;
};

// Multi-scene kinetic-typography promo: type lockups fly in with motion blur and whip away,
// a ring opens from a dot, a word bursts with sparks, the accent floods the frame and a contact card closes.
// Logo and brand font are optional.
const PromoLockupInner: React.FC<PromoLockupProps> = (props) => {
  const { durationInFrames } = useVideoConfig();
  const frame = useCurrentFrame();
  const ready = useBrandFont(props.font);
  const scenes = props.scenes?.length ? props.scenes : [{ lines: ["Your *story*"] }];
  const base = langOf(collectText([scenes, props.cta]).join(" ")).promo;
  const inner: Inner = {
    scenes,
    cta: props.cta,
    logo: props.logo,
    sceneMs: props.sceneMs ?? D.sceneMs,
    bg: props.bg ?? D.bg,
    ink: props.ink ?? D.ink,
    accent: props.accent ?? D.accent,
    uppercase: props.uppercase ?? true,
    transparent: props.transparent ?? false,
    bpm: props.bpm,
    family: props.font && ready ? `${BRAND_FAMILY}, ${base}` : base,
    weight: props.font ? 800 : 900,
  };
  const body = <Scenes {...inner} />;
  return (
    <AbsoluteFill style={{ opacity: fadeOut(frame, durationInFrames, 10) }}>
      {!inner.transparent && <AbsoluteFill style={{ background: inner.bg }} />}
      {!inner.transparent && <Flood p={inner} accent={inner.accent} />}
      {props.motionBlur === false ? (
        body
      ) : (
        <CameraMotionBlur shutterAngle={220} samples={9}>
          {body}
        </CameraMotionBlur>
      )}
      {/* outside the motion blur, which draws its children several times */}
      <Sound p={inner} sfx={props.sfx ?? true} sfxVolume={props.sfxVolume ?? 0.6} music={props.music} musicVolume={props.musicVolume ?? 0.5} />
    </AbsoluteFill>
  );
};

export const PromoLockup = withFonts(PromoLockupInner, ["promo", "sans"]);
