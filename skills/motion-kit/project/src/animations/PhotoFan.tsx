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
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { italicOk, langOf, lineFor, splitWords, trackFor, upper, withFonts } from "../lang";
import { SAMPLES, fit, mixHex, srcOf } from "./PhotoCollage3D";

// A fan of photo tiles on an arc. The tiles drop in from above one at a time, land with a bounce and a
// thud, and a neon arc under them lights up as each one lands. Then the fan breathes gently while the
// title fades in underneath. At the end the middle tile grows to fill the frame (or all tiles fall away),
// so the edit can cut straight into the next clip.

export type PhotoFanProps = {
  photos?: string[]; // files in public/ or https URLs; .mp4/.mov/.webm play as muted clips
  title?: string;
  subtitle?: string;
  order?: "center" | "left" | "right" | "sides"; // which tile lands first: left to right (default), right to left, middle outwards, outside in
  pace?: "fire" | "steady"; // fire = a fast burst from one side to the other (default); steady = one by one
  spread?: number; // how wide the fan opens, in degrees each side (default fits the frame)
  frame?: "white" | "gold" | "none";
  background?: "glow" | "blur" | "dark" | "paper" | "transparent";
  accent?: string; // neon arc and glow colour
  outro?: "zoom" | "fall" | "none";
  seconds?: number; // default 6
  sfx?: boolean;
  sfxVolume?: number;
};

const FPS = 30;
// "fire": tiles shoot in one after another like a burst, side to side; "steady": slower, one by one
const PACE = { fire: { fall: 6, gap: 2.5 }, steady: { fall: 11, gap: 6 } } as const;
const START = 6;
const OUT = 18;
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const isVideo = (p: string) => /\.(mp4|mov|webm|m4v)(\?|$)/i.test(p);

const lengthOf = (p: PhotoFanProps) => {
  const n = Math.max(3, Math.min(11, (p.photos && p.photos.length) || 7));
  const pc = PACE[p.pace ?? "fire"];
  const need = (START + pc.fall + n * pc.gap + 30 + OUT) / FPS;
  return Math.max(need, p.seconds ?? 6);
};
export const photoFanSeconds = (p: Record<string, unknown>) => lengthOf(p as PhotoFanProps);
export const calculatePhotoFanMetadata: CalculateMetadataFunction<PhotoFanProps> = ({ props }) => ({
  durationInFrames: Math.round(lengthOf(props) * FPS),
});

const rankOf = (i: number, n: number, order: NonNullable<PhotoFanProps["order"]>) => {
  const mid = (n - 1) / 2;
  if (order === "left") return i;
  if (order === "right") return n - 1 - i;
  const byD = Array.from({ length: n }, (_, j) => j).sort((a, b) => {
    const da = Math.abs(a - mid);
    const db = Math.abs(b - mid);
    return order === "sides" ? db - da || a - b : da - db || a - b;
  });
  return byD.indexOf(i);
};

