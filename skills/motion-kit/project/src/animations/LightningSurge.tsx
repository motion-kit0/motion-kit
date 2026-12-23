import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { getInfo as mrsSaint } from "@remotion/google-fonts/MrsSaintDelafield";
import { getInfo as poppins } from "@remotion/google-fonts/Poppins";
import { Cue, SfxCues } from "../sfx";
import { langOf, withFonts } from "../lang";
import { Clip, Fit, FitContext, clamp, clipBox, familyOf, hash, ramp, textWidth, useColumn, useExtraFonts } from "../components/Stage";
import { Bolt, BoltFilters, EdgeCrackleFilter, GradeFilter, ORANGE_BOLT, Pt, VBeams, along, jag, part, pathOf } from "../components/Energy";

// A power-up moment for a person standing in the frame: a white flash, then lightning crawls over the body
// (a white-hot bolt from the head down one side to the feet, orange crackles, sparks on the floor, a red
// tendril rising from the head, an orange line along the outline) while a handwritten name sits at the bottom.
// Ends in a white burst, so the next clip (PlayerCard starts with the matching bloom) can cut in under it.
// Timings measured frame by frame on the reference reel.

export type LightningSurgeProps = {
  name?: string; // handwritten name at the bottom ("Rafi Ahmed")
  sub?: string; // soft, blurred line under the name
  src?: string; // the clip (public/ or https); a built-in demo clip when left out
  start?: number; // seconds to skip into the clip
  cutout?: string; // the same clip with only the person kept (tools/cutout.py): the light V goes behind the person and the outline crackles
  head?: [number, number, number]; // the head: centre x, centre y (0-1 of the frame) and half its width (0-1 of the width)
  feet?: number; // height of the feet (0-1 of the frame, default 0.93): where the bolt ends
  scale?: number; // shrink the shot (0.7 = 70%) so a tall person leaves room for the name under the feet, as in the reference; the edges get a blurred copy. Default 1 (the demo uses 0.7)
  side?: -1 | 1; // the side of the body the bolt runs down: -1 = left on screen (default), 1 = right
  beams?: boolean; // the white V of light behind the person (default on)
  burst?: boolean; // white burst at the end (default on)
  accent?: string; // orange of the crackle
  seconds?: number; // default 1.5
  fit?: Fit; // in a 16:9 or 1:1 frame: "column" keeps a phone (9:16) clip upright in the middle with blurred sides; "cover" (default) fills the frame
  clipAudio?: boolean;
  transparent?: boolean; // no clip drawn (used over the user's video by EditPlan)
  sfx?: boolean;
  sfxVolume?: number;
};

export const lightningSurgeSeconds = (p: Partial<LightningSurgeProps>) => p.seconds ?? 1.5;
const SIGN = familyOf(mrsSaint);
const POPPINS = familyOf(poppins);
const DEMO = { src: "demo/stand.mp4", cutout: "demo/stand.cutout.webm" };

// the way down the body: x in head half-widths (negative = towards `side`), y as a share of head-top to feet
const WAY: [number, number][] = [
  [0.15, 0],
  [-0.3, 0.1],
  [-0.9, 0.2],
  [0.2, 0.31],
  [-0.55, 0.43],
  [-1.0, 0.56],
  [-0.5, 0.73],
  [-0.85, 0.89],
  [-0.75, 1],
];

