import React from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { getInfo as yellowtail } from "@remotion/google-fonts/Yellowtail";
import { getInfo as lexendExa } from "@remotion/google-fonts/LexendExa";
import { getInfo as poppins } from "@remotion/google-fonts/Poppins";
import { Cue, SfxCues } from "../sfx";
import { langOf, withFonts } from "../lang";
import { Clip, Fit, FitContext, Typed, clamp, familyOf, graphemes, hash, ramp, textWidth, useColumn, useExtraFonts } from "../components/Stage";

// "What is ___?" explainer title over a talking head: a white handwritten line writes itself on, an orange
// neon word types in between clusters of glowing pixels, and later a red question pill smears in at the top
// with a quick camera punch-in while a red outline flickers around the speaker's head.

export type PixelTitleProps = {
  lead: string; // white handwritten line ("What is")
  word: string; // glowing orange word that types itself in ("Creatine")
  label?: string; // question on a red pill near the top ("What's it used for?")
  src?: string; // the clip (public/ or https); a built-in demo clip when left out
  start?: number; // seconds to skip into the clip
  cutout?: string; // the same clip with only the person kept (tools/cutout.py): draws the outline around the head
  accent?: string; // orange of the word, pixels and pill
  y?: number; // height of the orange word (0-1 of the frame, default 0.55)
  labelAt?: number; // seconds before the pill comes in (default 2.13)
  outline?: boolean; // red outline around the head when the pill lands (needs cutout, default on)
  head?: [number, number, number]; // the speaker's head: centre x, centre y (0-1 of the frame) and half its width (0-1 of the width)
  seconds?: number; // default 4
  fit?: Fit; // in a 16:9 or 1:1 frame: "column" keeps a phone (9:16) clip upright in the middle with blurred sides; "cover" (default) fills the frame
  clipAudio?: boolean;
  transparent?: boolean; // no clip drawn (used over the user's video by EditPlan)
  sfx?: boolean;
  sfxVolume?: number;
};

export const pixelTitleSeconds = (p: Partial<PixelTitleProps>) => p.seconds ?? 4;
const YELLOWTAIL = familyOf(yellowtail);
const LEXEND = familyOf(lexendExa); // thin and wide, like the neon word in the reference
const POPPINS = familyOf(poppins);
const DEMO = { src: "demo/talk.mp4", cutout: "demo/talk.cutout.webm" };

// One glowing square pixel.
export const Pixel: React.FC<{ x: number; y: number; s: number; on: number; color?: string }> = ({ x, y, s, on, color = "#ff4a1c" }) =>
  on <= 0 ? null : (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        width: s,
        height: s,
        borderRadius: s * 0.1,
        opacity: on,
        background: `radial-gradient(circle at 50% 42%, #ffc07a 0%, ${color} 50%, #d8220c 100%)`,
        boxShadow: `0 0 ${s * 0.3}px rgba(255,80,20,0.85), 0 0 ${s * 0.8}px rgba(255,40,10,0.45)`,
      }}
    />
  );

// A Tetris-like group of pixels: cells are [column, row] steps from the anchor (dir -1 = columns go left).
// They flicker in one after another from `at`, then a cell blinks off now and then.
export const Cluster: React.FC<{ x: number; y: number; s: number; cells: [number, number][]; at: number; dir?: 1 | -1; color?: string; seed?: number; per?: number }> = ({
  x,
  y,
  s,
  cells,
  at,
  dir = 1,
  color,
  seed = 0,
  per = 1.5,
}) => {
  const frame = useCurrentFrame();
  const p = s * 1.12;
  return (
    <>
      {cells.map(([cx, cy], k) => {
        const t = frame - at - k * per;
        if (t < 0) return null;
        const flick = t < 5 ? (hash(frame * 7.3 + k * 11 + seed) > 0.4 ? 1 : 0.15) : 1;
        const blink = t > 8 && hash(Math.floor(frame / 3) * 3.7 + k * 5.1 + seed) > 0.93 ? 0 : 1;
        return <Pixel key={k} x={x + dir * cx * p - (dir < 0 ? s : 0)} y={y + cy * p} s={s} on={flick * blink} color={color} />;
      })}
    </>
  );
};

