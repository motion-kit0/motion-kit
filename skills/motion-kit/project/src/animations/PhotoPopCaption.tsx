import React from "react";
import { AbsoluteFill, Easing, Img, interpolate, useCurrentFrame } from "remotion";
import { getInfo as poppins } from "@remotion/google-fonts/Poppins";
import { getInfo as sixCaps } from "@remotion/google-fonts/SixCaps";
import { getInfo as kaushan } from "@remotion/google-fonts/KaushanScript";
import { Cue, SfxCues } from "../sfx";
import { langOf, withFonts } from "../lang";
import { Clip, Fit, FitContext, clamp, clipBox, familyOf, graphemes, hash, ramp, srcOf, textWidth, useColumn, useExtraFonts } from "../components/Stage";

// "You can't miss these insane GYMS in Dhaka" list-video hook: the lead drops in word by word while the whole
// line settles from big to its place, photo cards fly in
// from the corner and land in a stack with a warm flare and sparks, a huge tall word warms up from a red glow
// to white BEHIND the speaker's head, the place name writes itself across the chest and a thin arrow draws to it.
// The shot itself stays still (only a slow push), as in the reference.

export type PhotoPopCaptionProps = {
  lead: string; // small white line at the top ("You can't miss these insane")
  big: string; // huge tall word behind the head ("GYMS")
  small?: string; // little word after it ("in")
  script?: string; // handwritten place or name across the chest ("Dhaka")
  photos?: string[]; // up to 4 pictures for the cards (public/ or https)
  side?: "left" | "right"; // where the cards stack
  src?: string; // the clip (public/ or https); a built-in demo clip when left out
  start?: number;
  cutout?: string; // the same clip with only the person kept (tools/cutout.py): the big word goes behind the head
  scale?: number; // shrink the shot toward the bottom (0.8 = 80%) so the head sits under the big word; the top gets a blurred copy
  accent?: string; // warm colour of the flares and the big word's glow
  y?: number; // centre of the big word (0-1 of the frame, default 0.3)
  seconds?: number; // default 4.5
  fit?: Fit; // in a 16:9 or 1:1 frame: "column" keeps a phone (9:16) clip upright in the middle with blurred sides; "cover" (default) fills the frame
  clipAudio?: boolean;
  transparent?: boolean; // no clip drawn (used over the user's video by EditPlan)
  sfx?: boolean;
  sfxVolume?: number;
};

export const photoPopCaptionSeconds = (p: Partial<PhotoPopCaptionProps>) => p.seconds ?? 4.5;
const POPPINS = familyOf(poppins);
const SIXCAPS = familyOf(sixCaps);
const KAUSHAN = familyOf(kaushan);
const DEMO = { src: "demo/studio.mp4", cutout: "demo/studio.cutout.webm", scale: 0.8, photos: ["demo/gym-1.jpg", "demo/gym-2.jpg", "demo/gym-3.jpg", "demo/gym-4.jpg"] };

// where the four cards land: centre x, centre y, width (all 0-1 of the column), tilt; and the frame they land on
const WORD0 = 2; // the first word of the lead lands here (frames), the next ones every WSTEP
const WSTEP = 3.1;
const SLOTS = [
  { x: 0.215, y: 0.345, w: 0.1, r: -4, at: 7 },
  { x: 0.165, y: 0.415, w: 0.16, r: 3, at: 12 },
  { x: 0.205, y: 0.5, w: 0.22, r: -2, at: 17 },
  { x: 0.25, y: 0.615, w: 0.27, r: 2, at: 22 },
];

const mix = (a: number[], b: number[], t: number) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const WARM = [
  [255, 74, 20],
  [255, 138, 42],
  [255, 210, 122],
  [255, 241, 220],
  [255, 255, 255],
];