const LightningSurgeInner: React.FC<LightningSurgeProps> = ({
  name = "",
  sub,
  src,
  start,
  cutout,
  head = [0.5, 0.3, 0.075],
  feet = 0.93,
  scale,
  side = -1,
  beams = true,
  burst = true,
  accent = "#ff4a12",
  fit = "cover",
  clipAudio = false,
  transparent = false,
  sfx = true,
  sfxVolume = 0.6,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames: N } = useVideoConfig();
  const c = useColumn();
  const { u, W, H } = c;
  const ready = useExtraFonts(
    [
      { m: mrsSaint, weights: ["400"] },
      { m: poppins, weights: ["500"] },
    ],
    "LightningSurge",
  );
  if (!ready) return null;

  const clip = src ?? (transparent ? undefined : DEMO.src);
  const cut = cutout ?? (src || transparent ? undefined : DEMO.cutout); // over someone's video, never the demo person
  // the shot can be shrunk toward a point a little under the head, so the feet rise and the name sits under them
  const sc = Math.min(1, scale ?? (src ? 1 : 0.7));
  const ox = 0.5;
  const oy = Math.min(0.5, head[1] + 0.07);
  const mx = (x: number) => ox + (x - ox) * sc; // a point of the clip (0-1) to where it is drawn
  const my = (y: number) => oy + (y - oy) * sc;
  const L = langOf(name, sub);
  const latin = L.script === "latin";

  // ---- timeline (frames), as in the reference: flash 0, glow 1, short bolt 2, crackles from 3, main strike 6-10,
  // a second strike 13, white burst 14. A longer clip holds the crackle and strikes again before the burst.
  const B = burst ? Math.max(15, N - 5) : N + 99; // burst start
  const holdStrikes: number[] = [];
  for (let f = 24; f < B - 12; f += 11) holdStrikes.push(f);
  const strikes = [6, 13, ...holdStrikes, ...(B > 22 && B < N + 50 ? [B - 6] : [])];

  // ---- geometry
  const hx = c.x + c.w * mx(head[0]);
  const hy = c.y + c.h * my(head[1]);
  const hw = c.w * head[2] * sc;
  const top = hy - hw * 1.25;
  const fy = c.y + c.h * my(feet);
  const bh = fy - top;
  // (the x offsets in WAY are written for side = -1, where negative = left on screen)
  const way = WAY.map(([x, y]): Pt => [hx + (side === -1 ? x : -x) * hw, top + y * bh]);
  const foot = way[way.length - 1];

  // ---- the bolts
  const boltNodes: React.ReactNode[] = [];
  let light = 0; // how strongly the strike lights the person
  strikes.forEach((at, si) => {
    const t = frame - at;
    const main = si === 0 || si === strikes.length - 1;
    const life = main ? 5 : 2;
    if (t < 0 || t >= life) return;
    const on = main ? [1, 1, 1, 0.8, 0.45][t] : [1, 0.55][t];
    const reveal = main ? [0.55, 1, 1, 1, 1][t] : 1;
    // measured: the white core is about 15 px (1080 frame) as it lands and swells to about 35 px at the peak
    const thick = main ? [1.4, 2.4, 1.8, 1.3, 1.0][t] : [1.6, 1.0][t];
    const seed = Math.floor(frame / 2) * 13.7 + si * 101;
    const pts = jag(way, seed, 0.22, 4);
    boltNodes.push(<Bolt key={`m${si}`} d={pathOf(part(pts, reveal))} id="lsb" u={u} on={on} w={thick} />);
    // short forks off the main bolt
    for (let k = 0; k < 3; k++) {
      const p0 = along(pts, 0.2 + 0.25 * k + 0.1 * hash(seed + k));
      if (p0[1] > top + reveal * bh) continue;
      const ang = (side === -1 ? Math.PI : 0) + (hash(seed * 3 + k) - 0.5) * 1.6 + (side === -1 ? -0.5 : 0.5);
      const len = (50 + 70 * hash(seed * 5 + k)) * u;
      const p1: Pt = [p0[0] + Math.cos(ang) * len, p0[1] + Math.abs(Math.sin(ang)) * len * 0.8];
      boltNodes.push(<Bolt key={`f${si}${k}`} d={pathOf(jag([p0, p1], seed + k * 7, 0.3, 3))} id="lsb" u={u} on={on * 0.85} w={0.6} />);
    }
    light = Math.max(light, on * (main ? 1 : 0.6));
  });
  // the very first short bolt, chest up to the head (frame 2)
  if (frame === 2 || frame === 3) {
    const pts = jag([way[3], way[2], way[1], way[0]], 5.5 + frame, 0.25, 3);
    boltNodes.push(<Bolt key="first" d={pathOf(part(pts, frame === 2 ? 0.7 : 1))} id="lsb" u={u} on={frame === 2 ? 1 : 0.6} w={0.9} />);
    light = Math.max(light, 0.5);
  }

  // ---- orange crackles over the body, from frame 3 (chest and head first, then down the legs)
  const crack: React.ReactNode[] = [];
  const crackleOn = frame >= 3 && frame < B;
  if (crackleOn) {
    const epoch = Math.floor(frame / 2);
    const spread = interpolate(frame, [3, 9], [0.35, 1], clamp); // how far down the body they reach
    const count = frame < 15 ? 12 : 7;
    for (let k = 0; k < count; k++) {
      const s0 = epoch * 31.7 + k * 7.3;
      if (frame >= 15 && hash(s0 + 2) > 0.55) continue; // fewer, flickering, during the hold
      const tt = hash(s0) * spread;
      const p = along(way, tt);
      const off = (hash(s0 + 1) - 0.5) * 1.5 * hw;
      const a: Pt = [p[0] + off, p[1]];
      const ang = Math.PI / 2 + (hash(s0 + 3) - 0.5) * 2.2;
      const len = (40 + 70 * hash(s0 + 4)) * u;
      const b: Pt = [a[0] + Math.cos(ang) * len, a[1] + Math.sin(ang) * len];
      crack.push(<Bolt key={`c${k}`} d={pathOf(jag([a, b], s0, 0.35, 3))} id="lsb" u={u} on={0.9} w={0.5} look={ORANGE_BOLT} />);
    }
  }

  // ---- sparks on the floor at the foot
  const sparks: React.ReactNode[] = [];
  if ((frame >= 4 && frame < 13) || strikes.some((s) => frame >= s && frame < s + 3)) {
    const epoch = Math.floor(frame / 2);
    for (let k = 0; k < 7; k++) {
      const s0 = epoch * 17.1 + k * 3.9;
      const dir = hash(s0) > 0.3 ? (side === -1 ? -1 : 1) : side === -1 ? 1 : -1;
      const len = (30 + 90 * hash(s0 + 1)) * u;
      const a: Pt = [foot[0] + (hash(s0 + 2) - 0.5) * 30 * u, foot[1] - 4 * u];
      const b: Pt = [a[0] + dir * len, a[1] - (hash(s0 + 3) * 0.3 + 0.02) * len];
      sparks.push(<Bolt key={`s${k}`} d={pathOf(jag([a, b], s0, 0.25, 2))} id="lsb" u={u} on={0.85} w={0.32} look={ORANGE_BOLT} />);
    }
  }

  // ---- the red tendril rising from the head (from frame 6)
  let tendril: React.ReactNode = null;
  if (frame >= 6 && frame < B + 1) {
    const grow = interpolate(frame, [6, 9], [0.3, 1], clamp);
    const seed = Math.floor(frame / 2) * 5.3;
    const end: Pt = [hx - side * 0.11 * c.w, top - 0.16 * c.h];
    const mid1: Pt = [hx - side * 0.02 * c.w + (hash(seed) - 0.5) * 30 * u, top - 0.05 * c.h];
    const mid2: Pt = [hx - side * 0.07 * c.w + (hash(seed + 1) - 0.5) * 40 * u, top - 0.1 * c.h];
    const pts = jag([[hx + side * 0.1 * hw, top + 0.15 * hw], mid1, mid2, end], seed, 0.3, 3);
    tendril = <Bolt d={pathOf(part(pts, grow))} id="lsb" u={u} on={0.9} w={0.36} look={{ core: "#ffb08a", mid: "#ff3010", outer: "#d00c06" }} />;
  }

  // ---- outline crackle (needs the cut-out), the person lit by the strikes
  const edgeOn = cut ? (frame < 3 ? 0 : frame < 10 ? 0.55 : frame < B ? (hash(Math.floor(frame / 2) * 9.1) > 0.25 ? 0.95 : 0.4) : 0) : 0;
  const edgeAmount = frame < 10 ? 0.35 : frame < 15 ? 0.75 : 0.5;

  // ---- text
  const signFam = latin ? SIGN : L.display;
  const signW100 = name ? textWidth(name, `400 100px ${signFam}`) : 1;
  const signSize = Math.min((latin ? 220 : 84) * u, (c.w * 0.51 * 100) / Math.max(1, signW100));
  const textOn = Math.min(ramp(frame, 0.6, 1.6), burst ? 1 - ramp(frame, B - 4, B - 1) : 1);

  // ---- flash in, burst out
  const flash = frame < 2 ? [1, 0.08][frame] : 0;
  const bt = burst ? ramp(frame, B, N - 1) : 0;
  // the burst: the picture blooms out (brighter, softer) into white
  const bloom = burst && frame >= B ? `brightness(${1 + 3.2 * bt}) saturate(${1 - 0.5 * bt}) blur(${12 * u * bt}px)` : undefined;

  // ---- grade: the reference's red-pink gradient map (dark footage is opened up first); brighter while a bolt is lit
  const grade = `url(#lsGrade) brightness(${1 + 0.18 * light})`;

  // where the shrunk shot sits, with soft edges over the blurred copy
  const origin = `${ox * 100}% ${oy * 100}%`;
  const bx = clipBox(c, fit);
  const fx0 = bx.x + bx.w * mx(0), fx1 = bx.x + bx.w * mx(1), fy0 = bx.y + bx.h * my(0), fy1 = bx.y + bx.h * my(1), ff = 90 * u;
  const feather = `linear-gradient(90deg, rgba(0,0,0,0) ${fx0}px, #000 ${fx0 + ff}px, #000 ${fx1 - ff}px, rgba(0,0,0,0) ${fx1}px), linear-gradient(180deg, rgba(0,0,0,0) ${fy0}px, #000 ${fy0 + ff}px, #000 ${fy1 - ff}px, rgba(0,0,0,0) ${fy1}px)`;

  const cues: Cue[] = [
    { at: 0, file: "thunder", v: 0.42 },
    { at: 2, file: "spark", v: 0.3 },
    { at: 5, file: "arc", v: 0.4 },
    { at: 6, file: "zap", v: 0.34 },
    { at: 13, file: "spark", v: 0.3 },
  ];
  holdStrikes.forEach((f) => cues.push({ at: f, file: "spark", v: 0.22 }));
  if (B > 22 && B < N + 50) cues.push({ at: B - 6, file: "zap", v: 0.3 });
  if (burst && B < N) cues.push({ at: B - 1, file: "shock", v: 0.4 });

  return (
    <FitContext.Provider value={fit}>
      <AbsoluteFill style={{ background: transparent ? undefined : "#000" }}>
        <AbsoluteFill style={{ filter: bloom }}>
          <GradeFilter id="lsGrade" lift={0.48} keep={0.2} />
          {clip && (
            <>
              {sc < 1 && <Clip src={clip} start={start} zoom={1.3} origin={`50% ${oy * 100}%`} filter={`${grade} blur(${40 * u}px)`} />}
              <Clip src={clip} start={start} zoom={sc} origin={origin} muted={!clipAudio} filter={grade} style={sc < 1 ? { WebkitMaskImage: feather, maskImage: feather, WebkitMaskComposite: "source-in", maskComposite: "intersect" } : undefined} />
              <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0) 45%, rgba(20,2,4,0.55) 100%)" }} />
            </>
          )}
          {beams && <VBeams W={W} H={H} vx={c.x + c.w * 0.5} vy={c.y + c.h * 0.535} u={u} id="lsv" endY={cut ? undefined : top - 30 * u} />}
          {/* the person in front of the light V */}
          {cut && <Clip src={cut} start={start} zoom={sc} origin={origin} alpha filter={grade} />}
          {/* the strike lights up the body */}
          {light > 0 && <AbsoluteFill style={{ background: `radial-gradient(ellipse ${hw * 5}px ${bh * 0.6}px at ${hx}px ${top + bh * 0.4}px, rgba(255,240,200,0.5), rgba(255,200,120,0) 100%)`, mixBlendMode: "screen", opacity: light }} />}
          {edgeOn > 0 && cut && (
            <>
              <EdgeCrackleFilter id="lsEdge" u={u} seed={Math.floor(frame / 2)} color={accent} amount={edgeAmount} />
              <Clip src={cut} start={start} zoom={sc} origin={origin} alpha filter="url(#lsEdge)" style={{ opacity: edgeOn }} />
            </>
          )}
          {/* glow where the charge starts (frames 1-3) */}
          {frame >= 1 && frame <= 3 && (
            <AbsoluteFill
              style={{
                background: `radial-gradient(circle ${(70 + 40 * frame) * u}px at ${way[2][0]}px ${way[2][1]}px, rgba(255,255,235,0.95), rgba(255,220,140,0.5) 40%, rgba(255,160,60,0) 100%)`,
                mixBlendMode: "screen",
                opacity: [0, 1, 0.8, 0.4][frame],
              }}
            />
          )}
          <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
            <BoltFilters id="lsb" u={u} />
            {crack}
            {sparks}
            {tendril}
            {boltNodes}
          </svg>
          {/* handwritten name and the soft line under it */}
          {name && (
            <div
              style={{
                position: "absolute",
                left: 0,
                width: W,
                top: c.y + c.h * 0.843,
                transform: "translateY(-50%)",
                textAlign: "center",
                fontFamily: signFam,
                fontWeight: 400,
                fontSize: signSize,
                lineHeight: 1.3,
                color: "#ffffff",
                textShadow: `0 0 ${8 * u}px rgba(255,255,255,0.55), 0 0 ${22 * u}px rgba(255,120,140,0.45)`,
                whiteSpace: "nowrap",
                direction: L.dir,
                opacity: textOn,
              }}
            >
              {name}
            </div>
          )}
          {sub && (
            <div
              style={{
                position: "absolute",
                left: 0,
                width: W,
                top: c.y + c.h * 0.9,
                transform: "translateY(-50%)",
                textAlign: "center",
                fontFamily: latin ? POPPINS : L.sans,
                fontWeight: latin ? 500 : 600,
                fontSize: (latin ? 58 : 58) * u,
                letterSpacing: latin ? "0.06em" : 0,
                lineHeight: 1.3,
                color: "#fff4f6",
                filter: `blur(${7 * u}px)`,
                whiteSpace: "nowrap",
                direction: L.dir,
                opacity: 0.9 * textOn,
              }}
            >
              {sub}
            </div>
          )}
        </AbsoluteFill>
        {flash > 0 && <AbsoluteFill style={{ background: "#ffffff", opacity: flash }} />}
        {bt > 0 && <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 40%, #ffffff 30%, #fff2ec 100%)", opacity: Math.pow(bt, 1.6) }} />}
        <SfxCues cues={cues} sfx={sfx} sfxVolume={sfxVolume} boost={1.7} />
      </AbsoluteFill>
    </FitContext.Provider>
  );
};

export const LightningSurge = withFonts(LightningSurgeInner, ["sans", "display"]);
