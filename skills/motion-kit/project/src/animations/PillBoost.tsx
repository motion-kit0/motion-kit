import React from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { getInfo as yellowtail } from "@remotion/google-fonts/Yellowtail";
import { getInfo as poppins } from "@remotion/google-fonts/Poppins";
import { getInfo as archivoBlack } from "@remotion/google-fonts/ArchivoBlack";
import { Cue, SfxCues } from "../sfx";
import { langOf, withFonts } from "../lang";
import { Clip, Fit, FitContext, clamp, familyOf, graphemes, hash, ramp, textWidth, useColumn, useExtraFonts } from "../components/Stage";
import { Pixel } from "./PixelTitle";

// "Looking for an energy BOOST" hook over a talking head: a light flash, a black handwritten word on a
// yellow-to-red gradient pill with red pixel blocks flying off it, a white line typing in over a swoosh,
// then the whole shot zooms out while a huge glowing word is uncovered behind a wall of red pixels.
// A gold 3D question mark and a red glow sit beside the head, and the speaker gets a warm rim glow.

export type PillBoostProps = {
  script: string; // black handwritten word on the pill ("Looking")
  line?: string; // white line under it ("for an *energy*"); a *word* in stars is bold
  big: string; // huge glowing word ("BOOST")
  doodle?: "question" | "exclaim" | "none"; // gold mark beside the head
  blob?: boolean; // red glow on the other side of the head (default on)
  head?: [number, number, number]; // the speaker's head: centre x, centre y (0-1 of the frame) and half its width, so the marks sit beside it
  src?: string; // the clip (public/ or https); a built-in demo clip when left out
  start?: number;
  cutout?: string; // the same clip with only the person kept (tools/cutout.py): gives the speaker a warm rim glow
  accent?: string; // red of the pixels and the pill's end
  accent2?: string; // orange where the big word turns from cream to red
  y?: number; // height of the white line (0-1 of the frame, default 0.54)
  seconds?: number; // default 3.4
  fit?: Fit; // in a 16:9 or 1:1 frame: "column" keeps a phone (9:16) clip upright in the middle with blurred sides; "cover" (default) fills the frame
  clipAudio?: boolean;
  transparent?: boolean; // no clip drawn (used over the user's video by EditPlan)
  sfx?: boolean;
  sfxVolume?: number;
};

export const pillBoostSeconds = (p: Partial<PillBoostProps>) => p.seconds ?? 3.4;
const YELLOWTAIL = familyOf(yellowtail);
const POPPINS = familyOf(poppins);
const ARCHIVO = familyOf(archivoBlack);
const DEMO = { src: "demo/boost.mp4", cutout: "demo/boost.cutout.webm", head: [0.5, 0.2, 0.2] as [number, number, number] };

const parts = (line: string) => line.split(/(\*[^*]+\*)/).filter(Boolean).map((t) => ({ t: t.replace(/^\*|\*$/g, ""), em: /^\*.*\*$/.test(t) }));