const PhotoFanInner: React.FC<PhotoFanProps> = (props) => {
  const frame = useCurrentFrame();
  const { width: W, height: H, durationInFrames: N, fps } = useVideoConfig();
  const given = (props.photos && props.photos.length ? props.photos : SAMPLES.slice(0, 7)).map(srcOf);
  const n = Math.max(3, Math.min(11, given.length));
  const photos = Array.from({ length: n }, (_, i) => given[i % given.length]);
  const order = props.order ?? "left";
  const { fall: FALL, gap: GAP } = PACE[props.pace ?? "fire"];
  const frameKind = props.frame ?? "white";
  const bg = props.background ?? "glow";
  const accent = props.accent ?? "#9b5cff";
  const outro = props.outro ?? "zoom";
  const vertical = H > W * 1.2;
  const uid = React.useId().replace(/[^a-zA-Z0-9]/g, "");
  const u = Math.min(W, H);

  // geometry: tiles stand on a circle whose centre sits below the middle tile
  const R = vertical ? W * 0.8 : H * 1.25;
  const aMax = ((props.spread ?? (vertical ? 22 : 32)) * Math.PI) / 180;
  const step = n > 1 ? (2 * aMax) / (n - 1) : 0;
  // 16:9 tiles sit side by side; in 9:16 they overlap like a hand of cards so they stay big
  const cw = vertical ? W * 0.31 : Math.min(W * 0.15, R * step * 1.02 || W * 0.15);
  const ch = (cw * 4) / 3;
  const centreY = vertical ? H * 0.38 : H * 0.36;
  const px = W / 2;
  const py = centreY + R;
  const lowest = py - R * Math.cos(aMax) + ch / 2; // bottom of the outer tiles

  const lands = photos.map((_, i) => Math.round(START + FALL + rankOf(i, n, order) * GAP));
  const lastLand = Math.max(...lands);
  const outP = interpolate(frame, [N - OUT, N - 2], [0, 1], { ...clamp, easing: Easing.in(Easing.cubic) });
  const fadeOut = interpolate(frame, [N - OUT, N - OUT + 6], [1, 0], clamp);
  const midIx = Math.floor((n - 1) / 2);
  const breathe = interpolate(frame, [lastLand, N], [0, 1], clamp);

  // a small shake each time a tile lands
  let shakeX = 0;
  let shakeY = 0;
  lands.forEach((t) => {
    const s = frame - t;
    if (s >= 0 && s < 10) {
      const a = u * (GAP < 4 ? 0.0032 : 0.005) * Math.exp(-s / 2.6);
      shakeY += a * Math.cos(s * 2.4);
      shakeX += a * 0.4 * Math.sin(s * 3.1);
    }
  });

  const pad = frameKind === "none" ? 0 : cw * 0.03;
  const gold = "linear-gradient(135deg, #f3e3b4 0%, #d8b25a 35%, #8a6420 60%, #f3dfae 100%)";
  const face = (src: string) =>
    isVideo(src) ? (
      <OffthreadVideo src={src} muted style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
    ) : (
      <Img src={src} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
    );

  const tiles = photos.map((src, i) => {
    const a = (i - (n - 1) / 2) * step;
    const land = lands[i];
    const s = frame - land;
    const q = interpolate(frame, [land - FALL, land], [0, 1], clamp);
    const fall = s < 0 ? -(H * 0.75 + ch) * (1 - q * q) : 0;
    const bounce = s >= 0 ? -ch * 0.07 * Math.exp(-s / 4) * Math.abs(Math.sin(s * 0.5)) : 0;
    const squash = s >= 0 ? 0.07 * Math.exp(-s / 2.2) : 0;
    const wob = s < 0 ? (i < midIx ? -1 : 1) * 14 * (1 - q) : 3 * Math.exp(-s / 5) * Math.sin(s * 0.7) * (i < midIx ? -1 : 1);
    const float = Math.sin(frame * 0.06 + i * 1.3) * u * 0.004 * breathe;
    let x = px + R * Math.sin(a);
    let y = py - R * Math.cos(a) + fall + bounce + float;
    let rot = (a * 180) / Math.PI + wob;
    let scale = 1;
    let o = interpolate(frame, [land - FALL, land - FALL + 2], [0, 1], clamp);
    const streak = s < 0 ? q : 0; // speed while falling: stretch and blur along the fall
    let border = 1;
    if (outro === "zoom") {
      if (i === midIx) {
        const cover = Math.max(W / cw, H / ch) * 1.05;
        scale = interpolate(outP, [0, 1], [1, cover]);
        x += (W / 2 - x) * outP;
        y += (H / 2 - y) * outP;
        rot *= 1 - outP;
        border = 1 - outP;
      } else {
        y += outP * outP * H * 0.6;
        o *= 1 - outP;
      }
    } else if (outro === "fall") {
      const r2 = rankOf(i, n, order);
      const fq = interpolate(frame, [N - OUT + r2 * 1.5, N - OUT + r2 * 1.5 + 12], [0, 1], { ...clamp, easing: Easing.in(Easing.quad) });
      y += fq * (H * 0.8 + ch);
      rot += fq * (i < midIx ? -20 : 20);
    }
    const radius = cw * 0.05 * border;
    return {
      z: i === midIx && outro === "zoom" && outP > 0 ? 999 : -Math.abs(i - (n - 1) / 2),
      el: (
        <div
          key={i}
          style={{
            position: "absolute",
            left: x - cw / 2,
            top: y - ch / 2,
            width: cw,
            height: ch,
            opacity: o,
            transform: `rotate(${rot}deg) scale(${scale}, ${scale * (1 + 0.28 * streak)})`,
            filter: streak > 0.05 ? `blur(${streak * u * 0.007}px)` : undefined,
          }}
        >
          <div
            style={{
              position: "absolute",
              inset: 0,
              transform: `scale(${1 + squash * 0.6}, ${1 - squash})`,
              transformOrigin: "50% 100%",
              padding: pad * border,
              borderRadius: radius,
              background: frameKind === "gold" ? gold : frameKind === "white" ? "#fbf8f2" : "transparent",
              boxShadow: `0 ${ch * 0.05}px ${ch * 0.12}px rgba(0,0,0,${0.6 * border}), 0 0 ${ch * 0.08}px ${mixHex(accent, [0, 0, 0], 0.3).replace("rgb(", "rgba(").replace(")", `,${0.35 * border})`)}`,
              overflow: "hidden",
            }}
          >
            <div style={{ width: "100%", height: "100%", overflow: "hidden", borderRadius: radius * 0.6 }}>{face(src)}</div>
          </div>
          {s >= 0 && s < 12 && (
            <div style={{ position: "absolute", left: "-30%", right: "-30%", bottom: -ch * 0.08, height: ch * 0.2, borderRadius: "50%", background: `radial-gradient(ellipse at center, ${accent} 0%, transparent 70%)`, opacity: 0.8 * Math.exp(-s / 3.5), mixBlendMode: "screen", filter: `blur(${ch * 0.02}px)` }} />
          )}
        </div>
      ),
    };
  });

  // neon arc under the tiles, lighting up as they land
  const rArc = R - ch / 2 - ch * 0.07;
  const arcA = aMax + step * 0.6;
  const arcPt = (t: number) => [px + rArc * Math.sin(t), py - rArc * Math.cos(t)];
  const [x0, y0] = arcPt(-arcA);
  const [x1, y1] = arcPt(arcA);
  const arcD = `M ${x0} ${y0} A ${rArc} ${rArc} 0 0 1 ${x1} ${y1}`;
  const landed = lands.filter((t) => frame >= t).length;
  const lit = interpolate(frame, [lands.length ? Math.min(...lands) : 0, lastLand + 6], [0.08, 1], clamp);
  const flick = landed > 0 ? 1 + 0.25 * Math.exp(-(frame - Math.max(...lands.filter((t) => frame >= t))) / 3) : 0.6;
  const arcO = interpolate(frame, [START, START + 10], [0, 1], clamp) * fadeOut;
  // soft dark pool under the arc (no hard edges) so the title reads well
  const poolY = py - rArc + ch * 0.55;
  const poolRx = rArc * Math.sin(arcA) * 1.1;
  const poolRy = ch * 1.05;

  // title under the fan
  const L = langOf(props.title, props.subtitle);
  const it = italicOk(L);
  const words = props.title ? splitWords(props.title, L) : [];
  const titleAt = lastLand + 6;
  const tw = vertical ? W * 0.84 : W * 0.5;
  const tfs = props.title ? fit(props.title, L.serif, 400, tw, u * 0.05, u * (vertical ? 0.1 : 0.085)) : 0;
  const subText = props.subtitle ? upper(props.subtitle, true) : "";
  const sfs = props.subtitle ? fit(subText, L.sans, 600, tw * 0.7, u * 0.03, u * 0.045) : 0;
  const titleTop = Math.min(H - tfs * 1.6 - sfs * 2.2 - u * 0.04, lowest + ch * (vertical ? 0.22 : 0.14));
  const ink = bg === "paper" ? "#2a1a10" : "#fffaf0";

  const sfx = props.sfx ?? true;
  const vol = props.sfxVolume ?? 0.6;
  const cues: Array<{ at: number; file: string; v: number }> = [];
  if (sfx) {
    cues.push({ at: Math.max(0, START - 2), file: "whoosh-down", v: 0.35 });
    // pin-drop "ting" per tile (CC0 sounds by Kenney, kenney.nl), each tile a different one so a burst rolls like "treeee"
    const byTime = lands.map((t, i) => ({ t, i })).sort((p, q) => p.t - q.t);
    const fast = (props.pace ?? "fire") === "fire";
    byTime.forEach(({ t }, k) => {
      const last = k === byTime.length - 1;
      cues.push({ at: t - 1, file: last ? "pin-last" : `pin-${(k % 5) + 1}`, v: fast ? 0.62 : 0.45 });
      if (!fast) cues.push({ at: t - 1, file: "drop", v: 0.5 });
    });
    if (fast) cues.push({ at: byTime[byTime.length - 1].t - 1, file: "drop", v: 0.4 });
    if (props.title) cues.push({ at: titleAt, file: "chime", v: 0.36 });
    if (outro !== "none") cues.push({ at: N - OUT, file: outro === "zoom" ? "whoosh-up" : "whoosh-down", v: 0.5 });
  }
  const centerSrc = photos[midIx];

  return (
    <AbsoluteFill style={{ overflow: "hidden", backgroundColor: bg === "transparent" ? undefined : bg === "paper" ? "#f1e9de" : "#06040c" }}>
      {bg === "blur" && !isVideo(centerSrc) && (
        <AbsoluteFill style={{ opacity: interpolate(frame, [0, 12], [0, 1], clamp) }}>
          <Img src={centerSrc} style={{ width: "100%", height: "100%", objectFit: "cover", transform: `scale(${1.25 + frame * 0.0005})`, filter: `blur(${u * 0.045}px) brightness(0.38) saturate(1.2)` }} />
        </AbsoluteFill>
      )}
      {bg === "glow" && (
        <>
          <AbsoluteFill style={{ background: `radial-gradient(ellipse 70% 55% at 50% ${(centreY / H) * 100}%, ${mixHex(accent, [6, 4, 12], 0.55)} 0%, ${mixHex(accent, [6, 4, 12], 0.85)} 45%, #06040c 80%)`, opacity: 0.6 + 0.4 * lit }} />
          <AbsoluteFill style={{ boxShadow: `inset 0 0 ${u * 0.04}px ${u * 0.012}px ${mixHex(accent, [0, 0, 0], 0.2)}`, opacity: 0.55 * lit }} />
        </>
      )}
      {bg === "dark" && <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 45%, #241a2e 0%, #06040c 72%)" }} />}
      {bg === "paper" && <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 40%, #fbf6ee 0%, #e6dccd 80%)" }} />}
      <AbsoluteFill style={{ transform: `translate(${shakeX}px, ${shakeY}px) scale(${1 + 0.03 * breathe})` }}>
        <svg width={W} height={H} style={{ position: "absolute", inset: 0, opacity: arcO }}>
          <defs>
            <radialGradient id={`${uid}h`}>
              <stop offset="0" stopColor="#030206" stopOpacity={0.8} />
              <stop offset="0.6" stopColor="#030206" stopOpacity={0.5} />
              <stop offset="1" stopColor="#030206" stopOpacity={0} />
            </radialGradient>
          </defs>
          {bg !== "paper" && bg !== "transparent" && <ellipse cx={px} cy={poolY} rx={poolRx} ry={poolRy} fill={`url(#${uid}h)`} />}
          <path d={arcD} fill="none" stroke={accent} strokeWidth={u * 0.018} strokeLinecap="round" opacity={0.5 * lit * flick} style={{ filter: `blur(${u * 0.014}px)` }} />
          <path d={arcD} fill="none" stroke={mixHex(accent, [255, 255, 255], 0.45)} strokeWidth={u * 0.006} strokeLinecap="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - lit} opacity={Math.min(1, 0.9 * flick)} />
        </svg>
        {tiles
          .slice()
          .sort((p, q) => p.z - q.z)
          .map((t) => t.el)}
      </AbsoluteFill>
      {(words.length > 0 || subText) && (
        <div style={{ position: "absolute", left: 0, right: 0, top: titleTop, textAlign: "center", direction: L.dir, opacity: fadeOut }}>
          {words.length > 0 && (
            <div style={{ fontFamily: L.serif, fontStyle: it ? "italic" : "normal", fontSize: tfs, lineHeight: lineFor(L, 1.05), color: ink, textShadow: bg === "paper" ? undefined : `0 0 0.4em ${mixHex(accent, [0, 0, 0], 0.3)}`, whiteSpace: "nowrap" }}>
              {words.map((w, i) => {
                const p = interpolate(frame, [titleAt + i * 2, titleAt + i * 2 + 10], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
                return (
                  <span key={i} style={{ display: "inline-block", whiteSpace: "pre", opacity: p, transform: `translateY(${(1 - p) * tfs * 0.45}px)`, filter: p < 0.98 ? `blur(${(1 - p) * tfs * 0.12}px)` : undefined }}>
                    {w}
                    {i < words.length - 1 ? (L.spaceless ? "" : " ") : ""}
                  </span>
                );
              })}
            </div>
          )}
          {subText && (
            <div style={{ marginTop: tfs * 0.2, fontFamily: L.sans, fontWeight: 600, fontSize: sfs, letterSpacing: trackFor(L, "0.24em"), lineHeight: lineFor(L, 1.2), color: mixHex(accent, [255, 248, 240], bg === "paper" ? -0.2 : 0.55), opacity: interpolate(frame, [titleAt + 8, titleAt + 18], [0, 1], clamp), whiteSpace: "nowrap" }}>
              {subText}
            </div>
          )}
        </div>
      )}
      {cues.map((c, i) =>
        c.at >= 0 && c.at < N ? (
          <Sequence key={i} from={c.at} durationInFrames={Math.min(Math.round(fps * 2.2), N - c.at)} layout="none">
            <Html5Audio src={staticFile(`sfx/${c.file}.wav`)} volume={Math.min(1, c.v * vol * 2.2)} />
          </Sequence>
        ) : null,
      )}
    </AbsoluteFill>
  );
};

export const PhotoFan = withFonts(PhotoFanInner, ["sans", "serif"]);
