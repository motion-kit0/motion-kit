import React from "react";
import {
  AbsoluteFill,
  CalculateMetadataFunction,
  Easing,
  Html5Audio,
  Img,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { italicOk, langOf, lineFor, measureEm, splitWords, trackFor, upper, withFonts, wordGap } from "../lang";

// A 3D photo collage: side photos fly in one by one and settle on a curved wall facing the centre,
// then the main photo lands in front with the title on it. At the end the main photo grows to fill
// the frame (a clean cut into the next clip), or everything flies apart.
//
// Photos are file names inside public/ (e.g. "wedding/01.jpg") or https URLs. Any aspect works,
// each photo is cropped to fill its card. With fewer photos than places they are repeated.

export type PhotoCollage3DProps = {
  photos?: string[];
  hero?: number; // which photo is the big one in the middle (default 0, the first)
  title?: string; // names, an event, a headline; sits on the main photo
  subtitle?: string; // date, place, a short line
  frame?: "white" | "gold" | "none"; // border around each photo
  background?: "blur" | "dark" | "paper" | "transparent"; // blur = the main photo, blurred and dimmed
  accent?: string; // subtitle and gold frame colour
  outro?: "zoom" | "scatter" | "none";
  seconds?: number; // whole length, default 6
  sfx?: boolean;
  sfxVolume?: number;
};

const FPS = 30;
const OUT = 16;
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
export const SAMPLES = Array.from({ length: 8 }, (_, i) => `collage/sample-${i + 1}.jpg`);

export const srcOf = (p: string) => (/^(https?:|data:|blob:)/.test(p) ? p : staticFile(p.replace(/^\/+/, "")));
const lengthOf = (p: PhotoCollage3DProps) => Math.max(3.2, p.seconds ?? 6);
export const photoCollage3DSeconds = (p: Record<string, unknown>) => lengthOf(p as PhotoCollage3DProps);
export const calculatePhotoCollage3DMetadata: CalculateMetadataFunction<PhotoCollage3DProps> = ({ props }) => ({
  durationInFrames: Math.round(lengthOf(props) * FPS),
});

type Slot = { x: number; y: number; z: number; w: number; ry: number; rx: number; rz: number };

// Places in pixels from the frame centre. Side photos turn toward the middle, as on the inside of a curve.
const slotsFor = (W: number, H: number): { hero: Slot; side: Slot[] } => {
  if (H > W * 1.2) {
    return {
      hero: { x: 0, y: -0.03 * H, z: 0, w: 0.58 * W, ry: 0, rx: 0, rz: 0 },
      side: [
        { x: -0.4 * W, y: -0.19 * H, z: -0.25 * W, w: 0.4 * W, ry: 46, rx: 0, rz: -2 },
        { x: 0.4 * W, y: -0.15 * H, z: -0.25 * W, w: 0.4 * W, ry: -46, rx: 0, rz: 2 },
        { x: -0.42 * W, y: 0.17 * H, z: -0.28 * W, w: 0.4 * W, ry: 42, rx: 0, rz: 2 },
        { x: 0.42 * W, y: 0.21 * H, z: -0.28 * W, w: 0.4 * W, ry: -42, rx: 0, rz: -2 },
        { x: -0.06 * W, y: -0.41 * H, z: -0.55 * W, w: 0.38 * W, ry: 6, rx: -34, rz: -3 },
        { x: 0.07 * W, y: 0.42 * H, z: -0.55 * W, w: 0.38 * W, ry: -6, rx: 34, rz: 3 },
      ],
    };
  }
  return {
    hero: { x: 0, y: -0.01 * H, z: 0, w: 0.27 * W, ry: 0, rx: 0, rz: 0 },
    side: [
      { x: -0.25 * W, y: -0.22 * H, z: -0.12 * W, w: 0.17 * W, ry: 40, rx: 0, rz: -2 },
      { x: 0.25 * W, y: 0.2 * H, z: -0.12 * W, w: 0.17 * W, ry: -40, rx: 0, rz: 2 },
      { x: -0.25 * W, y: 0.24 * H, z: -0.12 * W, w: 0.17 * W, ry: 40, rx: 0, rz: 2 },
      { x: 0.25 * W, y: -0.24 * H, z: -0.12 * W, w: 0.17 * W, ry: -40, rx: 0, rz: -2 },
      { x: -0.43 * W, y: 0.0 * H, z: -0.3 * W, w: 0.17 * W, ry: 58, rx: 0, rz: 0 },
      { x: 0.43 * W, y: 0.02 * H, z: -0.3 * W, w: 0.17 * W, ry: -58, rx: 0, rz: 0 },
    ],
  };
};

export const mixHex = (hex: string, to: number[], t: number) => {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h.slice(0, 6), 16);
  const c = Number.isNaN(n) ? [216, 178, 90] : [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return `rgb(${c.map((v, i) => Math.round(v + (to[i] - v) * t)).join(",")})`;
};

export const fit = (text: string, family: string, weight: number, target: number, min: number, max: number) => {
  const em = measureEm(text || "a", family, weight) || 1;
  return Math.max(min, Math.min(max, target / em));
};

const PhotoCollage3DInner: React.FC<PhotoCollage3DProps> = (props) => {
  const frame = useCurrentFrame();
  const { width: W, height: H, durationInFrames: N, fps } = useVideoConfig();
  const list = (props.photos && props.photos.length ? props.photos : SAMPLES).map(srcOf);
  const heroIx = Math.min(list.length - 1, Math.max(0, props.hero ?? 0));
  const others = list.filter((_, i) => i !== heroIx);
  const pool = others.length ? others : [list[heroIx]];
  const frameKind = props.frame ?? "white";
  const bg = props.background ?? "blur";
  const accent = props.accent ?? "#d8b25a";
  const outro = props.outro ?? "zoom";
  const { hero, side } = slotsFor(W, H);
  const P = Math.max(W, H) * 0.85;
  const u = Math.min(W, H);

  const enterAt = (k: number) => 6 + k * 5;
  const heroAt = enterAt(side.length) + 2;
  const titleAt = heroAt + 12;
  const outAt = N - OUT;
  const outP = interpolate(frame, [outAt, N - 2], [0, 1], { ...clamp, easing: Easing.in(Easing.cubic) });

  // the whole wall sways a little, like a slow handheld camera
  const sway = Math.sin(frame / 50) * 3.5;
  const lift = Math.sin(frame / 37) * u * 0.006;

  const pose = (s: Slot, f: number, k: number, isHero: boolean) => {
    if (isHero) {
      const p = spring({ frame: f - heroAt, fps, config: { damping: 13, stiffness: 140, mass: 0.7 } });
      const push = Math.max(0, f - heroAt) * u * 0.0005;
      return { x: s.x, y: s.y, z: s.z + (1 - p) * u * 0.9 + push, ry: s.ry, rx: s.rx + (1 - p) * -14, rz: s.rz + (1 - p) * 6, o: Math.min(1, p * 3), p };
    }
    const dir = s.x === 0 ? (k % 2 ? 1 : -1) : Math.sign(s.x);
    const p = spring({ frame: f - enterAt(k), fps, config: { damping: 15, stiffness: 110, mass: 0.8 } });
    const q = 1 - p;
    return {
      x: s.x + q * dir * W * 0.85,
      y: s.y + q * s.y * 0.8 + q * -H * 0.05,
      z: s.z + q * u * 0.7,
      ry: s.ry + q * dir * 75,
      rx: s.rx,
      rz: s.rz + q * dir * -28,
      o: Math.min(1, p * 4),
      p,
    };
  };

  const L = langOf(props.title, props.subtitle);
  const heroH = (hero.w * 4) / 3;
  const pad = frameKind === "none" ? 0 : hero.w * 0.022;
  const gold = `linear-gradient(135deg, ${mixHex(accent, [255, 250, 230], 0.55)} 0%, ${accent} 35%, ${mixHex(accent, [70, 40, 0], 0.45)} 60%, ${mixHex(accent, [255, 245, 220], 0.4)} 100%)`;

  const card = (src: string, s: Slot, k: number, isHero: boolean) => {
    const ps = pose(s, frame, k, isHero);
    if (ps.o <= 0) return null;
    const prev = pose(s, frame - 1, k, isHero);
    const speed = Math.hypot(ps.x - prev.x, ps.z - prev.z) + Math.abs(ps.ry - prev.ry) * 2;
    const cw = s.w;
    const ch = (s.w * 4) / 3;
    const bob = Math.sin(frame / 30 + k * 1.7) * u * 0.004;
    let { x, y, z, ry, rx, rz } = ps;
    let scale = 1;
    let o = ps.o;
    let border = 1;
    if (outro === "zoom" && isHero) {
      const cover = Math.max(W / cw, H / ch) * 1.04;
      const zNow = z;
      scale = interpolate(outP, [0, 1], [1, cover]);
      z = zNow * (1 - outP);
      x *= 1 - outP;
      y *= 1 - outP;
      ry *= 1 - outP;
      rx *= 1 - outP;
      rz *= 1 - outP;
      border = 1 - outP;
    } else if (outro !== "none") {
      const dir = s.x === 0 ? (k % 2 ? 1 : -1) : Math.sign(s.x);
      x += outP * dir * W * 0.9;
      y += outP * (s.y || H * 0.1) * 0.6;
      z += outP * u * 0.5;
      ry += outP * dir * -60;
      o *= 1 - outP * 0.6;
    } else {
      o *= 1 - outP;
    }
    const outSpeed = outro === "none" ? 0 : outP > 0 && outP < 1 ? (isHero && outro === "zoom" ? 0 : 30) : 0;
    const blur = Math.min(u * 0.02, (speed + outSpeed) * 0.06);
    const sheen = interpolate(frame, isHero ? [heroAt + 4, heroAt + 26] : [enterAt(k) + 8, enterAt(k) + 30], [-40, 140], clamp);
    const radius = cw * 0.018 * border;
    const padNow = (frameKind === "none" ? 0 : cw * 0.022) * border;
    return (
      <div
        key={isHero ? "hero" : `s${k}`}
        style={{
          position: "absolute",
          left: "50%",
          top: "50%",
          width: cw,
          height: ch,
          marginLeft: -cw / 2,
          marginTop: -ch / 2,
          zIndex: Math.round(z + 100000) + (isHero ? 50000 : 0),
          opacity: o,
          transform: `translate3d(${x - z * Math.sin((sway * Math.PI) / 180)}px, ${y + lift + (isHero ? 0 : bob)}px, ${z}px) rotateY(${ry + sway}deg) rotateX(${rx}deg) rotateZ(${rz}deg) scale(${scale})`,
          filter: blur > 0.4 ? `blur(${blur}px)` : undefined,
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            borderRadius: radius,
            padding: padNow,
            background: frameKind === "gold" ? gold : frameKind === "white" ? "#fbf8f2" : "transparent",
            boxShadow: `0 ${ch * 0.04}px ${ch * 0.09}px rgba(0,0,0,${0.5 * border})`,
            overflow: "hidden",
          }}
        >
          <div style={{ position: "relative", width: "100%", height: "100%", overflow: "hidden", borderRadius: radius * 0.6 }}>
            <Img src={src} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
            <div
              style={{
                position: "absolute",
                inset: 0,
                background: `linear-gradient(110deg, transparent ${sheen - 14}%, rgba(255,255,255,0.38) ${sheen}%, transparent ${sheen + 14}%)`,
                mixBlendMode: "screen",
              }}
            />
            {isHero && (props.title || props.subtitle) ? <Title /> : null}
          </div>
        </div>
      </div>
    );
  };

  const Title: React.FC = () => {
    const tw = hero.w * 0.84;
    const words = props.title ? splitWords(props.title, L) : [];
    const it = italicOk(L);
    const tFam = L.serif;
    const tfs = props.title ? fit(props.title, tFam, 400, tw, hero.w * 0.07, hero.w * 0.16) : 0;
    const subText = props.subtitle ? upper(props.subtitle, true) : "";
    const sfs = props.subtitle ? fit(subText, L.sans, 600, tw * 0.9, hero.w * 0.032, hero.w * 0.05) : 0;
    const scrim = interpolate(frame, [titleAt - 4, titleAt + 10], [0, 1], clamp) * (outro === "zoom" ? 1 - outP * 0.5 : 1);
    const gone = outro === "zoom" ? 1 - outP : 1;
    return (
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, top: 0, display: "flex", flexDirection: "column", justifyContent: "flex-end", alignItems: "center", paddingBottom: heroH * 0.07, direction: L.dir }}>
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, transparent 50%, rgba(0,0,0,0.6) 100%)", opacity: scrim }} />
        {words.length > 0 && (
          <div style={{ position: "relative", fontFamily: tFam, fontStyle: it ? "italic" : "normal", fontWeight: 400, fontSize: tfs, lineHeight: lineFor(L, 1.05), color: "#fffaf0", textAlign: "center", textShadow: "0 0.05em 0.3em rgba(0,0,0,0.5)", opacity: gone, whiteSpace: "nowrap" }}>
            {words.map((w, i) => {
              const p = interpolate(frame, [titleAt + i * 3, titleAt + i * 3 + 12], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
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
          <div
            style={{
              position: "relative",
              marginTop: tfs * 0.18 + wordGap(L, sfs * 0.2),
              fontFamily: L.sans,
              fontWeight: 600,
              fontSize: sfs,
              letterSpacing: trackFor(L, "0.24em"),
              lineHeight: lineFor(L, 1.2),
              color: mixHex(accent, [255, 248, 230], 0.25),
              opacity: interpolate(frame, [titleAt + 10, titleAt + 22], [0, 1], clamp) * gone,
              transform: `translateY(${interpolate(frame, [titleAt + 10, titleAt + 22], [sfs * 0.6, 0], clamp)}px)`,
              whiteSpace: "nowrap",
            }}
          >
            {subText}
          </div>
        )}
      </div>
    );
  };

  const heroSrc = list[heroIx];
  const bgOpacity = interpolate(frame, [0, 10], [0, 1], clamp);
  const sfx = props.sfx ?? true;
  const vol = props.sfxVolume ?? 0.6;
  const cues: Array<{ at: number; file: string; v: number }> = [];
  if (sfx) {
    side.forEach((s, k) => cues.push({ at: enterAt(k), file: s.x < 0 ? "whoosh-right" : "whoosh-left", v: 0.4 }));
    cues.push({ at: heroAt + 2, file: "hit", v: 0.6 }, { at: heroAt + 3, file: "sparkle", v: 0.45 });
    if (props.title) cues.push({ at: titleAt, file: "chime", v: 0.4 });
    if (outro !== "none") cues.push({ at: outAt, file: outro === "zoom" ? "whoosh-up" : "whoosh-out", v: 0.5 });
  }

  return (
    <AbsoluteFill style={{ overflow: "hidden", backgroundColor: bg === "transparent" ? undefined : bg === "paper" ? "#f1e9de" : "#07050a" }}>
      {bg === "blur" && (
        <AbsoluteFill style={{ opacity: bgOpacity }}>
          <Img src={heroSrc} style={{ width: "100%", height: "100%", objectFit: "cover", transform: `scale(${1.2 + frame * 0.0006})`, filter: `blur(${u * 0.04}px) brightness(0.42) saturate(1.15)` }} />
        </AbsoluteFill>
      )}
      {bg === "dark" && <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 45%, #2a1a1e 0%, #07050a 70%)" }} />}
      {bg === "paper" && <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 40%, #fbf6ee 0%, #e6dccd 80%)" }} />}
      {bg !== "transparent" && <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, transparent 45%, rgba(0,0,0,0.45) 100%)" }} />}
      <AbsoluteFill style={{ perspective: P, perspectiveOrigin: "50% 50%" }}>
        {side.map((s, k) => card(pool[k % pool.length], s, k, false))}
        {card(heroSrc, hero, side.length, true)}
      </AbsoluteFill>
      {cues.map((c, i) =>
        c.at < N ? (
          <Sequence key={i} from={c.at} durationInFrames={Math.min(Math.round(fps * 2.2), N - c.at)} layout="none">
            <Html5Audio src={staticFile(`sfx/${c.file}.wav`)} volume={Math.min(1, c.v * vol * 1.6)} />
          </Sequence>
        ) : null,
      )}
    </AbsoluteFill>
  );
};

export const PhotoCollage3D = withFonts(PhotoCollage3DInner, ["sans", "serif"]);