const PillBoostInner: React.FC<PillBoostProps> = ({
  script,
  line,
  big,
  doodle = "question",
  blob = true,
  head,
  src,
  start,
  cutout,
  accent = "#c40d08",
  accent2 = "#fa9450",
  y = 0.54,
  fit = "cover",
  clipAudio = false,
  transparent = false,
  sfx = true,
  sfxVolume = 0.6,
}) => {
  const frame = useCurrentFrame();
  const c = useColumn();
  const { u, W, H } = c;
  const ready = useExtraFonts(
    [
      { m: yellowtail, weights: ["400"] },
      { m: poppins, weights: ["400", "600"] },
      { m: archivoBlack, weights: ["400"] },
    ],
    "PillBoost",
  );
  if (!ready) return null;

  const clip = src ?? (transparent ? undefined : DEMO.src);
  const cut = cutout ?? (src || transparent ? undefined : DEMO.cutout); // over someone's video, never the demo person
  const hd = head ?? (src ? [0.5, 0.3, 0.1] : DEMO.head);
  const L = langOf(script, line, big);
  const latin = L.script === "latin";
  const rtl = L.dir === "rtl";

  // the shot starts pushed in and zooms out once the line is written
  const ZO = 21;
  const Z = interpolate(frame, [ZO, ZO + 4], [1.45, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const flash = interpolate(frame, [0, 4], [0.8, 0], clamp);
  const blur = interpolate(frame, [0, 6], [18, 0], clamp) * u;
  const grade = `blur(${blur}px) sepia(0.5) saturate(1.45) hue-rotate(-18deg) brightness(0.72) contrast(1.15)`;

  // layout
  const cx = W / 2;
  const lineY = c.y + c.h * y;
  const pillY = lineY - c.h * 0.036;
  const bigY = lineY + c.h * 0.05;
  const scriptFont = latin ? YELLOWTAIL : L.display;
  const sW100 = textWidth(script, `${latin ? 400 : 600} 100px ${scriptFont}`);
  const scriptSize = Math.min((latin ? 92 : 66) * u, (c.w * 0.4 * 100) / Math.max(1, sW100));
  const scriptW = (sW100 * scriptSize) / 100;
  const pillH = 64 * u;
  const pillW = scriptW + 27 * u;
  const lineParts = line ? parts(line) : [];
  const lineFont = latin ? POPPINS : L.sans;
  const lW100 = lineParts.reduce((a, p) => a + textWidth(p.t, `${p.em ? 600 : 400} 100px ${lineFont}`), 0);
  const lineSize = Math.min((latin ? 58 : 52) * u, (c.w * 0.62 * 100) / Math.max(1, lW100));
  const bigFont = latin ? ARCHIVO : L.display;
  const bigText = latin ? big.toUpperCase() : big;
  const bW100 = textWidth(bigText, `${latin ? 400 : 800} 100px ${bigFont}`);
  const bigSize = Math.min((latin ? 150 : 128) * u, (c.w * 0.56 * 100) / Math.max(1, bW100));
  const bigW = (bW100 * bigSize) / 100;

  // pill and script pop in together, already written (measured: small at frame 5, a little over size at 7)
  const pillIn = interpolate(frame, [5, 6, 7, 9], [0.6, 0.97, 1.06, 1], clamp);
  const pillOn = ramp(frame, 4.4, 5);

  // the white line types in
  const g = lineParts.map((p) => graphemes(p.t));
  const total = g.reduce((a, x) => a + x.length, 0);
  const shown = Math.max(0, Math.min(total, Math.floor((frame - 12) / 0.75) + 1));
  let left = shown;
  const lineEl = lineParts.map((p, k) => {
    const n = Math.max(0, Math.min(g[k].length, left));
    left -= n;
    const st: React.CSSProperties = { fontWeight: p.em ? 600 : 400 };
    return (
      <span key={k} style={st}>
        {g[k].slice(0, n).join("")}
        <span style={{ opacity: 0 }}>{g[k].slice(n).join("")}</span>
      </span>
    );
  });
  const swoosh = interpolate(frame, [15, 22], [0, 1], { ...clamp, easing: Easing.out(Easing.quad) });
  const swooshOut = interpolate(frame, [22, 27], [1, 0], clamp);

  // the big word is uncovered left to right behind a moving wall of red pixels
  const R0 = 24;
  const R1 = 39;
  const rev = interpolate(frame, [R0, R1], [0, 1], { ...clamp, easing: Easing.inOut(Easing.quad) });
  const bigLeft = cx - bigW / 2 - 12 * u;
  const revX = (rtl ? 1 - rev : rev) * (bigW + 24 * u);
  const bigMask = rtl
    ? `linear-gradient(90deg, rgba(0,0,0,0) ${revX}px, #000 ${revX}px)`
    : `linear-gradient(90deg, #000 ${revX}px, rgba(0,0,0,0) ${revX}px)`;
  const bs = 40 * u;

  // marks beside the head
  const mark = ramp(frame, 24, 28);
  const markPop = interpolate(frame, [24, 27, 30], [0.5, 1.12, 1], clamp);
  const bob = Math.sin(frame / 9) * 6 * u;
  const hr = hd[2] ?? 0.1;
  const qx = c.x + c.w * Math.max(0.1, hd[0] - hr - 0.07);
  const qy = c.y + c.h * (hd[1] + 0.02);
  const bx = c.x + c.w * Math.min(0.9, hd[0] + hr + 0.09);
  const by = c.y + c.h * (hd[1] + 0.03);

  const cues: Cue[] = [
    { at: 0, file: "swish-2", v: 0.3 },
    { at: 5, file: "pop-3", v: 0.24 },
    { at: 6, file: "glitch", v: 0.14 },
    { at: 15, file: "swish-soft", v: 0.2 },
    { at: ZO, file: "whoosh-out", v: 0.3 },
  ];
  for (let k = 0; k < total; k += 3) cues.push({ at: 12 + k * 0.75, file: `key-${((k / 3) % 4) + 1}`, v: 0.1 });
  if (doodle !== "none") cues.push({ at: 24, file: "pop", v: 0.22 });
  const nb = graphemes(bigText).length;
  for (let k = 0; k < nb; k++) cues.push({ at: R0 + ((R1 - R0) * (k + 0.5)) / nb, file: `tap-${(k % 3) + 1}`, v: 0.16 });
  cues.push({ at: R1, file: "hit", v: 0.3 });

  return (
    <FitContext.Provider value={fit}>
    <AbsoluteFill>
      <AbsoluteFill style={{ transform: `scale(${Z})`, transformOrigin: "50% 45%" }}>
        {clip && (
          <>
            <Clip src={clip} start={start} muted={!clipAudio} filter={grade} />
            <AbsoluteFill style={{ background: "rgba(255,130,80,0.2)", mixBlendMode: "multiply" }} />
            <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 40%, rgba(0,0,0,0) 35%, rgba(10,2,0,0.65) 100%)" }} />
          </>
        )}
        {/* warm rim glow around the speaker */}
        {cut && (
          <Clip
            src={cut}
            start={start}
            alpha
            filter={`blur(${blur}px) sepia(0.5) saturate(1.45) hue-rotate(-18deg) brightness(0.74) contrast(1.15) drop-shadow(0 0 ${5 * u}px rgba(255,70,20,0.95)) drop-shadow(0 0 ${16 * u}px rgba(255,40,0,0.6))`}
            style={{ opacity: ramp(frame, 3, 8) }}
          />
        )}
        {/* gold question mark and red glow beside the head */}
        {doodle !== "none" && mark > 0 && (
          <div
            style={{
              position: "absolute",
              left: qx,
              top: qy + bob,
              transform: `translate(-50%, -50%) rotate(-10deg) scale(${markPop})`,
              opacity: mark,
              fontFamily: ARCHIVO,
              fontSize: 200 * u, // about 0.075 of the frame height, as in the reference
              lineHeight: 1,
              color: "transparent",
              backgroundImage: "linear-gradient(170deg, #fff6c4 0%, #ffd84a 45%, #f0a414 100%)",
              WebkitBackgroundClip: "text",
              backgroundClip: "text",
              filter: `drop-shadow(${3 * u}px ${4 * u}px 0 #b8670a) drop-shadow(${2 * u}px ${3 * u}px 0 #8a4806) drop-shadow(0 0 ${14 * u}px rgba(255,190,40,0.7))`,
            }}
          >
            {doodle === "exclaim" ? "!" : "?"}
          </div>
        )}
        {blob && mark > 0 && (
          <svg width={170 * u} height={158 * u} viewBox="0 0 140 130" style={{ position: "absolute", left: bx - 85 * u, top: by - 79 * u + bob * 0.6, opacity: mark * 0.95, transform: `scale(${markPop})`, overflow: "visible" }}>
            <defs>
              <filter id="pbBlob" x="-50%" y="-50%" width="200%" height="200%">
                <feGaussianBlur stdDeviation="9" />
              </filter>
              <radialGradient id="pbBlobG" cx="50%" cy="45%" r="60%">
                <stop offset="0" stopColor="#ff6a50" />
                <stop offset="0.55" stopColor="#ee1c1c" />
                <stop offset="1" stopColor="#a00008" />
              </radialGradient>
            </defs>
            <path d="M70 118 C20 86 6 60 14 38 C22 16 52 12 70 36 C88 12 118 16 126 38 C134 60 120 86 70 118 Z" fill="#ff2a1a" filter="url(#pbBlob)" opacity="0.9" />
            <path d="M70 108 C28 80 18 60 24 42 C30 24 54 22 70 42 C86 22 110 24 116 42 C122 60 112 80 70 108 Z" fill="url(#pbBlobG)" opacity="0.85" style={{ filter: "blur(3px)" }} />
          </svg>
        )}
        {/* the gradient pill with the handwritten word */}
        <div
          style={{
            position: "absolute",
            left: cx - pillW / 2,
            top: pillY - pillH / 2,
            width: pillW,
            height: pillH,
            borderRadius: pillH / 2,
            // measured on the reference: gold cream for the first fifth, orange, then red-orange, deep red from 70%
            background: `linear-gradient(90deg, #f6d27e 0%, #f2c66e 15%, #f6a062 28%, #ec5c3a 42%, #ea5a44 56%, ${accent} 69%, #b80a04 100%)`,
            boxShadow: `0 0 ${18 * u}px rgba(255,120,30,0.65), ${10 * u}px 0 ${26 * u}px ${accent}aa`,
            transform: `scale(${pillIn})`,
            opacity: pillOn,
          }}
        />
        <div style={{ position: "absolute", left: 0, width: W, top: pillY - pillH * 0.12, transform: `translateY(-50%) scale(${pillIn})`, transformOrigin: `${cx}px calc(50% + ${pillH * 0.12}px)`, textAlign: "center", opacity: pillOn }}>
          <span
            style={{
              display: "inline-block",
              padding: `0 ${30 * u}px`,
              fontFamily: scriptFont,
              fontWeight: latin ? 400 : 600,
              fontSize: scriptSize,
              lineHeight: 1.3,
              color: "#14100e",
              whiteSpace: "nowrap",
              direction: L.dir,
            }}
          >
            {script}
          </span>
        </div>
        {/* red pixel blocks flying off the pill */}
        {frame >= 6 &&
          frame < 21 &&
          Array.from({ length: 10 }).map((_, k) => {
            const side = k % 2 ? 1 : -1;
            const t = frame - 6 - (k >> 1);
            if (t < 0) return null;
            const out = interpolate(t, [0, 12], [0, 1], { ...clamp, easing: Easing.out(Easing.quad) });
            const x0 = cx + side * (pillW / 2 + (20 + hash(k * 3.1) * 40) * u);
            const yy = pillY + (hash(k * 5.7) - 0.5) * pillH * 2.4;
            const sz = (30 + hash(k * 7.9) * 22) * u;
            const on = (hash(frame * 3.3 + k) > 0.25 ? 1 : 0.2) * interpolate(t, [8, 14], [1, 0], clamp);
            return <Pixel key={k} x={x0 + side * out * (60 + hash(k) * 90) * u - sz / 2} y={yy - sz / 2} s={sz} on={on} color={accent} />;
          })}
        {/* the white line with its swoosh */}
        {line && (
          <div style={{ position: "absolute", left: 0, width: W, top: lineY, transform: "translateY(-50%)", textAlign: "center", fontFamily: lineFont, fontSize: lineSize, lineHeight: 1.3, color: "#ffffff", whiteSpace: "nowrap", direction: L.dir, textShadow: `0 ${2 * u}px ${10 * u}px rgba(0,0,0,0.45)` }}>
            {lineEl}
          </div>
        )}
        {line && swooshOut > 0 && (
          <svg width={W} height={H} style={{ position: "absolute", inset: 0, opacity: swooshOut }}>
            <path
              d={`M ${cx - lW100 * lineSize * 0.0052} ${lineY + lineSize * 0.62} Q ${cx} ${lineY + lineSize * 0.95} ${cx + lW100 * lineSize * 0.0054} ${lineY + lineSize * 0.42}`}
              fill="none"
              stroke="#ffffff"
              strokeWidth={5 * u}
              strokeLinecap="round"
              pathLength={1}
              strokeDasharray="1 1"
              strokeDashoffset={1 - swoosh}
              style={{ filter: `drop-shadow(0 0 ${6 * u}px rgba(255,255,255,0.8))` }}
            />
          </svg>
        )}
        {/* the big glowing word */}
        {frame >= R0 && (
          <div style={{ position: "absolute", left: bigLeft, top: bigY, transform: "translateY(-50%)", filter: `drop-shadow(0 0 ${10 * u}px ${accent2}) drop-shadow(0 0 ${26 * u}px rgba(255,60,0,0.6))` }}>
            <div
              style={{
                padding: `0 ${12 * u}px`,
                fontFamily: bigFont,
                fontWeight: latin ? 400 : 800,
                fontSize: bigSize,
                lineHeight: 1.2,
                whiteSpace: "nowrap",
                color: "transparent",
                // cream on the left, a quick turn through orange to deep red on the right (as in the reference)
                backgroundImage: `radial-gradient(ellipse 30% 60% at 24% 62%, rgba(255,140,60,0.45), rgba(255,140,60,0) 100%), linear-gradient(90deg, #fff0c0 0%, #ffe2a0 34%, ${accent2} 44%, ${accent} 52%, #c20a08 100%)`,
                WebkitBackgroundClip: "text",
                backgroundClip: "text",
                direction: L.dir,
                transform: latin ? "skewX(-10deg)" : undefined, // the reference word leans forward about 10 degrees
                WebkitMaskImage: rev < 1 ? bigMask : undefined,
                maskImage: rev < 1 ? bigMask : undefined,
              }}
            >
              {bigText}
            </div>
          </div>
        )}
        {frame >= R0 &&
          frame < R1 + 6 &&
          Array.from({ length: 7 }).map((_, k) => {
            const ex = bigLeft + revX;
            const row = k % 3;
            const fade = interpolate(frame, [R1, R1 + 6], [1, 0], clamp);
            const jitter = (hash(Math.floor(frame / 2) * 1.7 + k * 9.3) - 0.3) * bs * 1.6;
            const xx = ex + (rtl ? -1 : 1) * (jitter + (k > 2 ? bs * 1.1 : 0)) - bs / 2;
            const yy = bigY - bigSize * 0.42 + row * bs * 1.08;
            return <Pixel key={k} x={xx} y={yy} s={bs} on={fade * (hash(frame * 2.1 + k) > 0.2 ? 1 : 0.3)} color={accent} />;
          })}
      </AbsoluteFill>
      {/* the light flash the shot opens on */}
      {flash > 0 && <AbsoluteFill style={{ background: "#ffd9dc", opacity: flash, mixBlendMode: "screen" }} />}
      <SfxCues cues={cues} sfx={sfx} sfxVolume={sfxVolume} boost={2.57} />
    </AbsoluteFill>
    </FitContext.Provider>
  );
};

export const PillBoost = withFonts(PillBoostInner, ["sans", "display"]);