const PixelTitleInner: React.FC<PixelTitleProps> = ({
  lead,
  word,
  label,
  src,
  start,
  cutout,
  accent = "#ff5a1f",
  y = 0.55,
  labelAt = 2.13,
  outline = true,
  head = [0.5, 0.3, 0.11],
  fit = "cover",
  clipAudio = false,
  transparent = false,
  sfx = true,
  sfxVolume = 0.6,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames: N } = useVideoConfig();
  const c = useColumn();
  const { u, W, H } = c;
  const ready = useExtraFonts(
    [
      { m: yellowtail, weights: ["400"] },
      { m: lexendExa, weights: ["300"] },
      { m: poppins, weights: ["600"] },
    ],
    "PixelTitle",
  );
  if (!ready) return null;

  const clip = src ?? (transparent ? undefined : DEMO.src);
  const cut = cutout ?? (src || transparent ? undefined : DEMO.cutout); // over someone's video, never the demo person
  const L = langOf(lead, word, label);
  const latin = L.script === "latin";
  const rtl = L.dir === "rtl";
  const LA = Math.round(labelAt * fps);

  // the clip: a quick whip-blur in, a slow push, and a punch-in when the pill lands
  const whip = interpolate(frame, [0, 4], [1, 0], { ...clamp, easing: Easing.out(Easing.quad) });
  const punch = label ? interpolate(frame, [LA, LA + 3, LA + 9], [0, 1, 0], { ...clamp, easing: Easing.inOut(Easing.quad) }) : 0;
  const zoom = (1 + 0.1 * whip) * interpolate(frame, [0, N], [1, 1.04]) * (1 + 0.14 * punch);
  const grade = `blur(${14 * u * whip}px) sepia(0.55) saturate(1.5) hue-rotate(-12deg) brightness(0.8) contrast(1.12)`;

  // text sizes, fitted to the column
  const cx = W / 2;
  const leadFont = latin ? YELLOWTAIL : L.display;
  const leadW100 = textWidth(lead, `${latin ? 400 : 500} 100px ${leadFont}`);
  const leadSize = Math.min((latin ? 124 : 92) * u, (c.w * 0.72 * 100) / Math.max(1, leadW100));
  const leadW = (leadW100 * leadSize) / 100;
  const wordFont = latin ? LEXEND : L.display;
  const wordW100 = textWidth(word, `${latin ? 300 : 700} 100px ${wordFont}`) * (latin ? 1.01 : 1);
  const wordSize = Math.min((latin ? 72 : 92) * u, (c.w * 0.56 * 100) / Math.max(1, wordW100));
  const wordW = (wordW100 * wordSize) / 100;
  const wordY = c.y + c.h * y;
  const leadY = wordY - c.h * 0.061 - (latin ? 0 : wordSize * 0.15);
  const pad = 30 * u;

  // write-on of the lead: a soft edge sweeping along the reading direction
  const w = interpolate(frame, [2, 15], [0, 1], { ...clamp, easing: Easing.inOut(Easing.sin) });
  const edge = 70 * u;
  const sweep = w * (leadW + 2 * pad + edge) - edge;
  const leadMask = `linear-gradient(${rtl ? 270 : 90}deg, #000 ${sweep}px, rgba(0,0,0,0) ${sweep + edge}px)`;

  // pixels
  const s = 34 * u;
  const leftX = cx - leadW / 2 - 18 * u;
  const rightX = cx + wordW / 2 + 14 * u;

  // pill
  const pillT = frame - LA;
  const pillOn = label && pillT >= 0;
  // measured: it opens from the middle, overshoots about 16% and settles by the 10th frame
  const sx = interpolate(pillT, [0, 1, 2, 4, 6, 10], [0.25, 0.68, 0.93, 1.16, 1.08, 1], clamp);
  const sy = interpolate(pillT, [0, 1, 2, 4, 6, 10], [0.4, 0.85, 1.05, 1.16, 1.06, 1], clamp);
  const smear = interpolate(pillT, [0, 4], [1, 0], clamp);
  const pillFs = (latin ? 59 : 56) * u;
  const pill = (
    <div
      style={{
        display: "inline-block",
        padding: `${pillFs * 0.27}px ${pillFs * 0.46}px ${pillFs * 0.3}px`,
        borderRadius: pillFs * 0.58,
        background: "linear-gradient(180deg, #f8602e 0%, #e63c1b 55%, #ca2a12 100%)",
        border: `${2 * u}px solid rgba(255,150,100,0.85)`,
        boxShadow: `0 0 ${24 * u}px rgba(255,60,20,0.6), inset 0 ${1.5 * u}px 0 rgba(255,210,180,0.55)`,
        fontFamily: latin ? POPPINS : L.sans,
        fontWeight: 600,
        fontSize: pillFs,
        lineHeight: 1.1,
        color: "#ffffff",
        whiteSpace: "nowrap",
        direction: L.dir,
      }}
    >
      {label}
    </div>
  );

  // two loose pixels near the top drift to the middle (faster and faster) and the pill pops out of them
  const sp = 42 * u;
  const meet = label ? interpolate(frame, [LA - 31, LA - 1], [0, 1], { ...clamp, easing: Easing.in(Easing.cubic) }) : 0;
  const drift = (f: number) => c.x + c.w * (f + (0.5 - f) * meet) - sp / 2;

  // a wavy red echo of the head's outline appears above the pill, drifts up and fades
  const ol = cut && outline && label ? interpolate(pillT, [6, 8, 20, 28], [0, 1, 1, 0], clamp) : 0;
  const lift = interpolate(pillT, [6, 28], [0, 1], clamp);
  const headX = c.x + c.w * head[0];
  const headY = c.y + c.h * head[1];
  const seed = Math.floor(frame / 2);
  // only around the head: an ellipse a little above its centre
  const headMask = `radial-gradient(ellipse ${head[2] * c.w * 2.1}px ${head[2] * c.w * 1.75}px at ${c.x + c.w * head[0]}px ${c.y + c.h * head[1] - head[2] * c.w * 0.35}px, #000 62%, rgba(0,0,0,0) 100%)`;

  const cues: Cue[] = [
    { at: 1, file: "swish-1", v: 0.28 },
    { at: 2, file: "glitch", v: 0.12 },
  ];
  const n = graphemes(word).length;
  for (let k = 0; k < n; k += 2) cues.push({ at: 6 + k * 1.3, file: `key-${((k / 2) % 4) + 1}`, v: 0.12 });
  if (label) cues.push({ at: LA - 1, file: "whoosh-up", v: 0.3 }, { at: LA + 1, file: "pop-2", v: 0.26 });
  if (cut && outline && label) cues.push({ at: LA + 7, file: "shimmer", v: 0.16 });

  return (
    <FitContext.Provider value={fit}>
    <AbsoluteFill>
      {clip && (
        <>
          <Clip src={clip} start={start} zoom={zoom} origin="50% 45%" muted={!clipAudio} filter={grade} />
          <AbsoluteFill style={{ background: "rgba(255,160,100,0.16)", mixBlendMode: "multiply" }} />
          <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 42%, rgba(0,0,0,0) 38%, rgba(8,2,0,0.62) 100%)" }} />
        </>
      )}
      {ol > 0 && cut && (
        <>
          <svg width={0} height={0} style={{ position: "absolute" }}>
            <filter id="ptOutline" x="-5%" y="-5%" width="110%" height="110%" colorInterpolationFilters="sRGB">
              <feMorphology in="SourceAlpha" operator="dilate" radius={20 * u} result="outer" />
              <feMorphology in="SourceAlpha" operator="dilate" radius={17.5 * u} result="inner" />
              <feComposite in="outer" in2="inner" operator="out" result="ring" />
              <feTurbulence type="fractalNoise" baseFrequency={0.011 / u} numOctaves={2} seed={seed} result="noise" />
              <feDisplacementMap in="ring" in2="noise" scale={26 * u} xChannelSelector="R" yChannelSelector="G" result="wavy" />
              <feFlood floodColor="#d0200f" result="red" />
              <feComposite in="red" in2="wavy" operator="in" result="line" />
              <feGaussianBlur in="line" stdDeviation={4 * u} result="glow" />
              <feMerge>
                <feMergeNode in="glow" />
                <feMergeNode in="glow" />
                <feMergeNode in="line" />
              </feMerge>
            </filter>
          </svg>
          <AbsoluteFill style={{ transform: `translateY(${-c.h * (0.17 + 0.03 * lift)}px) scale(${1.38 + 0.08 * lift})`, transformOrigin: `${headX}px ${headY}px` }}>
            <Clip
              src={cut}
              start={start}
              alpha
              zoom={zoom}
              origin="50% 45%"
              filter="url(#ptOutline)"
              style={{ opacity: ol * (hash(frame * 3.1) > 0.15 ? 0.85 : 0.45), WebkitMaskImage: headMask, maskImage: headMask }}
            />
          </AbsoluteFill>
        </>
      )}
      {/* pixels */}
      <Cluster x={leftX} y={leadY - s * 1.25} s={s} dir={-1} at={2} seed={1} cells={[[0, 0], [1, 0], [2, 0], [1, 1], [2, 1], [2, 2]]} />
      <Cluster x={rightX} y={wordY - s * 0.55} s={s} at={7} seed={2} cells={[[1, 0], [0, 1], [1, 1]]} />
      {(!label || frame < LA) && (
        <>
          <Cluster x={drift(0.17)} y={c.y + c.h * 0.149 - sp / 2} s={sp} at={22} seed={3} cells={[[0, 0]]} />
          <Cluster x={drift(0.83)} y={c.y + c.h * 0.149 - sp / 2} s={sp} at={25} seed={4} cells={[[0, 0]]} />
        </>
      )}
      {/* the handwritten lead */}
      <div style={{ position: "absolute", left: 0, width: W, top: leadY, transform: "translateY(-50%)", textAlign: "center" }}>
        <span
          style={{
            display: "inline-block",
            padding: `0 ${pad}px`,
            fontFamily: leadFont,
            fontWeight: latin ? 400 : 500,
            fontSize: leadSize,
            lineHeight: 1.25,
            color: "#ffffff",
            textShadow: `0 0 ${10 * u}px rgba(255,255,255,0.45), 0 ${2 * u}px ${8 * u}px rgba(0,0,0,0.35)`,
            whiteSpace: "nowrap",
            direction: L.dir,
            WebkitMaskImage: w < 1 ? leadMask : undefined,
            maskImage: w < 1 ? leadMask : undefined,
          }}
        >
          {lead}
        </span>
      </div>
      {/* the orange neon word */}
      <div
        style={{
          position: "absolute",
          left: 0,
          width: W,
          top: wordY,
          transform: "translateY(-50%)",
          textAlign: "center",
          fontFamily: wordFont,
          fontWeight: latin ? 300 : 700,
          fontSize: wordSize,
          letterSpacing: latin ? "0.01em" : 0,
          lineHeight: 1.3,
          color: "#ff5a2c",
          textShadow: latin
            ? `0 0 ${1.5 * u}px #ffb48a, 0 0 ${7 * u}px ${accent}, 0 0 ${18 * u}px rgba(255,40,0,0.75), 0 0 ${38 * u}px rgba(255,30,0,0.38)`
            : `0 0 ${1.6 * u}px #6a0c00, 0 0 ${2.4 * u}px #ffd0a0, 0 0 ${10 * u}px ${accent}, 0 0 ${24 * u}px rgba(255,40,0,0.75), 0 0 ${44 * u}px rgba(255,30,0,0.4)`,
          whiteSpace: "nowrap",
          direction: L.dir,
        }}
      >
        <Typed text={word} at={6} per={1.3} />
      </div>
      {/* the question pill, smearing in sideways */}
      {pillOn && (
        <div style={{ position: "absolute", left: 0, width: W, top: c.y + c.h * 0.155, transform: "translateY(-50%)", textAlign: "center" }}>
          {smear > 0 &&
            [-1, 1].map((k) => (
              <div key={k} style={{ position: "absolute", left: 0, width: W, top: 0, textAlign: "center", opacity: 0.35 * smear, transform: `translateX(${k * 60 * u * smear}px) scale(${sx * 1.1}, ${sy})` }}>
                {pill}
              </div>
            ))}
          <div style={{ display: "inline-block", transform: `scale(${sx}, ${sy})`, filter: smear > 0 ? `blur(${6 * u * smear}px)` : undefined }}>{pill}</div>
        </div>
      )}
      <SfxCues cues={cues} sfx={sfx} sfxVolume={sfxVolume} boost={3.06} />
    </AbsoluteFill>
    </FitContext.Provider>
  );
};

export const PixelTitle = withFonts(PixelTitleInner, ["sans", "display"]);
