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

// A 3D carousel: photos (or short video clips) stand on a ring that turns around its centre, with a soft
// reflection on the floor. It opens by spinning out from the middle, then steps one photo to the front at a
// time (or spins without stopping), with an optional label for each photo. At the end the front photo grows
// to fill the frame, so the edit can cut straight into that clip.

export type PhotoCarousel3DProps = {
  photos?: string[]; // files in public/ or https URLs; .mp4/.mov/.webm play as muted clips
  labels?: string[]; // one short label per photo, shown under it when it reaches the front
  title?: string;
  subtitle?: string;
  motion?: "step" | "spin"; // step = stop on each photo; spin = keep turning
  frame?: "white" | "gold" | "none";
  background?: "blur" | "dark" | "paper" | "transparent"; // blur = the front photo, blurred
  reflection?: boolean;
  accent?: string;
  outro?: "zoom" | "none";
  seconds?: number; // default 8
  sfx?: boolean;
  sfxVolume?: number;
};

const FPS = 30;
const INTRO = 32;
const OUT = 16;
const TURN = 14; // frames one step takes
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const isVideo = (p: string) => /\.(mp4|mov|webm|m4v)(\?|$)/i.test(p);

const lengthOf = (p: PhotoCarousel3DProps) => Math.max(4, p.seconds ?? 8);
export const photoCarousel3DSeconds = (p: Record<string, unknown>) => lengthOf(p as PhotoCarousel3DProps);
export const calculatePhotoCarousel3DMetadata: CalculateMetadataFunction<PhotoCarousel3DProps> = ({ props }) => ({
  durationInFrames: Math.round(lengthOf(props) * FPS),
});

// How far the ring has turned, in photo steps, at a frame.
const turnAt = (f: number, N: number, n: number, motion: "step" | "spin") => {
  const intro = interpolate(f, [0, INTRO], [-2.2 * n * 0.25, 0], { ...clamp, easing: Easing.out(Easing.cubic) });
  if (f < INTRO) return intro;
  const span = Math.max(1, N - OUT - INTRO - 6);
  if (motion === "spin") return ((f - INTRO) / span) * Math.min(n, Math.max(2, span / 22));
  const steps = Math.max(1, Math.min(n - 1, Math.floor(span / (TURN + 14))));
  const hold = span / steps;
  const t = f - INTRO;
  const k = Math.min(steps, Math.floor(t / hold));
  const inside = t - k * hold - (hold - TURN);
  const e = interpolate(inside, [0, TURN], [0, 1], { ...clamp, easing: Easing.bezier(0.6, 0, 0.25, 1.08) });
  return Math.min(steps, k + (k < steps ? e : 0));
};
const stepTimes = (N: number, n: number, motion: "step" | "spin") => {
  if (motion === "spin") return [] as number[];
  const span = Math.max(1, N - OUT - INTRO - 6);
  const steps = Math.max(1, Math.min(n - 1, Math.floor(span / (TURN + 14))));
  const hold = span / steps;
  return Array.from({ length: steps }, (_, k) => Math.round(INTRO + k * hold + hold - TURN));
};