const PhotoPopCaptionInner: React.FC<PhotoPopCaptionProps> = ({
  lead,
  big,
  small = "in",
  script,
  photos,
  side = "left",
  src,
  start,
  cutout,
  scale,
  accent = "#ff8a2a",
  y = 0.3,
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
      { m: poppins, weights: ["500"] },
      { m: sixCaps, weights: ["400"] },
      { m: kaushan, weights: ["400"] },
    ],
    "PhotoPopCaption",
  );
  if (!ready) return null;

  const clip = src ?? (transparent ? undefined : DEMO.src);
  const cut = cutout ?? (src || transparent ? undefined : DEMO.cutout); // over someone's video, never the demo person
  const sc = Math.min(1, scale ?? (src ? 1 : DEMO.scale));
  const pics = photos?.length ? photos : DEMO.photos;
  const L = langOf(lead, big, small, script);
  const latin = L.script === "latin";
  const rtl = L.dir === "rtl";
  const flip = side === "right" ? -1 : 1;
  const colX = (f: number) => c.x + c.w * (flip > 0 ? f : 1 - f);

  // the shot: a light flash and a quick settle from a little zoomed in, then a slow push
  const flash = interpolate(frame, [0, 4], [0.8, 0], clamp);
  const blur = interpolate(frame, [0, 6], [16, 0], clamp) * u;
  const beat = interpolate(frame, [0, 5], [1.18, 1], { ...clamp, easing: Easing.out(Easing.quad) }) * interpolate(frame, [0, 150], [1, 1.03], clamp);
  const beatOrigin = `50% ${(y + 0.035) * 100}%`; // about the top of the head, so the head stays under the big word
  const grade = `blur(${blur}px) sepia(0.3) saturate(1.12) hue-rotate(-8deg) brightness(0.74) contrast(1.08)`;
  // a shrunk shot gets soft edges over a stretched, blurred copy of the top of the clip
  const bx = clipBox(c, fit);
  const fx0 = bx.x + bx.w * (0.5 - 0.5 * sc), fx1 = bx.x + bx.w * (0.5 + 0.5 * sc), fy0 = bx.y + bx.h * (1 - sc), ff = 110 * u;
  const feather = `linear-gradient(90deg, rgba(0,0,0,0) ${fx0}px, #000 ${fx0 + ff}px, #000 ${fx1 - ff}px, rgba(0,0,0,0) ${fx1}px), linear-gradient(180deg, rgba(0,0,0,0) ${fy0}px, #000 ${fy0 + ff}px)`;
  const shot = (alpha: boolean) => (
    <AbsoluteFill style={{ transform: `scale(${beat})`, transformOrigin: beatOrigin }}>
      {!alpha && sc < 1 && <Clip src={clip!} start={start} zoom={2.6} origin="50% 0%" filter={`blur(${50 * u}px) ${grade}`} />}
      <Clip
        src={alpha ? cut! : clip!}
        start={start}
        zoom={sc}
        origin="50% 100%"
        muted={alpha || !clipAudio}
        alpha={alpha}
        filter={grade}
        style={!alpha && sc < 1 ? { WebkitMaskImage: feather, maskImage: feather, WebkitMaskComposite: "source-in", maskComposite: "intersect" } : undefined}
      />
    </AbsoluteFill>
  );

  // the lead, two balanced lines, word by word
  // a typographic apostrophe, as in the reference ("can’t")
  const words = lead.replace(/(\p{L})'(\p{L})/gu, "$1’$2").split(/\s+/).filter(Boolean);
  let best = 1;
  let bestD = Infinity;
  for (let k = 1; k < words.length; k++) {
    const d = Math.abs(words.slice(0, k).join(" ").length - words.slice(k).join(" ").length);
    if (d < bestD) {
      bestD = d;
      best = k;
    }
  }
  const lines = words.length > 2 ? [words.slice(0, best), words.slice(best)] : [words];
  const leadSize = (latin ? 47 : 46) * u;
  const leadY = [c.y + c.h * (y - 0.104), c.y + c.h * (y - 0.0775 + (latin ? 0 : 0.006))];
  // measured on the reference: the whole lead starts 1.44x big and settles over one second (ease-out cubic)
  // about a point under the big word, while each word drops in from half a line above with a vertical smear
  const leadZoom = interpolate(frame, [0, 30], [1.44, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const leadOrigin = `${W / 2}px ${c.y + c.h * (y + 0.11)}px`;
  let wi = 0;

  // the big word
  const bigText = latin ? big.toUpperCase() : big;
  const bigFont = latin ? SIXCAPS : L.display;
  const n = graphemes(bigText).length;
  const bW100 = textWidth(bigText, `${latin ? 400 : 700} 100px ${bigFont}`);
  const bigTargetW = Math.min(c.w * 0.72, c.w * (latin ? 0.0655 : 0.12) * Math.max(3, n));
  const bigSize = Math.min((latin ? 300 : 170) * u, (bigTargetW * 100) / Math.max(1, bW100));
  const bigW = (bW100 * bigSize) / 100;
  const bigY = c.y + c.h * (latin ? y + 0.008 : y - 0.012);
  // the reference letters are a little less tall than Six Caps (squash 7%); other scripts have no
  // ultra-condensed face, so they get stretched up instead
  const tall = latin ? 0.933 : 1.28;
  const bigH = latin ? bigSize * 0.893 * tall : bigSize * 0.9; // the drawn height, for the small word and the arrow
  const B0 = 19;
  const warm = interpolate(frame, [B0, B0 + 4, B0 + 8, B0 + 11, B0 + 14], [0, 1, 2, 3, 4], clamp);
  const wk = Math.min(3, Math.floor(warm));
  const col = mix(WARM[wk], WARM[wk + 1], warm - wk);
  const bigBlur = interpolate(frame, [B0, B0 + 4, B0 + 8, B0 + 11], [9, 3, 1, 0], clamp) * u;
  const glowA = interpolate(frame, [B0, B0 + 8, B0 + 14], [1, 0.75, 0.3], clamp);

  // small word, script, arrow
  const smallSize = 40 * u;
  const smallX = W / 2 + (rtl ? -1 : 1) * (bigW / 2 + 10 * u);
  const scriptFont = latin ? KAUSHAN : L.display;
  const sW100 = script ? textWidth(script, `${latin ? 400 : 600} 100px ${scriptFont}`) : 1;
  const scriptSize = Math.min((latin ? 96 : 80) * u, (c.w * 0.32 * 100) / Math.max(1, sW100));
  const scriptW = (sW100 * scriptSize) / 100;
  const scriptY = c.y + c.h * (y + 0.208);
  const S0 = 33;
  const sw = interpolate(frame, [S0, S0 + 7], [0, 1], { ...clamp, easing: Easing.inOut(Easing.sin) });
  const edge = 50 * u;
  const sweep = sw * (scriptW + 60 * u + edge) - edge;
  const scriptMask = `linear-gradient(${rtl ? 270 : 90}deg, #000 ${sweep}px, rgba(0,0,0,0) ${sweep + edge}px)`;
  const A0 = 39;
  const arrow = interpolate(frame, [A0, A0 + 12], [0, 1], { ...clamp, easing: Easing.inOut(Easing.quad) });
  const ax0 = smallX + (rtl ? -1 : 1) * 22 * u;
  const ay0 = bigY + bigH / 2 + 34 * u;
  const ax1 = W / 2 + (rtl ? -1 : 1) * (scriptW / 2 + 30 * u);
  const ay1 = scriptY - scriptSize * 0.35;
  const bend = (rtl ? -1 : 1) * c.w * 0.075;
  const qx = (ax0 + ax1) / 2 + bend;
  const qy = (ay0 + ay1) / 2;
  // arrowhead direction = tangent at the end of the curve
  const tx = ax1 - qx;
  const ty = ay1 - qy;
  const tl = Math.hypot(tx, ty) || 1;
  const hx = tx / tl;
  const hy = ty / tl;
  const hs = 22 * u;
  const head = `M ${ax1 - hx * hs - hy * hs * 0.6} ${ay1 - hy * hs + hx * hs * 0.6} L ${ax1} ${ay1} L ${ax1 - hx * hs + hy * hs * 0.6} ${ay1 - hy * hs - hx * hs * 0.6}`;

  const cues: Cue[] = [{ at: 0, file: "swish-2", v: 0.28 }];
  words.forEach((_, k) => cues.push({ at: WORD0 + k * WSTEP, file: `tap-${(k % 3) + 1}`, v: 0.14 }));
  SLOTS.forEach((s) => cues.push({ at: s.at - 1, file: "shutter", v: 0.16 }, { at: s.at, file: "sparkle", v: 0.1 }));
  cues.push({ at: B0, file: "shimmer", v: 0.2 });
  if (small) cues.push({ at: 29, file: "pop-1", v: 0.16 });
  if (script) cues.push({ at: S0, file: "swish-soft", v: 0.22 }, { at: A0, file: "swish-3", v: 0.14 });

  return (
    <FitContext.Provider value={fit}>
    <AbsoluteFill>
      {clip && shot(false)}
      {clip && <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 42%, rgba(0,0,0,0) 40%, rgba(12,4,2,0.55) 100%)" }} />}
      {/* lead */}
      <svg width={0} height={0} style={{ position: "absolute" }}>
        <defs>
          {[1, 2, 3, 4].map((l) => (
            <filter key={l} id={`ppVblur${l}`} x="-5%" y="-80%" width="110%" height="260%">
              <feGaussianBlur stdDeviation={`0 ${l * 2.4 * u}`} />
            </filter>
          ))}
        </defs>
      </svg>
      <AbsoluteFill style={{ transform: `scale(${leadZoom})`, transformOrigin: leadOrigin }}>
      {lines.map((ws, li) => (
        <div key={li} style={{ position: "absolute", left: 0, width: W, top: leadY[li], transform: "translateY(-50%)", textAlign: "center", fontFamily: latin ? POPPINS : L.sans, fontWeight: 500, fontSize: leadSize, lineHeight: 1.1, color: "#ffffff", whiteSpace: "nowrap", direction: L.dir, textShadow: `0 ${2 * u}px ${10 * u}px rgba(0,0,0,0.4)` }}>
          {ws.map((w, k) => {
            const at = WORD0 + wi++ * WSTEP;
            const t = interpolate(frame, [at, at + 4], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
            const smear = Math.round((1 - t) * 4);
            return (
              <React.Fragment key={k}>
                {k > 0 && " "}
                <span style={{ display: "inline-block", opacity: ramp(frame, at, at + 2), transform: `translateY(${(1 - t) * -0.5 * leadSize}px)`, filter: smear > 0 ? `url(#ppVblur${smear})` : undefined }}>{w}</span>
              </React.Fragment>
            );
          })}
        </div>
      ))}
      </AbsoluteFill>
      {/* the big word, behind the head */}
      {frame >= B0 && (
        <div
          style={{
            position: "absolute",
            left: 0,
            width: W,
            top: bigY,
            transform: `translateY(-50%) scale(${interpolate(frame, [B0, B0 + 6], [1.06, 1], clamp)}) scaleY(${tall})`,
            textAlign: "center",
            fontFamily: bigFont,
            fontWeight: latin ? 400 : 700,
            fontSize: bigSize,
            lineHeight: 1,
            letterSpacing: latin ? "0.02em" : 0,
            color: `rgb(${col.join(",")})`,
            opacity: ramp(frame, B0, B0 + 2),
            filter: bigBlur > 0.05 ? `blur(${bigBlur}px)` : undefined,
            textShadow: `0 0 ${14 * u}px rgba(255,${120 + 100 * (1 - glowA)},60,${glowA}), 0 0 ${40 * u}px rgba(255,90,20,${glowA * 0.7})`,
            whiteSpace: "nowrap",
            direction: L.dir,
          }}
        >
          {bigText}
        </div>
      )}
      {/* the speaker cut out, in front of the big word */}
      {clip && cut && shot(true)}
      {/* small word */}
      {small && frame >= 29 && (
        <div style={{ position: "absolute", left: rtl ? undefined : smallX, right: rtl ? W - smallX : undefined, top: bigY + bigH / 2 - smallSize * 0.95, fontFamily: latin ? POPPINS : L.sans, fontWeight: 500, fontSize: smallSize, lineHeight: 1, color: "#ffffff", opacity: ramp(frame, 29, 31), transform: `scale(${interpolate(frame, [29, 32], [0.5, 1], { ...clamp, easing: Easing.out(Easing.back(2)) })})`, transformOrigin: "0% 100%" }}>
          {small}
        </div>
      )}
      {/* the handwritten place name across the chest */}
      {script && frame >= S0 && (
        <div style={{ position: "absolute", left: 0, width: W, top: scriptY, transform: "translateY(-50%) rotate(-4deg)", textAlign: "center" }}>
          <span
            style={{
              display: "inline-block",
              padding: `0 ${30 * u}px`,
              fontFamily: scriptFont,
              fontWeight: latin ? 400 : 600,
              fontSize: scriptSize,
              lineHeight: 1.3,
              color: "#ffffff",
              textShadow: `0 ${2 * u}px ${12 * u}px rgba(0,0,0,0.45)`,
              whiteSpace: "nowrap",
              direction: L.dir,
              WebkitMaskImage: sw < 1 ? scriptMask : undefined,
              maskImage: sw < 1 ? scriptMask : undefined,
            }}
          >
            {script}
          </span>
        </div>
      )}
      {/* thin arrow from the small word to the script */}
      {script && small && arrow > 0 && (
        <svg width={W} height={H} style={{ position: "absolute", inset: 0, overflow: "visible", filter: `drop-shadow(0 0 ${4 * u}px rgba(255,255,255,0.5))` }}>
          <path d={`M ${ax0} ${ay0} Q ${qx} ${qy} ${ax1} ${ay1}`} fill="none" stroke="#ffffff" strokeWidth={3 * u} strokeLinecap="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - arrow} />
          {arrow > 0.92 && <path d={head} fill="none" stroke="#ffffff" strokeWidth={3 * u} strokeLinecap="round" strokeLinejoin="round" />}
        </svg>
      )}
      {/* photo cards flying in from the corner */}
      {SLOTS.map((s, k) => {
        const t0 = s.at - 7;
        if (frame < t0) return null;
        const p = interpolate(frame, [t0, s.at], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
        const settle = interpolate(frame, [s.at, s.at + 3, s.at + 6], [1, 1.05, 1], clamp);
        const w = c.w * s.w;
        const h = w / 1.45;
        const x1 = colX(s.x);
        const y1 = c.y + c.h * s.y;
        const x0 = colX(-0.2);
        const y0 = c.y - c.h * 0.12;
        const xx = x0 + (x1 - x0) * p;
        const yy = y0 + (y1 - y0) * (1 - (1 - p) * (1 - p));
        const sz = (0.25 + 0.75 * p) * settle;
        const fl = interpolate(frame, [s.at - 1, s.at + 1, s.at + 7], [0, 1, 0], clamp);
        return (
          <React.Fragment key={k}>
            <div
              style={{
                position: "absolute",
                left: xx - w / 2,
                top: yy - h / 2,
                width: w,
                height: h,
                borderRadius: 10 * u,
                overflow: "hidden",
                border: `${1.6 * u}px solid rgba(255,240,222,0.9)`,
                boxShadow: `0 0 ${14 * u}px rgba(255,200,140,0.55), 0 ${8 * u}px ${24 * u}px rgba(0,0,0,0.45)`,
                transform: `rotate(${flip * (s.r - 24 * (1 - p))}deg) scale(${sz})`,
              }}
            >
              <Img src={srcOf(pics[k % pics.length])} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            </div>
            {fl > 0 && (
              <>
                <div style={{ position: "absolute", left: x1 - w * 1.2, top: y1 - w * 1.2, width: w * 2.4, height: w * 2.4, borderRadius: "50%", background: `radial-gradient(circle, rgba(255,250,235,0.95) 0%, ${accent}aa 28%, rgba(255,120,40,0) 66%)`, opacity: fl, mixBlendMode: "screen" }} />
                <svg width={W} height={H} style={{ position: "absolute", inset: 0, opacity: fl }}>
                  {Array.from({ length: 8 }).map((_, j) => {
                    const ang = (j / 8) * Math.PI * 2 + hash(k * 7 + j) * 0.6;
                    const r0 = w * (0.35 + 0.5 * (1 - fl));
                    const r1 = r0 + w * (0.25 + hash(j * 3 + k) * 0.35);
                    return <line key={j} x1={x1 + Math.cos(ang) * r0} y1={y1 + Math.sin(ang) * r0} x2={x1 + Math.cos(ang) * r1} y2={y1 + Math.sin(ang) * r1} stroke="#fffaf0" strokeWidth={3 * u} strokeLinecap="round" />;
                  })}
                </svg>
              </>
            )}
          </React.Fragment>
        );
      })}
      {flash > 0 && <AbsoluteFill style={{ background: "#ffd9dc", opacity: flash, mixBlendMode: "screen" }} />}
      <SfxCues cues={cues} sfx={sfx} sfxVolume={sfxVolume} boost={2.43} />
    </AbsoluteFill>
    </FitContext.Provider>
  );
};

export const PhotoPopCaption = withFonts(PhotoPopCaptionInner, ["sans", "display"]);
