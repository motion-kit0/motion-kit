import React from "react";
import { AbsoluteFill, Easing, Img, OffthreadVideo, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { getInfo as poppins } from "@remotion/google-fonts/Poppins";
import { getInfo as nunito } from "@remotion/google-fonts/Nunito";
import { Cue, SfxCues } from "../sfx";
import { langOf, withFonts } from "../lang";
import { Clip, Fit, FitContext, Typed, clamp, familyOf, graphemes, isVideo, srcOf, textWidth, useColumn, useExtraFonts } from "../components/Stage";
import { GradeFilter, Ramp } from "../components/Energy";

// Name pill that turns into a glass invite card, over a talking head: with a white flash a white rounded photo of
// the speaker pops up on the chest, slides to the left end of a dark red pill that opens beside it (first name
// in white, the rest typing in red), and a second later the pill swells into a frosted red glass card: an app
// icon with a small orange label, a title typing in (each letter lands red-hot and cools to white), a row with
// a gem icon, two lines and an orange label, and a dark and a red button; warm light drifts through the glass,
// and at the end a finger dot taps the red button. Positions, sizes, colours and timings were measured on the
// reference reel; the icons, words and layout details are our own.

export type InviteCardProps = {
  name: string; // on the pill: the first word in white, the rest in the accent colour ("Rafiq Ahmed")
  photo?: string; // the picture on the pill (square); left out = a still of the person from the clip
  title?: string; // big line on the card ("Free trial week")
  tag?: string; // small orange label under the icon ("INVITE")
  logo?: string; // picture for the app icon at the top of the card (square); left out = a red sparkle
  item?: string; // the row's first line ("Welcome gift")
  itemSub?: string; // the row's second line ("7 days free at IronFit")
  itemTag?: string; // small orange label at the row's end ("Pro")
  icon?: string; // picture in the row's square; left out = a red gem
  yes?: string; // the red button ("Join now")
  no?: string; // the dark button ("Later")
  card?: boolean; // turn the pill into the card (default true); false = only the name pill
  cardAt?: number; // seconds before the pill turns into the card (default 1.35)
  tap?: boolean; // a finger dot taps the red button near the end (default true)
  y?: number; // height of the pill and the card's middle (0-1 of the frame, default 0.642)
  src?: string; // the speaker's clip (public/ or https); a built-in demo clip when left out
  start?: number; // seconds to skip into the clip
  cutout?: string; // the same clip with only the person kept (tools/cutout.py): warm lights behind the person, photo on white
  head?: [number, number, number]; // the head: centre x, centre y (0-1 of the frame) and half its width (0-1 of the width)
  accent?: string; // red of the name, the pill and the button
  grade?: boolean; // dark red low-key look on the clip (default true)
  bokeh?: boolean; // soft warm lights behind the person (needs cutout, default true)
  flash?: boolean; // white flash on the first frame (default true)
  seconds?: number; // default 4 (2.5 with card: false)
  fit?: Fit; // in a 16:9 or 1:1 frame: "column" keeps a phone (9:16) clip upright in the middle with blurred sides
  clipAudio?: boolean;
  transparent?: boolean; // no clip drawn (used over the user's video by EditPlan)
  sfx?: boolean;
  sfxVolume?: number;
};

export const inviteCardSeconds = (p: Partial<InviteCardProps>) => p.seconds ?? (p.card === false ? 2.5 : 4);
const POPPINS = familyOf(poppins);
const NUNITO = familyOf(nunito);
const DEMO = { src: "demo/talk.mp4", cutout: "demo/talk.cutout.webm", head: [0.51, 0.35, 0.12] as [number, number, number] };

// dark red low-key look, measured on the reference: shadows crushed to black, skin about (95, 44, 34), highlights warm pink
// (the clip's brightness 0, 0.1, ... 1 → colour)
const EMBER: Ramp = {
  r: [0, 0.045, 0.3, 0.5, 0.66, 0.78, 0.87, 0.93, 0.97, 0.99, 1],
  g: [0, 0.008, 0.12, 0.23, 0.34, 0.46, 0.58, 0.7, 0.8, 0.89, 0.96],
  b: [0, 0.006, 0.09, 0.17, 0.26, 0.36, 0.47, 0.59, 0.7, 0.81, 0.9],
};

// sizes in units of a 1080 x 1920 frame (the reference's 360 x 640 pixels times 3)
const PH = 138; // pill height
const PR = 36; // pill corner
const AV = 111; // photo size inside the pill
const PIN = 18; // photo's inset from the pill's left end
const GAP = 48; // photo to name
const PADR = 75; // name to the pill's right end
const CW = 675; // card
const CH = 585;
const CR = 42;

// one key value per frame list, eased between
const kf = (f: number, at: number[], v: number[]) => interpolate(f, at, v, clamp);

const Sparkle: React.FC<{ s: number }> = ({ s }) => (
  <svg width={s} height={s} viewBox="0 0 100 100" style={{ display: "block" }}>
    <defs>
      <linearGradient id="icSpark" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#ffffff" />
        <stop offset="0.45" stopColor="#ffb3ad" />
        <stop offset="1" stopColor="#e0151d" />
      </linearGradient>
    </defs>
    <path d="M50 4 C54 34 66 46 96 50 C66 54 54 66 50 96 C46 66 34 54 4 50 C34 46 46 34 50 4 Z" fill="url(#icSpark)" />
    <path d="M78 12 C79 20 82 23 90 24 C82 25 79 28 78 36 C77 28 74 25 66 24 C74 23 77 20 78 12 Z" fill="#ffd9d4" opacity={0.9} />
  </svg>
);

const Gem: React.FC<{ s: number }> = ({ s }) => (
  <svg width={s} height={s} viewBox="0 0 100 100" style={{ display: "block" }}>
    <defs>
      <linearGradient id="icGemA" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#ff8a80" />
        <stop offset="1" stopColor="#b3000c" />
      </linearGradient>
      <linearGradient id="icGemB" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#ff2a2a" />
        <stop offset="1" stopColor="#6e0008" />
      </linearGradient>
    </defs>
    <polygon points="22,34 36,18 64,18 78,34 50,84" fill="url(#icGemB)" />
    <polygon points="22,34 36,18 50,34" fill="#ff6a60" />
    <polygon points="36,18 64,18 50,34" fill="#ffb0a8" />
    <polygon points="64,18 78,34 50,34" fill="#ff4a42" />
    <polygon points="22,34 50,34 50,84" fill="url(#icGemA)" />
    <polygon points="50,34 78,34 50,84" fill="#9c0010" />
    <polyline points="22,34 78,34" stroke="rgba(255,220,210,0.7)" strokeWidth={1.6} fill="none" />
  </svg>
);

const InviteCardInner: React.FC<InviteCardProps> = ({
  name,
  photo,
  title = "",
  tag = "",
  logo,
  item = "",
  itemSub = "",
  itemTag = "",
  icon,
  yes = "Join now",
  no = "Later",
  card = true,
  cardAt = 1.35,
  tap = true,
  y = 0.642,
  src,
  start,
  cutout,
  head,
  accent = "#d8141c",
  grade = true,
  bokeh = true,
  flash = true,
  fit = "cover",
  clipAudio = false,
  transparent = false,
  sfx = true,
  sfxVolume = 0.6,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames: N } = useVideoConfig();
  const c = useColumn();
  const { u } = c;
  const ready = useExtraFonts(
    [
      { m: poppins, weights: ["700"] },
      { m: nunito, weights: ["600", "700", "800"] },
    ],
    "InviteCard",
  );
  if (!ready) return null;

  const clip = src ?? (transparent ? undefined : DEMO.src);
  const cut = cutout ?? (src || transparent ? undefined : DEMO.cutout); // over someone's video, never the demo person
  const hd = head ?? (src ? [0.5, 0.3, 0.11] : DEMO.head);
  const L = langOf(name, title, tag, item, itemSub, itemTag, yes, no);
  const latin = L.script === "latin";
  const f = frame;
  const A = card ? Math.round(cardAt * fps) : 1e9; // the pill starts turning into the card
  const OUT = N - 6; // exit
  const X0 = c.x + c.w * 0.5;
  const Y0 = c.y + c.h * y;

  // ---- the name ----
  const words = name.trim().split(/\s+/);
  const first = words[0] ?? "";
  const rest = words.slice(1).join(" ");
  const nameFam = latin ? POPPINS : L.sans;
  const show = (t: string) => (latin ? t.toUpperCase() : t);
  const nameMax = c.w * 0.62;
  const nameW100 = textWidth(show(name.trim()), `700 100px ${nameFam}`);
  const nameFs = Math.min((latin ? 43 : 46) * u, (nameMax * 100) / Math.max(1, nameW100));
  const nameW = (nameW100 * nameFs) / 100;
  const pillW = (PIN + AV + GAP + PADR) * u + nameW;

  // ---- photo: pops up big on the chest, shrinks a little and drifts left, then slides to the pill's left end ----
  const pop = kf(f, [0, 2, 4], [0.62, 1.06, 1]);
  const drift = interpolate(f, [1.5, 9.5], [0, 1], { ...clamp, easing: Easing.out(Easing.quad) });
  const bigS = (201 - 27 * drift) * u * pop;
  const bigX = c.x + c.w * (0.497 - 0.04 * drift);
  const bigY = Y0 + c.h * (0.0088 - 0.0068 * drift);
  // the pill opens from behind the photo: its two ends move from the photo's edges to their places (measured frame by frame)
  const hold = kf(f, [17, A - 2], [1, 1.02]); // the pill grows a hair while it waits
  const big0 = 174 * u; // the photo's size when the pill starts opening
  const bx0 = c.x + c.w * 0.457;
  const sL = kf(f, [9.5, 10.5, 12, 13.5, 15, 16.5], [0, -0.18, 0.705, 0.916, 0.958, 1]);
  const sR = kf(f, [9.5, 10.5, 12, 13.5, 15, 16.5], [0, 0.665, 0.74, 0.961, 0.985, 1]);
  const eL = bx0 - big0 / 2 + (X0 - pillW / 2 - (bx0 - big0 / 2)) * sL;
  const eR = bx0 + big0 / 2 + (X0 + pillW / 2 - (bx0 + big0 / 2)) * sR;
  const pw = eR - eL;
  const pcx = (eL + eR) / 2;
  const open = Math.max(0, Math.min(1, (pw - big0) / Math.max(1, pillW - big0)));
  const slotX = X0 - (pillW * hold) / 2 + (PIN + AV / 2) * u; // the photo's place at the pill's left end
  const mv = kf(f, [9.5, 10.5, 12.5, 13.5, 15.5, 16.5, 18], [0, 0.529, 0.712, 0.875, 0.923, 0.962, 1]);
  const sz = kf(f, [9.5, 10.5, 12.5, 13.5, 15.5], [0, 0.667, 0.81, 0.952, 1]);
  const avS = f < 9.5 ? bigS : bigS + (AV * u - bigS) * sz;
  const avX = f < 9.5 ? bigX : bigX + (slotX - bigX) * mv;
  const avY = f < 9.5 ? bigY : bigY + (Y0 - bigY) * sz;

  // ---- the box: the pill, then the card ----
  // width and height each on their own measured curve
  const mw = card ? kf(f, [A - 1.5, A, A + 1.5, A + 3, A + 4.5, A + 6, A + 9, A + 12], [0, 0.31, 0.4, 0.81, 0.857, 0.93, 0.976, 1]) : 0;
  const mh = card ? kf(f, [A - 1.5, A, A + 1.5, A + 3, A + 4.5, A + 6, A + 9, A + 12, A + 15], [0, 0.154, 0.242, 0.819, 0.866, 0.919, 0.96, 0.987, 1]) : 0;
  const m = Math.max(mw, mh);
  const w0 = pw * hold;
  const h0 = PH * u * hold;
  const bw = w0 + (CW * u - w0) * mw;
  const bh = h0 + (CH * u - h0) * mh;
  const br = (PR + (CR - PR) * mh) * u;
  const boxOn = f >= 9.5;
  const pillLook = card ? kf(f, [A - 1.5, A, A + 1.5, A + 2.2], [1, 0.5, 0.25, 0]) : 1; // pill fill and its content fade as the card arrives
  const glass = card ? kf(f, [A - 1, A + 2], [0, 1]) : 0;
  const exitP = interpolate(f, [OUT, N - 1], [0, 1], { ...clamp, easing: Easing.in(Easing.cubic) });
  const exitO = 1 - exitP;
  const exitS = 1 - 0.1 * exitP;

  // ---- the photo inside a white rounded square ----
  const initials = graphemes(name.trim()).filter((g) => g.trim()).slice(0, 1).join("") + (words[1] ? graphemes(words[1])[0] : "");
  const photoFill = (size: number) => {
    if (photo) return <Img src={srcOf(photo)} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />;
    const s0 = cut ?? clip;
    if (!s0) {
      return (
        <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: nameFam, fontWeight: 700, fontSize: size * 0.42, color: accent }}>
          {show(initials)}
        </div>
      );
    }
    // frame the head and a little of the shoulders: the head's width fills half the square. It shows the same frame as the clip (a frozen
    // still would ask the decoder for a second frame of the same file, which can fail in parallel renders).
    const z = (size * 0.5) / (2 * hd[2] * c.w);
    const tx = size / 2 - z * hd[0] * c.w;
    const ty = size * 0.47 - z * hd[1] * c.h;
    const ms = srcOf(s0);
    return (
      <div style={{ position: "absolute", left: 0, top: 0, width: c.w, height: c.h, transformOrigin: "0 0", transform: `translate(${tx}px, ${ty}px) scale(${z})` }}>
        {isVideo(ms) ? (
          <OffthreadVideo src={ms} muted transparent={Boolean(cut)} trimBefore={start ? Math.round(start * fps) : undefined} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        ) : (
          <Img src={ms} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        )}
      </div>
    );
  };
  const avatar = (size: number) => (
    <div
      style={{
        position: "relative",
        width: size,
        height: size,
        borderRadius: size * 0.2,
        overflow: "hidden",
        background: "linear-gradient(180deg, #ffffff 0%, #f4eeee 100%)",
        boxShadow: `0 ${3 * u}px ${12 * u}px rgba(0,0,0,0.35)`,
      }}
    >
      {photoFill(size)}
    </div>
  );

  // ---- clip, grade and warm lights ----
  const zoom = interpolate(f, [0, N], [1, 1.04]);
  const look = grade ? "url(#icGrade)" : undefined;
  const plateLook = grade && cut ? "url(#icGrade) brightness(0.5)" : look; // the room behind the person darker than the person
  const hx = c.x + c.w * hd[0];
  const hy = c.y + c.h * hd[1] + hd[2] * c.w * 0.4;
  const lights = [
    { x: 0.12, y: 0.3, r: 70, c: "255,150,60", p: 0.2 },
    { x: 0.88, y: 0.24, r: 90, c: "255,110,40", p: 1.4 },
    { x: 0.8, y: 0.46, r: 54, c: "255,170,80", p: 2.3 },
    { x: 0.2, y: 0.52, r: 60, c: "255,120,50", p: 3.1 },
    { x: 0.95, y: 0.6, r: 46, c: "255,90,40", p: 4.0 },
    { x: 0.05, y: 0.12, r: 44, c: "255,140,70", p: 5.2 },
  ];

  // ---- card layout (card units) ----
  const cardFam = latin ? NUNITO : L.sans;
  const titleW100 = textWidth(title || " ", `800 100px ${cardFam}`);
  const titleFs = Math.min((latin ? 49 : 50) * u, ((CW - 110) * u * 100) / Math.max(1, titleW100));
  const titleT0 = A + 11;
  const titlePer = Math.max(0.6, Math.min(1.3, 26 / Math.max(1, graphemes(title).length)));
  const titleEnd = titleT0 + graphemes(title).length * titlePer + 4;
  const hot = kf(f, [titleEnd, titleEnd + 8], [1, 0]); // the red-hot layer cools off once every letter is in
  const tagPop = kf(f, [A + 10.5, A + 12.5, A + 15], [0, 1.1, 1]);
  const content = kf(f, [A + 2, A + 4.5], [0, 1]);
  const contentBlur = kf(f, [A + 2, A + 6], [10, 0]) * u;
  const blobs = card ? kf(f, [A + 1, A + 3, A + 12, A + 18, A + 21], [0, 0.9, 0.6, 0.2, 0]) : 0;
  const bt = Math.max(0, f - A);

  // ---- tap ----
  const yesC = { x: X0 - (CW / 2) * u + (360 + 279 / 2) * u, y: Y0 - (CH / 2) * u + (489 + 28.5) * u };
  const T = A + 44; // the dot comes in
  const P = A + 57; // press
  const tapOn = card && tap && f >= T && f < P + 10;
  const tm = interpolate(f, [T, P - 1], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const dot0 = { x: X0 - (CW * 0.2) * u, y: Y0 + (CH / 2 + 80) * u };
  const dotX = dot0.x + (yesC.x - dot0.x) * tm;
  const dotY = dot0.y + (yesC.y - dot0.y) * tm + Math.sin(tm * Math.PI) * -40 * u;
  const dotO = kf(f, [T, T + 3, P + 3, P + 9], [0, 1, 1, 0]);
  const press = card && tap ? kf(f, [P - 1, P + 1, P + 4, P + 7], [1, 0.93, 1.04, 1]) : 1;
  const ripple = card && tap ? interpolate(f, [P, P + 12], [0, 1], clamp) : 0;
  const yesFlash = card && tap ? kf(f, [P, P + 2, P + 10], [0, 1, 0]) : 0;

  const cues: Cue[] = [{ at: 1, file: "bubble", v: 0.3 }];
  cues.push({ at: 9, file: "slide", v: 0.26 });
  const restN = graphemes(rest).length;
  for (let k = 0; k < restN; k += 2) cues.push({ at: 11 + k * 1.5, file: `key-${((k / 2) % 4) + 1}`, v: 0.1 });
  if (card) {
    cues.push({ at: A - 2, file: "swish-soft", v: 0.2 }, { at: A + 1, file: "card", v: 0.3 });
    if (tag) cues.push({ at: A + 10, file: "pop-3", v: 0.14 });
    const tn = graphemes(title).length;
    for (let k = 0; k < tn; k += 3) cues.push({ at: titleT0 + k * titlePer, file: `key-${((k / 3) % 4) + 1}`, v: 0.08 });
    if (tap && P < N) cues.push({ at: P - 1, file: "press", v: 0.26 }, { at: P + 1, file: "sparkle", v: 0.14 });
  }
  cues.push({ at: OUT, file: "swish-soft", v: 0.1 });

  // text pieces
  const nameRow = (
    <div style={{ fontFamily: nameFam, fontWeight: 700, fontSize: nameFs, lineHeight: 1, whiteSpace: "nowrap", direction: L.dir, letterSpacing: latin ? "0.01em" : 0 }}>
      <span style={{ color: "#fff4f2" }}>{show(first)}</span>
      {rest && (
        <>
          {" "}
          <span style={{ color: accent, textShadow: `0 0 ${8 * u}px rgba(255,30,40,0.45)` }}>
            <Typed text={show(rest)} at={11} per={1.5} />
          </span>
        </>
      )}
    </div>
  );
  const label = (text: string, fs: number, h: number, padX: number) => (
    <div
      style={{
        height: h * u,
        padding: `0 ${padX * u}px`,
        display: "inline-flex",
        alignItems: "center",
        borderRadius: 7 * u,
        border: `${2.5 * u}px solid #ff7a3a`,
        background: "rgba(120,30,0,0.35)",
        boxShadow: `0 0 ${10 * u}px rgba(255,110,40,0.55), inset 0 0 ${6 * u}px rgba(255,120,50,0.35)`,
        color: "#ff9a5c",
        fontFamily: cardFam,
        fontWeight: 800,
        fontSize: fs * u,
        letterSpacing: latin ? "0.06em" : 0,
        lineHeight: 1,
        whiteSpace: "nowrap",
        textShadow: `0 0 ${5 * u}px rgba(255,120,40,0.8)`,
      }}
    >
      {latin ? text.toUpperCase() : text}
    </div>
  );
  const button = (text: string, x: number, w: number, red: boolean) => (
    <div
      style={{
        position: "absolute",
        left: x * u,
        top: 489 * u,
        width: w * u,
        height: 57 * u,
        borderRadius: 28.5 * u,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: cardFam,
        fontWeight: 700,
        fontSize: 26 * u,
        whiteSpace: "nowrap",
        transform: red ? `scale(${press})` : undefined,
        background: red
          ? `linear-gradient(180deg, #ff3b3b 0%, ${accent} 45%, #a8000a 100%)`
          : "linear-gradient(180deg, rgba(24,2,0,0.74) 0%, rgba(14,0,0,0.84) 100%)",
        border: red ? `${2.5 * u}px solid rgba(255,140,130,${0.65 + 0.35 * yesFlash})` : `${2 * u}px solid rgba(255,255,255,0.04)`,
        boxShadow: red ? `0 0 ${(16 + 26 * yesFlash) * u}px rgba(255,30,30,${0.45 + 0.4 * yesFlash}), inset 0 ${2 * u}px 0 rgba(255,200,190,0.45)` : undefined,
        color: red ? "#fff1ee" : "rgba(255,235,232,0.55)",
        filter: red && yesFlash > 0 ? `brightness(${1 + 0.35 * yesFlash})` : undefined,
      }}
    >
      {text}
    </div>
  );

  return (
    <FitContext.Provider value={fit}>
      <AbsoluteFill>
        {grade && <GradeFilter id="icGrade" lift={1} keep={0.05} ramp={EMBER} />}
        {clip && (
          <>
            <Clip src={clip} start={start} zoom={zoom} origin="50% 45%" muted={!clipAudio} filter={plateLook} />
            {cut && bokeh && (
              <AbsoluteFill style={{ mixBlendMode: "screen" }}>
                {lights.map((l, k) => {
                  const tw = 0.75 + 0.25 * Math.sin(f / 13 + l.p);
                  const r = l.r * u * (1 + 0.05 * Math.sin(f / 17 + l.p));
                  return (
                    <div
                      key={k}
                      style={{
                        position: "absolute",
                        left: c.x + c.w * l.x - r,
                        top: c.y + c.h * l.y - r,
                        width: r * 2,
                        height: r * 2,
                        borderRadius: "50%",
                        opacity: 0.75 * tw,
                        background: `radial-gradient(circle, rgba(${l.c},0.95) 0%, rgba(${l.c},0.5) 38%, rgba(${l.c},0) 70%)`,
                        filter: `blur(${6 * u}px)`,
                      }}
                    />
                  );
                })}
              </AbsoluteFill>
            )}
            {cut && <Clip src={cut} start={start} alpha zoom={zoom} origin="50% 45%" filter={look} />}
            {grade && (
              <>
                {/* low-key light: the face keeps its light, everything further from it falls off */}
                <div
                  style={{
                    position: "absolute",
                    left: c.x,
                    top: c.y,
                    width: c.w,
                    height: c.h,
                    mixBlendMode: "multiply",
                    background: `radial-gradient(ellipse ${hd[2] * c.w * 5}px ${hd[2] * c.w * 7}px at ${hx - c.x}px ${hy - c.y}px, #ffffff 0%, #ffffff 26%, #8c8c8c 66%, #505050 100%)`,
                  }}
                />
                <AbsoluteFill style={{ background: "radial-gradient(ellipse 75% 62% at 50% 40%, rgba(0,0,0,0) 40%, rgba(6,0,0,0.5) 100%)" }} />
                <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(0,0,0,0) 62%, rgba(4,0,0,0.55) 100%)" }} />
              </>
            )}
          </>
        )}

        {/* the photo on its own, before the pill opens */}
        {!boxOn && (
          <div style={{ position: "absolute", left: avX - avS / 2, top: avY - avS / 2 }}>{avatar(avS)}</div>
        )}

        {/* the box: the pill, then the card */}
        {boxOn && (
          <div
            style={{
              position: "absolute",
              left: (m > 0 ? X0 : pcx) - bw / 2,
              top: Y0 - bh / 2,
              width: bw,
              height: bh,
              borderRadius: br,
              transform: `scale(${exitS})`,
            }}
          >
            {/* frosted red glass */}
            {glass > 0 && (
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  borderRadius: br,
                  opacity: glass * exitO,
                  backdropFilter: `blur(${18 * u}px) saturate(1.3)`,
                  background:
                    "linear-gradient(180deg, rgba(150,45,20,0.26) 0%, rgba(110,10,8,0.44) 26%, rgba(72,0,0,0.62) 58%, rgba(26,0,0,0.86) 100%)",
                  border: `${2.5 * u}px solid rgba(196,100,94,0.55)`,
                  boxShadow: `0 0 ${34 * u}px rgba(255,30,30,0.16), inset 0 ${2 * u}px 0 rgba(255,170,140,0.22)`,
                  overflow: "hidden",
                }}
              >
                {/* warm light drifting through the glass as it opens, a soft glow left at the top */}
                <div style={{ position: "absolute", inset: 0, mixBlendMode: "screen", opacity: blobs }}>
                  {[
                    { x0: 0.3, y0: 0.78, x1: 0.56, y1: 0.6, s: 0.5, c: "255,205,40" },
                    { x0: 0.78, y0: 0.82, x1: 0.48, y1: 0.9, s: 0.42, c: "255,150,30" },
                    { x0: 0.62, y0: 0.32, x1: 0.44, y1: 0.44, s: 0.36, c: "255,180,60" },
                  ].map((b, k) => {
                    const q = Math.min(1, bt / 22);
                    const s = b.s * CW * u;
                    return (
                      <div
                        key={k}
                        style={{
                          position: "absolute",
                          left: (b.x0 + (b.x1 - b.x0) * q) * bw - s / 2,
                          top: (b.y0 + (b.y1 - b.y0) * q) * bh - s / 2,
                          width: s,
                          height: s,
                          borderRadius: "50%",
                          background: `radial-gradient(circle, rgba(${b.c},0.95) 0%, rgba(${b.c},0.45) 40%, rgba(${b.c},0) 70%)`,
                          filter: `blur(${10 * u}px)`,
                        }}
                      />
                    );
                  })}
                </div>
                <div
                  style={{
                    position: "absolute",
                    left: 0,
                    top: 0,
                    right: 0,
                    height: bh * 0.4,
                    background: "radial-gradient(ellipse 45% 60% at 50% 0%, rgba(255,130,60,0.38) 0%, rgba(255,90,40,0) 100%)",
                  }}
                />
                <div
                  style={{
                    position: "absolute",
                    left: "22%",
                    right: "22%",
                    top: 0,
                    height: 3 * u,
                    background: "linear-gradient(90deg, rgba(255,140,60,0) 0%, rgba(255,170,90,0.95) 50%, rgba(255,140,60,0) 100%)",
                    boxShadow: `0 0 ${10 * u}px rgba(255,140,60,0.8)`,
                  }}
                />
              </div>
            )}
            {/* dark red pill fill */}
            {pillLook > 0 && (
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  borderRadius: br,
                  opacity: pillLook * exitO,
                  background: "linear-gradient(180deg, rgba(112,2,5,0.96) 0%, rgba(64,0,2,0.96) 32%, rgba(40,0,2,0.96) 70%, rgba(48,1,0,0.96) 100%)",
                  border: `${3 * u}px solid rgba(176,62,72,0.8)`,
                  boxShadow: `0 0 ${14 * u}px rgba(255,20,30,0.32)`,
                }}
              />
            )}
            {/* the name, revealed as the pill opens */}
            {pillLook > 0 && (
              <div style={{ position: "absolute", inset: 0, borderRadius: br, overflow: "hidden", opacity: pillLook * exitO }}>
                <div
                  style={{
                    position: "absolute",
                    left: X0 - pillW / 2 + (PIN + AV + GAP) * u - ((m > 0 ? X0 : pcx) - bw / 2),
                    top: bh / 2,
                    transform: `translateY(-50%) translateX(${-(1 - open) * 40 * u}px)`,
                    filter: open < 0.98 ? `blur(${(1 - open) * 8 * u}px)` : undefined,
                  }}
                >
                  {nameRow}
                </div>
              </div>
            )}
            {/* card content, laid out at full size and squeezed into the box while it grows */}
            {card && content > 0 && (
              <div
                style={{
                  position: "absolute",
                  left: 0,
                  top: 0,
                  width: CW * u,
                  height: CH * u,
                  transformOrigin: "0 0",
                  transform: `scale(${bw / (CW * u)}, ${bh / (CH * u)})`,
                  opacity: content * exitO,
                  filter: contentBlur > 0.2 ? `blur(${contentBlur}px)` : undefined,
                }}
              >
                {/* handle and close mark */}
                <div style={{ position: "absolute", left: (CW / 2 - 30) * u, top: 37 * u, width: 60 * u, height: 6 * u, borderRadius: 3 * u, background: accent, boxShadow: `0 0 ${8 * u}px rgba(255,40,40,0.8)` }} />
                <div style={{ position: "absolute", left: (CW - 51) * u, top: 39 * u, width: 24 * u, height: 24 * u, opacity: 0.4 }}>
                  <div style={{ position: "absolute", left: 0, top: 10.75 * u, width: 24 * u, height: 2.5 * u, background: "#fff", transform: "rotate(45deg)" }} />
                  <div style={{ position: "absolute", left: 0, top: 10.75 * u, width: 24 * u, height: 2.5 * u, background: "#fff", transform: "rotate(-45deg)" }} />
                </div>
                {/* app icon */}
                <div
                  style={{
                    position: "absolute",
                    left: (CW / 2 - 53) * u,
                    top: 84 * u,
                    width: 106 * u,
                    height: 106 * u,
                    borderRadius: 24 * u,
                    overflow: "hidden",
                    background: "linear-gradient(160deg, #3a0306 0%, #160002 60%, #0c0001 100%)",
                    border: `${2.5 * u}px solid rgba(255,110,100,0.35)`,
                    boxShadow: `0 0 ${18 * u}px rgba(255,30,30,0.35), inset 0 ${2 * u}px 0 rgba(255,190,180,0.25)`,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {logo ? <Img src={srcOf(logo)} style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <Sparkle s={70 * u} />}
                </div>
                {tag && (
                  <div style={{ position: "absolute", left: 0, width: CW * u, top: 189 * u, display: "flex", justifyContent: "center", transform: `scale(${tagPop})`, transformOrigin: "50% 50%" }}>
                    {label(tag, 21, 30, 10)}
                  </div>
                )}
                {/* title: each letter lands red-hot and cools to white */}
                {title && (
                  <div
                    style={{
                      position: "absolute",
                      left: 0,
                      width: CW * u,
                      top: 262 * u,
                      transform: "translateY(-50%)",
                      textAlign: "center",
                      fontFamily: cardFam,
                      fontWeight: 800,
                      fontSize: titleFs,
                      lineHeight: 1.2,
                      whiteSpace: "nowrap",
                      direction: L.dir,
                    }}
                  >
                    <div style={{ position: "absolute", left: 0, right: 0, top: 0, opacity: hot, color: "#ff3a2c", textShadow: `0 0 ${10 * u}px rgba(255,40,20,0.95), 0 0 ${22 * u}px rgba(255,30,10,0.6)` }}>
                      <Typed text={title} at={titleT0} per={titlePer} />
                    </div>
                    <div style={{ position: "relative", color: "#fff7f2", textShadow: `0 0 ${10 * u}px rgba(255,60,40,0.35)` }}>
                      <Typed text={title} at={titleT0 + 4} per={titlePer} />
                    </div>
                  </div>
                )}
                {/* the row */}
                <div
                  style={{
                    position: "absolute",
                    left: 51 * u,
                    top: 330 * u,
                    width: 104 * u,
                    height: 104 * u,
                    borderRadius: 22 * u,
                    overflow: "hidden",
                    background: "linear-gradient(160deg, #2a0204 0%, #120001 100%)",
                    border: `${2.5 * u}px solid rgba(255,70,60,0.55)`,
                    boxShadow: `0 0 ${14 * u}px rgba(255,30,30,0.4)`,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {icon ? <Img src={srcOf(icon)} style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <Gem s={84 * u} />}
                </div>
                {(item || itemSub) && (
                  <div style={{ position: "absolute", left: 177 * u, top: 382 * u, transform: "translateY(-50%)", maxWidth: (itemTag ? 370 : 460) * u, direction: L.dir }}>
                    {item && (
                      <div style={{ fontFamily: cardFam, fontWeight: 700, fontSize: 34 * u, lineHeight: 1.2, color: "#fff4f2", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{item}</div>
                    )}
                    {itemSub && (
                      <div style={{ fontFamily: cardFam, fontWeight: 600, fontSize: 26 * u, lineHeight: 1.25, color: "rgba(236,190,188,0.82)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{itemSub}</div>
                    )}
                  </div>
                )}
                {itemTag && <div style={{ position: "absolute", right: 30 * u, top: 375 * u, transform: "translateY(-50%)" }}>{label(itemTag, 22, 44, 16)}</div>}
                {/* buttons */}
                {no && button(no, 54, 297, false)}
                {yes && button(yes, 357, 282, true)}
              </div>
            )}
          </div>
        )}

        {/* the photo riding in the pill (drawn above the box so it never gets clipped) */}
        {boxOn && pillLook > 0 && (
          <div
            style={{
              position: "absolute",
              left: avX - avS / 2,
              top: avY - avS / 2,
              opacity: pillLook * exitO,
              transform: `scale(${exitS})`,
            }}
          >
            {avatar(avS)}
          </div>
        )}

        {/* finger dot tapping the red button */}
        {tapOn && (
          <>
            <div
              style={{
                position: "absolute",
                left: dotX - 17 * u,
                top: dotY - 17 * u,
                width: 34 * u,
                height: 34 * u,
                borderRadius: "50%",
                opacity: dotO,
                background: "#ffffff",
                boxShadow: `0 0 ${10 * u}px rgba(255,255,255,0.8), 0 ${2 * u}px ${6 * u}px rgba(0,0,0,0.4)`,
                transform: `scale(${f >= P - 1 && f < P + 3 ? 0.8 : 1})`,
              }}
            />
            {ripple > 0 && ripple < 1 && (
              <div
                style={{
                  position: "absolute",
                  left: yesC.x - (20 + 70 * ripple) * u,
                  top: yesC.y - (20 + 70 * ripple) * u,
                  width: (40 + 140 * ripple) * u,
                  height: (40 + 140 * ripple) * u,
                  borderRadius: "50%",
                  border: `${3 * u}px solid rgba(255,255,255,${0.8 * (1 - ripple)})`,
                }}
              />
            )}
          </>
        )}

        {flash && <AbsoluteFill style={{ background: "#fff6f2", opacity: kf(f, [0, 1, 2.5], [0.88, 0.3, 0]), pointerEvents: "none" }} />}
        <SfxCues cues={cues} sfx={sfx} sfxVolume={sfxVolume} boost={5.7} />
      </AbsoluteFill>
    </FitContext.Provider>
  );
};

export const InviteCard = withFonts(InviteCardInner, ["sans", "display"]);
