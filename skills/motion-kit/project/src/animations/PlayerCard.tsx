import React from "react";
import { AbsoluteFill, Easing, Freeze, Img, OffthreadVideo, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { getInfo as bodoni } from "@remotion/google-fonts/BodoniModa";
import { getInfo as barlowC } from "@remotion/google-fonts/BarlowCondensed";
import { getInfo as mrsSaint } from "@remotion/google-fonts/MrsSaintDelafield";
import { Cue, SfxCues } from "../sfx";
import { langOf, withFonts } from "../lang";
import { Clip, Fit, FitContext, clamp, clipBox, familyOf, hash, isVideo, ramp, srcOf, textWidth, useColumn, useExtraFonts } from "../components/Stage";
import { Bolt, BoltFilters, GradeFilter, PINK_RAMP, Pt, VBeams, jag, pathOf } from "../components/Energy";

// A hero shot with a collectible player card: the picture blooms in from white with a vertical smear, a card with
// the person's rating and photo hangs above their head (gold trim, a short red electric crackle round its edge as
// it lands, a slow 3D sway and a lens glint), two more cards peek in at the edges, a huge condensed serif word sits
// at the top behind everything, smoke curls round the legs and a handwritten name signs it off at the bottom.
// Positions, sizes and timings measured on the reference reel; the card itself is an original design.

export type PlayerCardProps = {
  name?: string; // the name on the card ("RAFI")
  rating?: string; // the big number at the card's top left ("99")
  position?: string; // the short word under the number ("PRO")
  title?: string; // the huge word at the top of the frame, behind the card and the person
  signature?: string; // handwritten name at the bottom
  photo?: string; // picture on the card (public/ or https); left out = a still of the person from the clip
  src?: string; // the clip (public/ or https); a built-in demo clip when left out
  start?: number; // seconds to skip into the clip
  cutout?: string; // the same clip with only the person kept (tools/cutout.py): the light and the big word go behind the person
  head?: [number, number, number]; // the head: centre x, centre y (0-1 of the frame) and half its width (0-1 of the width)
  feet?: number; // height of the feet (0-1 of the frame): where the smoke sits
  scale?: number; // shrink the shot (0.7 = 70%) to leave room for the card over the head; edges get a blurred copy. Default 1 (the demo uses 0.7)
  cards?: boolean; // the two extra cards at the edges (default on)
  fog?: boolean; // smoke round the legs (default on)
  beams?: boolean; // the white V of light behind the person (default on)
  accent?: string; // gold of the card trim
  seconds?: number; // default 3
  fit?: Fit; // in a 16:9 or 1:1 frame: "column" keeps a phone (9:16) clip upright in the middle with blurred sides
  clipAudio?: boolean;
  transparent?: boolean; // no clip drawn (used over the user's video by EditPlan)
  sfx?: boolean;
  sfxVolume?: number;
};

export const playerCardSeconds = (p: Partial<PlayerCardProps>) => p.seconds ?? 3;
const DIDONE = familyOf(bodoni);
const COND = familyOf(barlowC);
const SIGN = familyOf(mrsSaint);
const DEMO = { src: "demo/stand.mp4", cutout: "demo/stand.cutout.webm" };

// the card outline in units of a 100-wide card, 157 tall: cut top corners, a shield point at the bottom (original)
const SHAPE: Pt[] = [
  [14, 0],
  [86, 0],
  [100, 12.6],
  [100, 128.7],
  [82, 149],
  [50, 157],
  [18, 149],
  [0, 128.7],
  [0, 12.6],
];
const INNER: Pt[] = [
  [15.6, 3.6],
  [84.4, 3.6],
  [96.4, 14.3],
  [96.4, 127.3],
  [80.2, 145.5],
  [50, 152.9],
  [19.8, 145.5],
  [3.6, 127.3],
  [3.6, 14.3],
];
const poly = (pts: Pt[]) => pts.map((p) => `${p[0]},${p[1]}`).join(" ");
// how far a line's ink reaches above its baseline, and where the baseline sits in a line-height-1 box (per px of font size)
let inkCtx: CanvasRenderingContext2D | null = null;
const inkOf = (text: string, family: string, weight: number) => {
  inkCtx = inkCtx ?? document.createElement("canvas").getContext("2d");
  if (!inkCtx) return { up: 0.7, base: 0.85 };
  inkCtx.font = `${weight} 100px ${family}`;
  const m = inkCtx.measureText(text);
  const A = (m.fontBoundingBoxAscent ?? 90) / 100;
  const D = (m.fontBoundingBoxDescent ?? 25) / 100;
  return { up: (m.actualBoundingBoxAscent || 70) / 100, base: (1 - (A + D)) / 2 + A };
};
const RED_BOLT = { core: "#ffe0e0", mid: "#ff3a3a", outer: "#d8001a" };

const PlayerCardInner: React.FC<PlayerCardProps> = ({
  name = "RAFI",
  rating = "99",
  position = "PRO",
  title = "IRONFIT",
  signature = "",
  photo,
  src,
  start,
  cutout,
  head = [0.5, 0.3, 0.075],
  feet = 0.93,
  scale,
  cards = true,
  fog = true,
  beams = true,
  accent = "#d9ae5a",
  fit = "cover",
  clipAudio = false,
  transparent = false,
  sfx = true,
  sfxVolume = 0.6,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames: N, fps } = useVideoConfig();
  const c = useColumn();
  const { u, W, H } = c;
  const ready = useExtraFonts(
    [
      { m: bodoni, weights: ["600"] },
      { m: barlowC, weights: ["600", "700"] },
      { m: mrsSaint, weights: ["400"] },
    ],
    "PlayerCard",
  );
  if (!ready) return null;

  const clip = src ?? (transparent ? undefined : DEMO.src);
  const cut = cutout ?? (src || transparent ? undefined : DEMO.cutout); // over someone's video, never the demo person
  const L = langOf(name, title, signature, position);
  const latin = L.script === "latin";

  // ---- the shot, shrunk toward a point a little under the head (as in LightningSurge)
  const sc = Math.min(1, scale ?? (src ? 1 : 0.7));
  const ox = 0.5;
  const oy = Math.min(0.5, head[1] + 0.07);
  const mx = (x: number) => ox + (x - ox) * sc;
  const my = (y: number) => oy + (y - oy) * sc;
  const origin = `${ox * 100}% ${oy * 100}%`;
  const bx = clipBox(c, fit);
  const fx0 = bx.x + bx.w * mx(0), fx1 = bx.x + bx.w * mx(1), fy0 = bx.y + bx.h * my(0), fy1 = bx.y + bx.h * my(1), ff = 90 * u;
  const feather = `linear-gradient(90deg, rgba(0,0,0,0) ${fx0}px, #000 ${fx0 + ff}px, #000 ${fx1 - ff}px, rgba(0,0,0,0) ${fx1}px), linear-gradient(180deg, rgba(0,0,0,0) ${fy0}px, #000 ${fy0 + ff}px, #000 ${fy1 - ff}px, rgba(0,0,0,0) ${fy1}px)`;
  const hx = c.x + c.w * mx(head[0]);
  const hy = c.y + c.h * my(head[1]);
  const hw = c.w * head[2] * sc;
  const headTop = hy - hw * 1.25;
  const fy = c.y + c.h * my(feet);
  const grade = "url(#pcGrade)";

  // ---- bloom in from white with a vertical smear (measured: white at 0, clear by about frame 5)
  const bloom = interpolate(frame, [0, 5], [1, 0], { ...clamp, easing: Easing.out(Easing.quad) });
  const whiteOn = interpolate(frame, [0, 1, 4], [1, 0.55, 0], clamp);

  // ---- the main card: 0.22 of the height (aspect 1.57), its bottom just over the head
  const chMax = 0.22 * c.h;
  const ch = Math.max(0.12 * c.h, Math.min(chMax, headTop - c.y - 0.03 * c.h - 0.012 * c.h));
  const cw = ch / 1.57;
  const ccx = Math.max(c.x + cw * 0.6, Math.min(c.x + c.w - cw * 0.6, hx));
  const cBottom = headTop - 0.015 * c.h;
  const land = interpolate(frame, [0, 9], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const t = frame / fps;
  const swayY = 9 * Math.sin((2 * Math.PI * t) / 2.6) * land;
  const swayX = 3.5 * Math.sin((2 * Math.PI * t) / 3.3 + 1.1) * land;
  const bob = 6 * u * Math.sin((2 * Math.PI * t) / 2.2);

  // the card photo: a still of the person (cut-out if there is one) framed on the head, or the given picture
  const photoAt = Math.min(N - 1, Math.round(0.3 * fps));
  const cardPhoto = (winW: number, winH: number) => {
    if (photo) return <Img src={srcOf(photo)} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />;
    const s0 = cut ?? clip;
    if (!s0) return null;
    const z = (winW * 0.38) / (2 * head[2] * c.w);
    const tx = winW / 2 - z * head[0] * c.w;
    const ty = winH * 0.3 - z * head[1] * c.h;
    const m = srcOf(s0);
    return (
      <div style={{ position: "absolute", left: 0, top: 0, width: c.w, height: c.h, transformOrigin: "0 0", transform: `translate(${tx}px, ${ty}px) scale(${z})` }}>
        <Freeze frame={photoAt}>
          {isVideo(m) ? (
            <OffthreadVideo src={m} muted transparent={Boolean(cut)} trimBefore={start ? Math.round(start * fps) : undefined} style={{ width: "100%", height: "100%", objectFit: "cover", filter: grade }} />
          ) : (
            <Img src={m} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          )}
        </Freeze>
      </div>
    );
  };

  const gold = accent;
  const goldHi = "#f8e6b8";
  const cardFace = (w: number, key: string, crackle: number) => {
    const k = w / 100;
    const h = 157 * k;
    const win = { x: 18 * k, y: 9 * k, w: 78 * k, h: 108 * k };
    const nameSize = Math.min(14, 76 / Math.max(0.01, textWidth(name.toUpperCase(), `700 100px ${latin ? COND : L.display}`) / 100)) * k;
    const sheen = 50 + swayY * 4;
    const outline = SHAPE.map((p): Pt => [p[0] * k, p[1] * k]);
    const bolts: React.ReactNode[] = [];
    if (crackle > 0) {
      for (let i = 0; i < outline.length; i++) {
        const a = outline[i];
        const b = outline[(i + 1) % outline.length];
        if (hash(frame * 7.1 + i * 3.3) < 0.35) continue;
        bolts.push(<Bolt key={`e${i}`} d={pathOf(jag([a, b], frame * 13.7 + i * 5.1, 0.12, 3))} id={`${key}b`} u={u} on={crackle} w={0.34} look={RED_BOLT} />);
      }
    }
    return (
      <div style={{ position: "relative", width: w, height: h }}>
        <svg width={w} height={h} viewBox="0 0 100 157" style={{ position: "absolute", inset: 0, overflow: "visible", filter: `drop-shadow(0 0 ${14 * u}px rgba(255,190,190,0.45))` }}>
          <defs>
            <linearGradient id={`${key}f`} x1="0" y1="0" x2="0.35" y2="1">
              <stop offset="0" stopColor="#4d1b1b" />
              <stop offset="0.45" stopColor="#2b0c0d" />
              <stop offset="1" stopColor="#150405" />
            </linearGradient>
            <linearGradient id={`${key}g`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor={goldHi} />
              <stop offset="0.5" stopColor={gold} />
              <stop offset="1" stopColor="#8a6420" />
            </linearGradient>
          </defs>
          <polygon points={poly(SHAPE)} fill={`url(#${key}f)`} stroke={`url(#${key}g)`} strokeWidth={1.8} />
          <polygon points={poly(INNER)} fill="none" stroke={`url(#${key}g)`} strokeWidth={0.7} opacity={0.9} />
          {/* geometric gold lines at the top right */}
          <g stroke={`url(#${key}g)`} strokeWidth={0.55} opacity={0.75} fill="none">
            <path d="M58 3.6 L96.4 42" />
            <path d="M68 3.6 L96.4 32" />
            <path d="M78 3.6 L96.4 22" />
            <path d="M96.4 52 L74 74" opacity={0.5} />
          </g>
          {/* three gold diamonds down the left */}
          {[70, 80, 90].map((y) => (
            <polygon key={y} points={`10,${y - 3} 13,${y} 10,${y + 3} 7,${y}`} fill={`url(#${key}g)`} />
          ))}
          <line x1={18} y1={119} x2={82} y2={119} stroke={`url(#${key}g)`} strokeWidth={0.8} />
        </svg>
        {/* the photo, cut to the card's shape, fading into the card at the bottom */}
        <div
          style={{
            position: "absolute",
            left: win.x,
            top: win.y,
            width: win.w,
            height: win.h,
            overflow: "hidden",
            WebkitMaskImage: "linear-gradient(180deg, #000 70%, rgba(0,0,0,0) 100%), linear-gradient(90deg, rgba(0,0,0,0) 0%, #000 12%)",
            maskImage: "linear-gradient(180deg, #000 70%, rgba(0,0,0,0) 100%), linear-gradient(90deg, rgba(0,0,0,0) 0%, #000 12%)",
            WebkitMaskComposite: "source-in",
            maskComposite: "intersect",
          }}
        >
          {cardPhoto(win.w, win.h)}
        </div>
        <div style={{ position: "absolute", left: 7 * k, top: 7 * k, fontFamily: COND, fontWeight: 700, fontSize: 27 * k, lineHeight: 1, color: goldHi, textShadow: `0 ${0.6 * k}px ${1.2 * k}px rgba(0,0,0,0.6)` }}>{rating}</div>
        <div style={{ position: "absolute", left: 8 * k, top: 35 * k, fontFamily: latin ? COND : L.sans, fontWeight: 600, fontSize: 11 * k, lineHeight: 1, letterSpacing: "0.06em", color: goldHi }}>{position}</div>
        <div style={{ position: "absolute", left: 0, width: w, top: 122 * k, textAlign: "center", fontFamily: latin ? COND : L.display, fontWeight: 700, fontSize: nameSize, lineHeight: 1.1, letterSpacing: latin ? "0.05em" : 0, color: goldHi, whiteSpace: "nowrap" }}>
          {latin ? name.toUpperCase() : name}
        </div>
        {/* a soft sheen that follows the sway */}
        <svg width={w} height={h} viewBox="0 0 100 157" style={{ position: "absolute", inset: 0, mixBlendMode: "screen" }}>
          <defs>
            <linearGradient id={`${key}s`} x1="0" y1="0" x2="1" y2="0.6">
              <stop offset={`${Math.max(0, sheen - 18)}%`} stopColor="#ffffff" stopOpacity={0} />
              <stop offset={`${sheen}%`} stopColor="#ffffff" stopOpacity={0.16} />
              <stop offset={`${Math.min(100, sheen + 18)}%`} stopColor="#ffffff" stopOpacity={0} />
            </linearGradient>
          </defs>
          <polygon points={poly(SHAPE)} fill={`url(#${key}s)`} />
        </svg>
        {crackle > 0 && (
          <svg width={w} height={h} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
            <BoltFilters id={`${key}b`} u={u} />
            {bolts}
          </svg>
        )}
      </div>
    );
  };

  // red crackle round the card as it lands (frames 1-7, flickering)
  const crackle = frame >= 1 && frame <= 7 ? [0, 1, 0.55, 1, 0.3, 0.85, 0.4, 0.2][frame] : 0;
  // lens glint near the card's bottom left (measured at about 0.37 s)
  const gl = interpolate(frame, [9, 12, 18], [0, 1, 0], clamp);

  // ---- extra cards: one big and tilted at the bottom right (partly off the frame), one small at the left edge
  const slideR = interpolate(frame, [2, 12], [1, 0], { ...clamp, easing: Easing.out(Easing.cubic) });
  const slideL = interpolate(frame, [4, 14], [1, 0], { ...clamp, easing: Easing.out(Easing.cubic) });

  // ---- the big word at the top: a condensed high-contrast serif, at most 0.18-0.81 of the width, its letters
  // 0.074 of the height tall with their tops just under the edge (measured)
  const titleFam = latin ? DIDONE : L.display;
  const titleW = title ? textWidth(title, `600 100px ${titleFam}`) / 100 : 1;
  const sx = latin ? 0.62 : 0.86;
  const ink = inkOf(title || "H", titleFam, 600);
  const titleSize = Math.min((0.074 * c.h) / ink.up, (0.633 * c.w) / (titleW * sx));
  const titleTop = c.y + 0.004 * c.h - (ink.base - ink.up) * titleSize;
  // ---- signature
  const signFam = latin ? SIGN : L.display;
  const signW = signature ? textWidth(signature, `400 100px ${signFam}`) / 100 : 1;
  const signSize = Math.min((latin ? 120 : 64) * u, (0.5 * c.w) / Math.max(0.01, signW));

  // ---- smoke round the legs: two layers of soft noise drifting opposite ways
  const fogOn = fog ? interpolate(frame, [0, 6], [0.55, 1], clamp) : 0;
  const fogMask = `radial-gradient(ellipse ${0.36 * c.w}px ${0.22 * c.h}px at ${hx}px ${fy - 0.1 * c.h}px, #000 30%, rgba(0,0,0,0.6) 62%, rgba(0,0,0,0) 100%), linear-gradient(180deg, rgba(0,0,0,0) ${fy - 0.06 * c.h}px, rgba(0,0,0,0.55) ${fy + 0.04 * c.h}px, rgba(0,0,0,0.35) ${c.y + c.h}px)`;

  const cues: Cue[] = [
    { at: 0, file: "boom", v: 0.4 },
    { at: 1, file: "spark", v: 0.2 },
    { at: 3, file: "swish-2", v: 0.18 },
    { at: 4, file: "wind", v: 0.22 },
    { at: 10, file: "shimmer", v: 0.22 },
  ];

  const smear = bloom > 0.01;
  return (
    <FitContext.Provider value={fit}>
      <AbsoluteFill style={{ background: transparent ? undefined : "#000" }}>
        <GradeFilter id="pcGrade" lift={0.56} keep={0.15} ramp={PINK_RAMP} />
        <svg width={0} height={0} style={{ position: "absolute" }}>
          <filter id="pcSmear" x="0" y="-10%" width="100%" height="120%" colorInterpolationFilters="sRGB">
            <feGaussianBlur in="SourceGraphic" stdDeviation={`${(4 * u * bloom).toFixed(2)} ${(70 * u * bloom).toFixed(2)}`} result="v" />
            <feComposite in="SourceGraphic" in2="v" operator="arithmetic" k1={0} k2={1 - 0.65 * bloom} k3={0.95 * bloom} k4={0} />
          </filter>
          <filter id="pcFogA" x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency={`${(0.0042 / u).toFixed(5)} ${(0.0105 / u).toFixed(5)}`} numOctaves={3} seed={4} />
            <feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 0.95  0 0 0 0 0.95  1.9 0 0 0 -0.62" />
          </filter>
          <filter id="pcFogB" x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency={`${(0.006 / u).toFixed(5)} ${(0.014 / u).toFixed(5)}`} numOctaves={3} seed={11} />
            <feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 0.93  0 0 0 0 0.94  1.8 0 0 0 -0.6" />
          </filter>
        </svg>
        <AbsoluteFill style={{ filter: smear ? `url(#pcSmear) brightness(${(1 + 1.3 * bloom).toFixed(3)})` : undefined }}>
          {clip && (
            <>
              {sc < 1 && <Clip src={clip} start={start} zoom={1.3} origin={`50% ${oy * 100}%`} filter={`${grade} blur(${40 * u}px)`} />}
              <Clip src={clip} start={start} zoom={sc} origin={origin} muted={!clipAudio} filter={grade} style={sc < 1 ? { WebkitMaskImage: feather, maskImage: feather, WebkitMaskComposite: "source-in", maskComposite: "intersect" } : undefined} />
              <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 50%, rgba(40,4,8,0.45) 100%)" }} />
            </>
          )}
          {/* the bright backlight where the light V meets, behind the person (the reference is high-key here) */}
          <AbsoluteFill style={{ background: `radial-gradient(ellipse ${0.42 * c.w}px ${0.26 * c.h}px at ${c.x + c.w * 0.5}px ${c.y + c.h * 0.47}px, rgba(255,232,236,0.62), rgba(255,200,210,0.25) 55%, rgba(255,190,200,0) 100%)`, mixBlendMode: "screen" }} />
          {beams && <VBeams W={W} H={H} vx={c.x + c.w * 0.5} vy={c.y + c.h * 0.535} u={u} id="pcv" endY={cut ? undefined : headTop - 30 * u} />}
          {/* the big word, behind the person */}
          {title && (
            <div
              style={{
                position: "absolute",
                left: 0,
                width: W,
                top: titleTop,
                textAlign: "center",
                fontFamily: latin ? DIDONE : L.display,
                fontWeight: 600,
                fontSize: titleSize,
                lineHeight: 1,
                color: "rgba(255,242,246,0.82)",
                textShadow: `0 0 ${18 * u}px rgba(255,200,215,0.35)`,
                transform: `scaleX(${sx})`,
                whiteSpace: "nowrap",
                direction: L.dir,
              }}
            >
              {title}
            </div>
          )}
          {cut && <Clip src={cut} start={start} zoom={sc} origin={origin} alpha filter={grade} />}
          {/* smoke */}
          {fogOn > 0 && (
            <AbsoluteFill style={{ WebkitMaskImage: fogMask, maskImage: fogMask, opacity: fogOn }}>
              <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
                <rect x={-0.3 * W} y={fy - 0.38 * c.h} width={1.6 * W} height={0.62 * c.h} filter="url(#pcFogA)" transform={`translate(${(frame * 2.4 * u).toFixed(2)} 0)`} opacity={0.95} />
                <rect x={-0.3 * W} y={fy - 0.32 * c.h} width={1.6 * W} height={0.56 * c.h} filter="url(#pcFogB)" transform={`translate(${(-frame * 1.7 * u).toFixed(2)} ${(-frame * 0.5 * u).toFixed(2)})`} opacity={0.8} />
              </svg>
            </AbsoluteFill>
          )}
          {/* the extra cards */}
          {cards && (
            <>
              <div style={{ position: "absolute", left: c.x + c.w * 0.98 - cw * 0.62 + slideR * 0.35 * c.w, top: c.y + c.h * 0.84 - ch * 0.62, transform: `rotate(${-15 + 6 * slideR}deg)`, transformOrigin: "50% 50%" }}>{cardFace(cw * 1.25, "pcR", 0)}</div>
              <div style={{ position: "absolute", left: c.x - cw * 0.5 - slideL * 0.2 * c.w, top: c.y + c.h * 0.59 - ch * 0.32, transform: `rotate(${8 - 6 * slideL}deg)`, transformOrigin: "50% 50%", opacity: 0.92 }}>{cardFace(cw * 0.65, "pcL", 0)}</div>
            </>
          )}
          {/* the main card, hanging over the head with a slow 3D sway */}
          <div style={{ position: "absolute", left: ccx - cw / 2, top: cBottom - ch + bob - (1 - land) * 40 * u, width: cw, height: ch, perspective: 1400 * u }}>
            <div style={{ transform: `rotateY(${swayY.toFixed(3)}deg) rotateX(${swayX.toFixed(3)}deg) scale(${(1.08 - 0.08 * land).toFixed(4)})`, transformOrigin: "50% 50%" }}>{cardFace(cw, "pcM", crackle)}</div>
          </div>
          {gl > 0 && (
            <svg width={W} height={H} style={{ position: "absolute", inset: 0, mixBlendMode: "screen" }}>
              <defs>
                <radialGradient id="pcGl">
                  <stop offset="0" stopColor="#ffffff" stopOpacity={1} />
                  <stop offset="1" stopColor="#ffd6dc" stopOpacity={0} />
                </radialGradient>
              </defs>
              <g transform={`translate(${ccx - cw * 0.36} ${cBottom - ch * 0.14 + bob}) rotate(${frame * 3})`} opacity={gl}>
                <circle r={34 * u * gl} fill="url(#pcGl)" />
                <ellipse rx={95 * u * gl} ry={2.6 * u} fill="#ffffff" />
                <ellipse rx={2.6 * u} ry={70 * u * gl} fill="#ffffff" />
              </g>
            </svg>
          )}
          {signature && (
            <div style={{ position: "absolute", left: 0, width: W, top: c.y + c.h * 0.945, transform: "translateY(-50%)", textAlign: "center", fontFamily: signFam, fontWeight: 400, fontSize: signSize, lineHeight: 1.3, color: "#ffffff", textShadow: `0 0 ${10 * u}px rgba(255,190,200,0.6)`, whiteSpace: "nowrap", direction: L.dir }}>
              {signature}
            </div>
          )}
        </AbsoluteFill>
        {whiteOn > 0 && <AbsoluteFill style={{ background: "#ffffff", opacity: whiteOn }} />}
        <SfxCues cues={cues} sfx={sfx} sfxVolume={sfxVolume} boost={2.6} />
      </AbsoluteFill>
    </FitContext.Provider>
  );
};

export const PlayerCard = withFonts(PlayerCardInner, ["sans", "display"]);