const PhotoCarousel3DInner: React.FC<PhotoCarousel3DProps> = (props) => {
  const frame = useCurrentFrame();
  const { width: W, height: H, durationInFrames: N, fps } = useVideoConfig();
  const given = (props.photos && props.photos.length ? props.photos : SAMPLES).map(srcOf);
  const n = Math.max(6, Math.min(12, given.length));
  const photos = Array.from({ length: n }, (_, i) => given[i % given.length]);
  const labels = props.labels ?? [];
  const motion = props.motion ?? "step";
  const frameKind = props.frame ?? "white";
  const bg = props.background ?? "blur";
  const accent = props.accent ?? "#d8b25a";
  const outro = props.outro ?? "zoom";
  const reflect = props.reflection ?? true;
  const vertical = H > W * 1.2;
  const u = Math.min(W, H);

  const cw = vertical ? W * 0.44 : W * 0.17;
  const ch = (cw * 4) / 3;
  const R = (n * cw * 1.18) / (2 * Math.PI);
  const P = Math.max(W, H) * 1.05;
  const cy = vertical ? H * 0.0 : -H * 0.02;
  const step = (2 * Math.PI) / n;

  const turn = turnAt(frame, N, n, motion);
  const speed = Math.abs(turn - turnAt(frame - 1, N, n, motion));
  const openP = interpolate(frame, [0, INTRO], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const radius = R * (0.15 + 0.85 * openP);
  const outP = interpolate(frame, [N - OUT, N - 2], [0, 1], { ...clamp, easing: Easing.in(Easing.cubic) });
  const fadeOut = interpolate(frame, [N - OUT, N - OUT + 6], [1, 0], clamp);
  const frontIx = ((Math.round(turn) % n) + n) % n;
  const L = langOf(props.title, props.subtitle, labels.join(" "));
  const it = italicOk(L);

  const pad = frameKind === "none" ? 0 : cw * 0.022;
  const gold = `linear-gradient(135deg, ${mixHex(accent, [255, 250, 230], 0.55)} 0%, ${accent} 35%, ${mixHex(accent, [70, 40, 0], 0.45)} 60%, ${mixHex(accent, [255, 245, 220], 0.4)} 100%)`;
  const face = (src: string, key: string) =>
    isVideo(src) ? (
      <OffthreadVideo key={key} src={src} muted style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
    ) : (
      <Img key={key} src={src} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
    );

  const cards = photos.map((src, i) => {
    const th = i * step - turn * step; // 0 = facing the camera
    const X = radius * Math.sin(th);
    const Z = radius * (Math.cos(th) - 1);
    const facing = Math.cos(th);
    const isFront = i === frontIx;
    let x = X;
    let y = cy - (1 - facing) * ch * 0.16; // the far side rides higher: the camera looks down on the ring
    let z = Z;
    let ry = (-th * 180) / Math.PI;
    let scale = 1;
    let o = interpolate(frame, [i * 1.2, i * 1.2 + 8], [0, 1], clamp);
    let border = 1;
    if (outro === "zoom") {
      if (isFront) {
        const cover = Math.max(W / cw, H / ch) * 1.04;
        scale = interpolate(outP, [0, 1], [1, cover]);
        x *= 1 - outP;
        y *= 1 - outP;
        z *= 1 - outP;
        ry *= 1 - outP;
        border = 1 - outP;
      } else {
        o *= 1 - outP;
        z -= outP * R * 0.6;
      }
    }
    const dim = interpolate(facing, [-1, 0, 1], [0.32, 0.6, 1]);
    const blur = Math.min(u * 0.015, speed * u * 0.012) + (facing < 0 ? (-facing) * u * 0.004 : 0);
    const label = labels[i % Math.max(1, given.length)];
    const labelP = isFront && motion === "step" ? interpolate(Math.abs(turn - Math.round(turn)), [0.02, 0.25], [1, 0], clamp) * fadeOut : 0;
    const radiusPx = cw * 0.02 * border;
    return {
      z,
      el: (
        <div
          key={i}
          style={{
            position: "absolute",
            left: "50%",
            top: "50%",
            width: cw,
            height: ch,
            marginLeft: -cw / 2,
            marginTop: -ch / 2,
            opacity: o,
            transform: `translate3d(${x}px, ${y}px, ${z}px) rotateY(${ry}deg) scale(${scale})`,
            filter: `brightness(${dim})${blur > 0.4 ? ` blur(${blur}px)` : ""}`,
          }}
        >
          <div
            style={{
              position: "absolute",
              inset: 0,
              padding: pad * border,
              borderRadius: radiusPx,
              background: frameKind === "gold" ? gold : frameKind === "white" ? "#fbf8f2" : "transparent",
              boxShadow: `0 ${ch * 0.05}px ${ch * 0.1}px rgba(0,0,0,${0.55 * border})`,
              overflow: "hidden",
            }}
          >
            <div style={{ position: "relative", width: "100%", height: "100%", overflow: "hidden", borderRadius: radiusPx * 0.6 }}>
              {face(src, "f")}
              {label && labelP > 0 && (
                <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: `${ch * 0.1}px ${cw * 0.06}px ${ch * 0.05}px`, background: "linear-gradient(180deg, transparent, rgba(0,0,0,0.6))", textAlign: "center", opacity: labelP, direction: L.dir }}>
                  <span style={{ display: "inline-block", fontFamily: L.serif, fontStyle: it ? "italic" : "normal", fontSize: fit(label, L.serif, 400, cw * 0.8, cw * 0.06, cw * 0.12), lineHeight: lineFor(L, 1.1), color: "#fffaf0", transform: `translateY(${(1 - labelP) * ch * 0.03}px)`, whiteSpace: "nowrap" }}>
                    {label}
                  </span>
                </div>
              )}
            </div>
          </div>
          {reflect && !isVideo(src) && (
            <div
              style={{
                position: "absolute",
                left: 0,
                top: "100%",
                width: "100%",
                height: "100%",
                marginTop: ch * 0.03,
                transform: "scaleY(-1)",
                opacity: 0.28 * border,
                WebkitMaskImage: "linear-gradient(0deg, rgba(0,0,0,0.9) 0%, transparent 38%)",
                maskImage: "linear-gradient(0deg, rgba(0,0,0,0.9) 0%, transparent 38%)",
                borderRadius: radiusPx,
                overflow: "hidden",
                padding: pad * border,
                background: frameKind === "gold" ? gold : frameKind === "white" ? "#fbf8f2" : "transparent",
              }}
            >
              <div style={{ width: "100%", height: "100%", overflow: "hidden" }}>{face(src, "r")}</div>
            </div>
          )}
        </div>
      ),
    };
  });

  // blurred background follows the photo at the front
  const fracFront = ((turn % n) + n) % n;
  const a = Math.floor(fracFront) % n;
  const b = (a + 1) % n;
  const mixAB = fracFront - Math.floor(fracFront);
  const bgOpacity = interpolate(frame, [0, 10], [0, 1], clamp);
  const bgImg = (src: string, o: number, key: string) =>
    isVideo(src) ? null : (
      <AbsoluteFill key={key} style={{ opacity: o * bgOpacity }}>
        <Img src={src} style={{ width: "100%", height: "100%", objectFit: "cover", transform: `scale(${1.25 + frame * 0.0005})`, filter: `blur(${u * 0.045}px) brightness(0.4) saturate(1.2)` }} />
      </AbsoluteFill>
    );

  // title under the ring
  const words = props.title ? splitWords(props.title, L) : [];
  const titleAt = INTRO + 4;
  const tw = vertical ? W * 0.82 : W * 0.5;
  const tfs = props.title ? fit(props.title, L.serif, 400, tw, u * 0.05, u * (vertical ? 0.1 : 0.085)) : 0;
  const subText = props.subtitle ? upper(props.subtitle, true) : "";
  const sfs = props.subtitle ? fit(subText, L.sans, 600, tw * 0.8, u * 0.026, u * 0.04) : 0;
  const titleTop = H / 2 + cy + ch / 2 + ch * (reflect ? 0.22 : 0.1);
  const gone = fadeOut;

  const sfx = props.sfx ?? true;
  const vol = props.sfxVolume ?? 0.6;
  const cues: Array<{ at: number; file: string; v: number }> = [];
  if (sfx) {
    cues.push({ at: 0, file: "whoosh-left", v: 0.55 }, { at: INTRO - 6, file: "hit", v: 0.45 });
    stepTimes(N, n, motion).forEach((t) => cues.push({ at: t, file: "whoosh-left", v: 0.32 }, { at: t + TURN - 2, file: "tick", v: 0.3 }));
    if (props.title) cues.push({ at: titleAt, file: "chime", v: 0.38 });
    if (outro === "zoom") cues.push({ at: N - OUT, file: "whoosh-up", v: 0.5 });
  }

  return (
    <AbsoluteFill style={{ overflow: "hidden", backgroundColor: bg === "transparent" ? undefined : bg === "paper" ? "#f1e9de" : "#07050a" }}>
      {bg === "blur" && [bgImg(photos[a], 1 - mixAB, "a"), bgImg(photos[b], mixAB, "b")]}
      {bg === "dark" && <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 45%, #2a1a1e 0%, #07050a 70%)" }} />}
      {bg === "paper" && <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 40%, #fbf6ee 0%, #e6dccd 80%)" }} />}
      {bg !== "transparent" && <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, transparent 45%, rgba(0,0,0,0.5) 100%)" }} />}
      <AbsoluteFill style={{ perspective: P, perspectiveOrigin: `50% ${50 + (cy / H) * 100 - 8}%` }}>
        {cards
          .slice()
          .sort((p, q) => p.z - q.z)
          .map((c) => c.el)}
      </AbsoluteFill>
      {(words.length > 0 || subText) && (
        <div style={{ position: "absolute", left: 0, right: 0, top: titleTop, textAlign: "center", direction: L.dir, opacity: gone }}>
          {words.length > 0 && (
            <div style={{ fontFamily: L.serif, fontStyle: it ? "italic" : "normal", fontSize: tfs, lineHeight: lineFor(L, 1.05), color: bg === "paper" ? "#2a1a10" : "#fffaf0", textShadow: bg === "paper" ? undefined : "0 0.05em 0.3em rgba(0,0,0,0.5)", whiteSpace: "nowrap" }}>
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
                marginTop: tfs * 0.2,
                fontFamily: L.sans,
                fontWeight: 600,
                fontSize: sfs,
                letterSpacing: trackFor(L, "0.24em"),
                lineHeight: lineFor(L, 1.2),
                color: mixHex(accent, [255, 248, 230], bg === "paper" ? -0.3 : 0.25),
                opacity: interpolate(frame, [titleAt + 10, titleAt + 22], [0, 1], clamp),
                whiteSpace: "nowrap",
              }}
            >
              {subText}
            </div>
          )}
        </div>
      )}
      {cues.map((c, i) =>
        c.at < N ? (
          <Sequence key={i} from={c.at} durationInFrames={Math.min(Math.round(fps * 2.2), N - c.at)} layout="none">
            <Html5Audio src={staticFile(`sfx/${c.file}.wav`)} volume={Math.min(1, c.v * vol * 2.95)} />
          </Sequence>
        ) : null,
      )}
    </AbsoluteFill>
  );
};

export const PhotoCarousel3D = withFonts(PhotoCarousel3DInner, ["sans", "serif"]);
