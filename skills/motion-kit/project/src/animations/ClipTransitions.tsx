import React from "react";
import {
  AbsoluteFill,
  CalculateMetadataFunction,
  Easing,
  Html5Audio,
  Img,
  OffthreadVideo,
  Sequence,
  interpolate,
  random,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { langOf, withFonts } from "../lang";
import { SAMPLES, mixHex, srcOf } from "./PhotoCollage3D";

// Joins two or more clips (photos or videos) with a transition between each pair: a whip pan with real
// motion blur, a zoom punch, a spin, a light flash, a digital glitch, a 3D cube turn, an iris reveal or
// sliding bars. Every clip holds for a moment, then the transition carries it into the next one, with its
// own sound. Give one style, a list of styles, or "auto" for a different one each time.

export type TransitionStyle = "whip" | "zoom" | "spin" | "flash" | "glitch" | "cube" | "iris" | "bars";
export type TransitionDirection = "left" | "right" | "up" | "down";
export type ClipItem = string | { src: string; start?: number; seconds?: number };

export type ClipTransitionsProps = {
  clips?: ClipItem[]; // files in public/ or https URLs; .mp4/.mov/.webm play as clips
  style?: TransitionStyle | "auto" | TransitionStyle[]; // one per join when a list
  direction?: TransitionDirection | TransitionDirection[]; // which way the motion goes; varies by itself when left out
  hold?: number; // seconds each clip stays on screen, default 1.2
  speed?: number; // seconds one transition takes, default 0.5
  accent?: string; // colour of the flash, iris ring and glitch blocks
  clipAudio?: boolean; // play the clips' own sound (crossfaded); default off
  showNames?: boolean; // small label with the transition's name (for previews)
  sfx?: boolean;
  sfxVolume?: number;
};

const FPS = 30;
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const isVideo = (p: string) => /\.(mp4|mov|webm|m4v)(\?|$)/i.test(p);
export const TRANSITION_STYLES: TransitionStyle[] = ["whip", "zoom", "glitch", "cube", "flash", "spin", "iris", "bars"];
const AUTO_DIRS: TransitionDirection[] = ["left", "up", "right", "left", "down", "right", "left"];

const itemOf = (c: ClipItem) => (typeof c === "string" ? { src: c } : c);
const plan = (p: ClipTransitionsProps, fps: number) => {
  const raw = p.clips && p.clips.length ? p.clips : SAMPLES.slice(0, 4);
  const items = (raw.length === 1 ? [raw[0], raw[0]] : raw).map(itemOf);
  const holds = items.map((c) => Math.max(10, Math.round((c.seconds ?? p.hold ?? 1.2) * fps)));
  const T = Math.max(6, Math.min(Math.round((p.speed ?? 0.5) * fps), Math.min(...holds)));
  const starts: number[] = [];
  holds.reduce((acc, h) => (starts.push(acc), acc + h), 0);
  const total = holds.reduce((a, b) => a + b, 0);
  const joins = items.length - 1;
  const styleList = Array.isArray(p.style) ? p.style : null;
  const styles = Array.from({ length: joins }, (_, k): TransitionStyle => {
    if (styleList) return styleList[k % styleList.length] ?? "whip";
    if (!p.style || p.style === "auto") return TRANSITION_STYLES[k % TRANSITION_STYLES.length];
    return p.style as TransitionStyle;
  });
  const dirs = Array.from({ length: joins }, (_, k): TransitionDirection =>
    Array.isArray(p.direction) ? p.direction[k % p.direction.length] ?? "left" : p.direction ?? AUTO_DIRS[k % AUTO_DIRS.length],
  );
  return { items, holds, starts, total, T, styles, dirs };
};

const lengthOf = (p: ClipTransitionsProps) => plan(p, FPS).total / FPS;
export const clipTransitionsSeconds = (p: Record<string, unknown>) => lengthOf(p as ClipTransitionsProps);
export const calculateClipTransitionsMetadata: CalculateMetadataFunction<ClipTransitionsProps> = ({ props }) => ({
  durationInFrames: Math.max(1, plan(props, FPS).total),
});

const whipE = Easing.bezier(0.75, 0, 0.25, 1);
const rate = (fn: (x: number) => number, p: number) => (fn(Math.min(1, p + 0.01)) - fn(Math.max(0, p - 0.01))) / 0.02;
const inC = Easing.in(Easing.cubic);
const outC = Easing.out(Easing.cubic);
const io = Easing.inOut(Easing.cubic);

type Sty = React.CSSProperties;

const ClipTransitionsInner: React.FC<ClipTransitionsProps> = (props) => {
  const frame = useCurrentFrame();
  const { width: W, height: H, fps } = useVideoConfig();
  const uid = React.useId().replace(/[^a-zA-Z0-9]/g, "");
  const { items, holds, starts, total, T, styles, dirs } = plan(props, fps);
  const accent = props.accent ?? "#ffd27a";
  const half = T / 2;
  const L = langOf("");
  const u = Math.min(W, H);

  // which join (if any) is playing now
  let k = -1;
  for (let j = 0; j < items.length - 1; j++) {
    const b = starts[j + 1];
    if (frame >= b - half && frame < b + half) k = j;
  }
  const cur = k >= 0 ? k : Math.max(0, starts.filter((s) => s <= frame).length - 1);
  const p = k >= 0 ? (frame - (starts[k + 1] - half)) / T : 0;

  // one element per clip, timed so a video keeps playing through its window
  const fromOf = (i: number) => (i === 0 ? 0 : Math.round(starts[i] - half) - 1);
  const clipEl = (i: number) => {
    const it = items[i];
    const src = srcOf(it.src);
    const from = fromOf(i);
    const len = holds[i] + T + 2;
    const kb = 1 + 0.05 * interpolate(frame, [starts[i] - half, starts[i] + holds[i] + half], [0, 1], clamp);
    return (
      <Sequence from={from} durationInFrames={len} layout="none">
        {isVideo(src) ? (
          <OffthreadVideo src={src} muted trimBefore={it.start ? Math.round(it.start * fps) : undefined} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
        ) : (
          <Img src={src} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block", transform: `scale(${kb})` }} />
        )}
      </Sequence>
    );
  };
  const face = (i: number, style: Sty, key: string) => (
    <AbsoluteFill key={key} style={{ overflow: "hidden", ...style }}>
      {clipEl(i)}
    </AbsoluteFill>
  );

  const nodes: React.ReactNode[] = [];
  const over: React.ReactNode[] = [];
  let blurX = 0;
  let blurY = 0;
  const MB = `url(#${uid}mb)`;

  if (k < 0) {
    nodes.push(face(cur, {}, "solo"));
  } else {
    const A = k;
    const B = k + 1;
    const style = styles[k];
    const dir = dirs[k];
    const dx = dir === "left" ? -1 : dir === "right" ? 1 : 0;
    const dy = dir === "up" ? -1 : dir === "down" ? 1 : 0;
    const horiz = dx !== 0;
    const len = horiz ? W : H;
    const sign = dx + dy > 0 ? 1 : -1;
    const pulse = Math.sin(Math.PI * p);

    if (style === "whip") {
      const e = whipE(p);
      const v = rate(whipE, p);
      const sd = Math.min(len * 0.06, v * len * 0.02);
      if (horiz) blurX = sd;
      else blurY = sd;
      const sc = 1 + 0.06 * pulse;
      const at = (o: number) => `translate(${dx * o}px, ${dy * o}px) scale(${sc})`;
      nodes.push(face(A, { transform: at(e * len), filter: MB }, "a"));
      nodes.push(face(B, { transform: at((e - 1) * len), filter: MB }, "b"));
    } else if (style === "zoom") {
      if (p < 0.5) {
        const e = inC(p * 2);
        const s = 1 + 1.8 * e;
        nodes.push(face(A, { transform: `scale(${s})`, filter: `blur(${e * u * 0.004}px)` }, "a"));
        for (let j = 1; j <= 4; j++) nodes.push(face(A, { transform: `scale(${s * (1 + j * 0.07 * e)})`, opacity: 0.22 * e }, `a${j}`));
      } else {
        const e = outC((p - 0.5) * 2);
        const s = 2.4 - 1.4 * e;
        nodes.push(face(B, { transform: `scale(${s})`, filter: `blur(${(1 - e) * u * 0.004}px)` }, "b"));
        for (let j = 1; j <= 4; j++) nodes.push(face(B, { transform: `scale(${s * (1 + j * 0.06 * (1 - e))})`, opacity: 0.22 * (1 - e) }, `b${j}`));
      }
      const fl = interpolate(Math.abs(p - 0.5), [0, 0.14], [0.55, 0], clamp);
      over.push(<AbsoluteFill key="fl" style={{ background: "#fff", opacity: fl }} />);
    } else if (style === "spin") {
      const first = p < 0.5;
      const e = first ? inC(p * 2) : outC((p - 0.5) * 2);
      const amt = first ? e : 1 - e;
      const rot = first ? sign * 140 * e : sign * -140 * (1 - e);
      const s = 1 + 1.15 * amt;
      const who = first ? A : B;
      nodes.push(face(who, { transform: `scale(${2.3 + amt})`, filter: `blur(${u * 0.03}px) brightness(0.6)` }, "under"));
      nodes.push(face(who, { transform: `rotate(${rot}deg) scale(${s})`, filter: `blur(${amt * u * 0.005}px)` }, "s"));
      for (let j = 1; j <= 4; j++) nodes.push(face(who, { transform: `rotate(${rot - sign * j * 5 * amt}deg) scale(${s})`, opacity: 0.2 * amt }, `s${j}`));
    } else if (style === "flash") {
      if (p < 0.5) {
        const q = p * 2;
        nodes.push(face(A, { transform: `scale(${1 + 0.07 * q})`, filter: `brightness(${1 + 1.7 * q * q}) saturate(${1 - 0.4 * q})` }, "a"));
      } else {
        const q = (p - 0.5) * 2;
        nodes.push(face(B, { transform: `scale(${1.07 - 0.07 * q})`, filter: `brightness(${1 + 1.7 * (1 - q) * (1 - q)}) saturate(${0.6 + 0.4 * q})` }, "b"));
      }
      const sweep = interpolate(p, [0, 1], [-0.6, 1.6]);
      const ang = horiz ? (dx > 0 ? 90 : 270) : dy > 0 ? 180 : 0;
      over.push(
        <AbsoluteFill key="g" style={{ background: `radial-gradient(ellipse at 50% 50%, #fff 0%, ${mixHex(accent, [255, 255, 255], 0.3)} 45%, ${accent} 100%)`, opacity: Math.pow(pulse, 3) * 0.7, mixBlendMode: "screen" }} />,
        <AbsoluteFill key="leak" style={{ background: `linear-gradient(${ang}deg, transparent ${sweep * 100 - 30}%, ${accent} ${sweep * 100}%, transparent ${sweep * 100 + 30}%)`, opacity: 0.8 * pulse, mixBlendMode: "screen" }} />,
      );
    } else if (style === "glitch") {
      const I = Math.pow(pulse, 0.7);
      let who = p < 0.5 ? A : B;
      if (Math.abs(p - 0.5) < 0.32 && random(`${uid}g${k}-${frame}`) < 0.4) who = who === A ? B : A;
      const sh = I * len * 0.016;
      nodes.push(
        <AbsoluteFill key="rgb" style={{ isolation: "isolate", background: "#000" }}>
          {face(who, { transform: `translateX(${sh}px)`, filter: `url(#${uid}r)` }, "r")}
          {face(who, { transform: `translateX(${-sh}px)`, filter: `url(#${uid}c)`, mixBlendMode: "screen" }, "c")}
        </AbsoluteFill>,
      );
      let y = 0;
      let s = 0;
      while (y < 1 && s < 9) {
        const hgt = 0.04 + random(`${uid}h${k}-${frame}-${s}`) * 0.16;
        if (random(`${uid}o${k}-${frame}-${s}`) < 0.55) {
          const off = (random(`${uid}x${k}-${frame}-${s}`) - 0.5) * 2 * I * W * 0.12;
          nodes.push(face(who, { clipPath: `inset(${y * 100}% 0 ${Math.max(0, (1 - y - hgt) * 100)}% 0)`, transform: `translateX(${off}px)` }, `sl${s}`));
        }
        y += hgt;
        s++;
      }
      for (let b = 0; b < 3; b++) {
        if (random(`${uid}b${k}-${frame}-${b}`) > I * 0.8) continue;
        const bx = random(`${uid}bx${k}-${frame}-${b}`) * 0.8;
        const by = random(`${uid}by${k}-${frame}-${b}`) * 0.9;
        over.push(<div key={`blk${b}`} style={{ position: "absolute", left: `${bx * 100}%`, top: `${by * 100}%`, width: `${8 + random(`${uid}bw${k}-${frame}-${b}`) * 22}%`, height: `${1 + random(`${uid}bh${k}-${frame}-${b}`) * 4}%`, background: b === 1 ? "#21e6ff" : accent, mixBlendMode: "screen", opacity: 0.8 }} />);
      }
      over.push(<AbsoluteFill key="scan" style={{ background: `repeating-linear-gradient(0deg, rgba(0,0,0,0.35) 0px, rgba(0,0,0,0.35) 2px, transparent 2px, transparent ${Math.max(4, u * 0.006)}px)`, opacity: I * 0.6 }} />);
    } else if (style === "cube") {
      const e = io(p);
      const d = len / 2;
      const P = len * 1.7;
      const sc = 1 - 0.14 * pulse;
      const rot = (a: number) => (horiz ? `rotateY(${a}deg)` : `rotateX(${a}deg)`);
      const angA = horiz ? dx * 90 * e : -dy * 90 * e;
      const angB = horiz ? angA - dx * 90 : angA + dy * 90;
      const tf = (a: number) => `scale(${sc}) perspective(${P}px) translateZ(${-d}px) ${rot(a)} translateZ(${d}px)`;
      nodes.push(face(p < 0.5 ? A : B, { transform: "scale(1.3)", filter: `blur(${u * 0.035}px) brightness(0.35)` }, "under"));
      nodes.push(face(A, { transform: tf(angA), filter: `brightness(${1 - 0.55 * e})`, backfaceVisibility: "hidden" }, "a"));
      nodes.push(face(B, { transform: tf(angB), filter: `brightness(${0.45 + 0.55 * e})`, backfaceVisibility: "hidden" }, "b"));
    } else if (style === "iris") {
      const e = io(p);
      const r = e * Math.hypot(W, H) * 0.53;
      nodes.push(face(A, { transform: `scale(${1 + 0.08 * e})`, filter: `brightness(${1 - 0.45 * e})` }, "a"));
      nodes.push(face(B, { transform: `scale(${1.14 - 0.14 * e})`, clipPath: `circle(${r}px at 50% 50%)` }, "b"));
      const ring = u * 0.008;
      over.push(
        <div key="ring" style={{ position: "absolute", left: W / 2 - r, top: H / 2 - r, width: r * 2, height: r * 2, borderRadius: "50%", border: `${ring}px solid ${accent}`, boxShadow: `0 0 ${u * 0.03}px ${accent}, inset 0 0 ${u * 0.03}px ${accent}`, opacity: pulse, boxSizing: "border-box" }} />,
      );
    } else {
      // bars
      const S = 6;
      nodes.push(face(A, { filter: `brightness(${1 - 0.4 * p})`, transform: `scale(${1 + 0.05 * p})` }, "a"));
      for (let i = 0; i < S; i++) {
        const order = (horiz ? dx < 0 : dy < 0) ? i : S - 1 - i;
        const pi = outC(Math.max(0, Math.min(1, p * 1.7 - order * 0.14)));
        const a0 = (i / S) * 100;
        const a1 = 100 - ((i + 1) / S) * 100;
        const clip = horiz ? `inset(0 ${Math.max(0, a1 - 0.2)}% 0 ${Math.max(0, a0 - 0.2)}%)` : `inset(${Math.max(0, a0 - 0.2)}% 0 ${Math.max(0, a1 - 0.2)}% 0)`;
        const off = (1 - pi) * (horiz ? H : W) * (i % 2 ? 1 : -1);
        nodes.push(face(B, { clipPath: clip, transform: horiz ? `translateY(${off}px)` : `translateX(${off}px)` }, `bar${i}`));
      }
    }
  }

  // name tag for previews
  let tag: { text: string; o: number } | null = null;
  if (props.showNames) {
    for (let j = 0; j < items.length - 1; j++) {
      const b = starts[j + 1];
      const o = interpolate(frame, [b - half - 4, b - half + 2, b + holds[j + 1] * 0.55, b + holds[j + 1] * 0.55 + 6], [0, 1, 1, 0], clamp);
      if (o > 0) tag = { text: styles[j], o };
    }
  }

  // sound
  const sfx = props.sfx ?? true;
  const vol = props.sfxVolume ?? 0.6;
  const cues: Array<{ at: number; file: string; v: number }> = [];
  if (sfx) {
    styles.forEach((st, j) => {
      const s0 = Math.round(starts[j + 1] - half);
      const mid = Math.round(starts[j + 1]);
      const d = dirs[j];
      const w = d === "left" ? "whoosh-left" : d === "right" ? "whoosh-right" : d === "up" ? "whoosh-up" : "whoosh-down";
      if (st === "whip") cues.push({ at: s0 - 3, file: w, v: 0.6 });
      if (st === "zoom") cues.push({ at: s0 - 2, file: "whoosh-out", v: 0.5 }, { at: mid, file: "hit", v: 0.4 });
      if (st === "spin") cues.push({ at: s0 - 2, file: w, v: 0.5 }, { at: mid + Math.round(half) - 2, file: "tick", v: 0.3 });
      if (st === "flash") cues.push({ at: s0 - 12, file: "riser", v: 0.35 }, { at: mid - 1, file: "sparkle", v: 0.4 });
      if (st === "glitch") cues.push({ at: s0 + 1, file: "glitch", v: 0.7 });
      if (st === "cube") cues.push({ at: s0 - 2, file: w, v: 0.5 }, { at: s0 + T - 2, file: "tick", v: 0.35 });
      if (st === "iris") cues.push({ at: s0, file: "whoosh-out", v: 0.45 }, { at: s0 + 2, file: "pop", v: 0.3 });
      if (st === "bars") cues.push({ at: s0, file: w, v: 0.4 }, { at: s0 + 3, file: "tick", v: 0.25 }, { at: s0 + 7, file: "tick", v: 0.25 }, { at: s0 + 11, file: "tick", v: 0.25 });
    });
  }

  return (
    <AbsoluteFill style={{ backgroundColor: "#000", overflow: "hidden" }}>
      <svg width={0} height={0} style={{ position: "absolute" }} aria-hidden>
        <defs>
          <filter id={`${uid}mb`} x="-10%" y="-10%" width="120%" height="120%" colorInterpolationFilters="sRGB">
            <feGaussianBlur stdDeviation={`${blurX.toFixed(2)} ${blurY.toFixed(2)}`} edgeMode="duplicate" />
          </filter>
          <filter id={`${uid}r`} colorInterpolationFilters="sRGB">
            <feColorMatrix type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" />
          </filter>
          <filter id={`${uid}c`} colorInterpolationFilters="sRGB">
            <feColorMatrix type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 1 0" />
          </filter>
        </defs>
      </svg>
      {nodes}
      {over}
      {tag && (
        <div style={{ position: "absolute", left: u * 0.045, bottom: u * 0.045, padding: `${u * 0.012}px ${u * 0.026}px`, borderRadius: u * 0.04, background: "rgba(10,8,12,0.62)", border: "1px solid rgba(255,255,255,0.18)", color: "#fff", fontFamily: L.sans, fontWeight: 600, fontSize: u * 0.032, letterSpacing: "0.06em", opacity: tag.o }}>
          {tag.text}
        </div>
      )}
      {props.clipAudio &&
        items.map((it, i) => {
          const src = srcOf(it.src);
          if (!isVideo(src)) return null;
          const from = fromOf(i);
          const a = starts[i];
          const e = starts[i] + holds[i];
          return (
            <Sequence key={`au${i}`} from={from} durationInFrames={holds[i] + T + 2} layout="none">
              <Html5Audio
                src={src}
                trimBefore={it.start ? Math.round(it.start * fps) : undefined}
                volume={(f) => {
                  const g = f + from;
                  const fin = i === 0 ? 1 : interpolate(g, [a - half, a + half], [0, 1], clamp);
                  const fout = i === items.length - 1 ? 1 : interpolate(g, [e - half, e + half], [1, 0], clamp);
                  return fin * fout;
                }}
              />
            </Sequence>
          );
        })}
      {cues.map((c, i) =>
        c.at >= 0 && c.at < total ? (
          <Sequence key={`c${i}`} from={c.at} durationInFrames={Math.min(Math.round(fps * 2.2), total - c.at)} layout="none">
            <Html5Audio src={staticFile(`sfx/${c.file}.wav`)} volume={Math.min(1, c.v * vol * 2.25)} />
          </Sequence>
        ) : null,
      )}
    </AbsoluteFill>
  );
};

export const ClipTransitions = withFonts(ClipTransitionsInner, ["sans"]);
