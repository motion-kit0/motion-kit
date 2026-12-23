import React, { useContext } from "react";
import { AbsoluteFill, Easing, Sequence, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { getInfo as michroma } from "@remotion/google-fonts/Michroma";
import { getInfo as poppins } from "@remotion/google-fonts/Poppins";
import { Cue, SfxCues } from "../sfx";
import { langOf, lineFor, upper, withFonts } from "../lang";
import { Clip, Fit, FitContext, Typed, clamp, clipBox, familyOf, graphemes, hash, ramp, textWidth, useColumn, useExtraFonts } from "../components/Stage";

// Athlete / speaker profile cards for Reels: the clip turns dark red, a broad glowing red V drops in behind the
// head, a frosted glass card sits BEHIND the person (cut out of the clip), and the brand, name and category type
// themselves in while a short paragraph fades up. Between people: a two-frame red flash and a small glitch.

export type ProfilePerson = {
  name: string; // white name under the brand
  tag?: string; // red line under the name (category, role)
  about?: string; // short paragraph at the bottom of the card
  src?: string; // this person's clip or photo (public/ or https); a built-in demo clip when left out
  start?: number; // seconds to skip into the clip
  cutout?: string; // the same clip with only the person kept (WebM with alpha from tools/cutout.py, or a PNG): the card then sits behind the person
  scale?: number; // make a close-up smaller in the frame (0.7 = 70%); the edges get a blurred copy of the clip
};

export type ProfileCardProps = {
  people: ProfilePerson[];
  brand?: string; // big glowing title on every card (a brand, event or show name)
  accent?: string; // the red
  accent2?: string; // the warmer glow every second person gets
  seconds?: number; // time per person (default 1.43, as in the reference; give 2-3 for a longer paragraph)
  fit?: Fit; // in a 16:9 or 1:1 frame: "column" keeps a phone (9:16) clip upright in the middle with blurred sides; "cover" (default) fills the frame
  clipAudio?: boolean; // keep the clips' own sound
  transparent?: boolean; // no clip drawn (used over the user's video by EditPlan)
  sfx?: boolean;
  sfxVolume?: number;
};

const FPS = 30;
export const profileCardSeconds = (p: Partial<ProfileCardProps>) => Math.max(1, p.people?.length ?? 1) * (p.seconds ?? 1.43);

const MICHROMA = familyOf(michroma);
const POPPINS = familyOf(poppins);
const DEMO = [
  { src: "demo/athlete-1.mp4", cutout: "demo/athlete-1.cutout.webm", scale: 1 },
  { src: "demo/athlete-2.mp4", cutout: "demo/athlete-2.cutout.webm", scale: 0.72 },
];

const Card: React.FC<{ p: ProfilePerson; i: number; brand?: string; accent: string; glow: string; len: number; clipAudio: boolean; transparent: boolean }> = ({
  p,
  i,
  brand,
  accent,
  glow,
  len,
  clipAudio,
  transparent,
}) => {
  const frame = useCurrentFrame();
  const c = useColumn();
  const { u, W, H } = c;
  const L = langOf(p.name, p.tag, p.about, brand);
  const latin = L.script === "latin";
  const demo = !p.src && !transparent ? DEMO[i % DEMO.length] : undefined;
  const src = p.src ?? demo?.src;
  const cutout = p.cutout ?? demo?.cutout;
  const first = i === 0;

  // colour grade: the clip goes dark red within the first frames (later people start graded)
  const g = first ? ramp(frame, 0, 3) : 1;
  const push = transparent ? 1 : interpolate(frame, [0, len], [1, 1.1]);
  const sc = Math.min(1, p.scale ?? demo?.scale ?? 1);
  const zoom = push * sc;
  const origin = sc < 1 ? "50% 45%" : "50% 32%";
  const grade = `saturate(${1 - 0.62 * g}) brightness(${1 - 0.34 * g}) contrast(${1 + 0.22 * g})`;
  // soft edges for a shrunk clip, so the blurred copy around it does not show a hard border
  const bx = clipBox(c, useContext(FitContext));
  const fx0 = bx.x + bx.w * (0.5 - 0.5 * zoom), fx1 = bx.x + bx.w * (0.5 + 0.5 * zoom), fy0 = bx.y + bx.h * (0.45 - 0.45 * zoom), fy1 = bx.y + bx.h * (0.45 + 0.55 * zoom), ff = 60 * u;
  const feather = `linear-gradient(90deg, rgba(0,0,0,0) ${fx0}px, #000 ${fx0 + ff}px, #000 ${fx1 - ff}px, rgba(0,0,0,0) ${fx1}px), linear-gradient(180deg, rgba(0,0,0,0) ${fy0}px, #000 ${fy0 + ff}px, #000 ${fy1 - ff}px, rgba(0,0,0,0) ${fy1}px)`;

  // the V: drops in from above, then keeps sinking slowly behind the head
  // measured on the reference: the first V drops in from frame 3 and settles behind the head by 1 s;
  // the next ones start near the top right after the flash and sink a little lower
  const vy = c.y + c.h * (first ? interpolate(frame, [3, 30], [0, 0.28], { ...clamp, easing: Easing.out(Easing.cubic) }) : interpolate(frame, [0, 24], [0.08, 0.35], { ...clamp, easing: Easing.out(Easing.quad) }));
  const T = interpolate(frame, [0, len], [74, 90], clamp) * u;
  const ext = H * 0.3;
  const slope = 0.62;
  const cx = W / 2;
  const vPath = (dy: number) => `M ${cx - (vy + ext) / slope} ${-ext + dy} L ${cx} ${vy + dy} L ${cx + (vy + ext) / slope} ${-ext + dy}`;

  // the card
  const cardIn = first ? ramp(frame, 3, 14) : 1;
  const cardScale = first ? interpolate(frame, [1, 18], [1.08, 1], { ...clamp, easing: Easing.out(Easing.cubic) }) : interpolate(frame, [0, 10], [1.03, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const cardL = c.x + c.w * 0.1;
  const cardW = c.w * 0.8;
  const cardT = c.y + c.h * 0.19;
  const cardH = c.h * 0.795;
  const rad = c.w * 0.1;
  const fade = (a: number, b: number) => `linear-gradient(180deg, #000 ${a}px, rgba(0,0,0,0) ${b}px)`;

  // text
  const brandText = brand ? upper(brand, latin) : "";
  const fam = latin ? MICHROMA : L.display;
  const bw = brandText ? textWidth(brandText, `${latin ? 400 : 700} 100px ${fam}`) : 1;
  const brandSize = Math.min((latin ? 96 : 112) * u, (c.w * (latin ? 0.5 : 0.62) * 100) / Math.max(1, bw));
  const skew = latin ? "skewX(-12deg)" : undefined;
  const type = first; // the first card types in; the next ones are already written when the flash clears
  const glitch = !first && frame < 4;
  const top = (k: number) => c.y + c.h * k;
  const aboutSize = (latin ? 36 : 33) * u;
  const bandTop = top(0.615) + hash(frame * 7 + i) * brandSize * 0.5;
  const bandH = brandSize * (0.18 + hash(frame * 13 + i) * 0.2);
  const aboutLine = latin ? 1.26 : lineFor(L, 1.45);

  const text = (
    <>
      {brandText && (
        <div style={{ position: "absolute", left: 0, width: W, top: top(0.625), transform: "translateY(-50%)", textAlign: "center", filter: `drop-shadow(0 0 ${5 * u}px ${glow}) drop-shadow(0 0 ${20 * u}px ${glow}aa)` }}>
          <span
            style={{
              display: "inline-block",
              fontFamily: fam,
              fontWeight: latin ? 400 : 700,
              fontSize: brandSize,
              lineHeight: 1.2,
              padding: `0 ${10 * u}px`,
              transform: skew,
              whiteSpace: "nowrap",
            }}
          >
            <Typed
              text={brandText}
              at={type ? 3 : -99}
              per={2}
              look={{
                color: "transparent",
                backgroundImage: i % 2 ? "linear-gradient(180deg, #ffa060 0%, #ff3c16 46%, #a01200 100%)" : `linear-gradient(180deg, #ff5a5a 0%, ${accent} 45%, #a8000c 100%)`,
                WebkitBackgroundClip: "text",
                backgroundClip: "text",
                WebkitTextStroke: `${0.9 * u}px ${i % 2 ? "rgba(255,190,140,0.6)" : "rgba(255,140,140,0.6)"}`,
              }}
            />
          </span>
        </div>
      )}
      <div
        style={{
          position: "absolute",
          left: 0,
          width: W,
          top: top(latin ? 0.687 : 0.69),
          transform: "translateY(-50%)",
          textAlign: "center",
          fontFamily: latin ? MICHROMA : L.sans,
          fontWeight: latin ? 400 : 600,
          fontSize: (latin ? 38 : 44) * u,
          lineHeight: 1.3,
          color: "#ffffff",
          textShadow: `0 0 ${10 * u}px rgba(255,255,255,0.25)`,
          whiteSpace: "nowrap",
          direction: L.dir,
        }}
      >
        <span style={{ display: "inline-block", transform: skew }}>{type ? <Typed text={p.name} at={5} per={1.1} /> : p.name}</span>
      </div>
      {p.tag && (
        <div
          style={{
            position: "absolute",
            left: 0,
            width: W,
            top: top(latin ? 0.716 : 0.724),
            transform: "translateY(-50%)",
            textAlign: "center",
            fontFamily: latin ? MICHROMA : L.sans,
            fontWeight: latin ? 400 : 500,
            fontSize: (latin ? 37 : 39) * u,
            lineHeight: 1.3,
            color: i % 2 ? "#ff6a2e" : "#ff2a36",
            textShadow: `0 0 ${12 * u}px ${glow}99`,
            whiteSpace: "nowrap",
            direction: L.dir,
          }}
        >
          <span style={{ display: "inline-block", transform: skew }}>{type ? <Typed text={p.tag} at={6} per={1.3} /> : p.tag}</span>
        </div>
      )}
      {p.about && (
        <div
          style={{
            position: "absolute",
            left: (W - c.w * 0.58) / 2,
            width: c.w * 0.58,
            top: top(latin ? 0.77 : 0.776) - (aboutSize * aboutLine) / 2,
            textAlign: "center",
            fontFamily: latin ? POPPINS : L.sans,
            fontWeight: latin ? 300 : 400,
            fontSize: aboutSize,
            lineHeight: aboutLine,
            color: "rgba(250,214,210,0.92)",
            direction: L.dir,
            opacity: type ? ramp(frame, 10, 15) : 1,
            transform: `translateY(${type ? (1 - ramp(frame, 10, 16)) * 12 * u : 0}px)`,
          }}
        >
          {p.about}
        </div>
      )}
    </>
  );

  return (
    <AbsoluteFill>
      {src && !transparent && (
        <>
          {sc < 1 && <Clip src={src} start={p.start} zoom={push * 1.15} origin="50% 40%" filter={`blur(${36 * u}px) ${grade}`} />}
          <Clip
            src={src}
            start={p.start}
            zoom={zoom}
            origin={origin}
            muted={!clipAudio}
            filter={grade}
            style={sc < 1 ? { WebkitMaskImage: feather, maskImage: feather, WebkitMaskComposite: "source-in", maskComposite: "intersect" } : undefined}
          />
          <AbsoluteFill style={{ background: "#c8101e", mixBlendMode: "color", opacity: 0.85 * g }} />
          <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 38%, rgba(0,0,0,0) 35%, rgba(10,0,0,0.6) 100%)", opacity: g }} />
        </>
      )}
      {/* the broad red V behind the head */}
      <svg width={W} height={H} style={{ position: "absolute", inset: 0, opacity: first ? ramp(frame, 1, 3) : 1 }}>
        <defs>
          <filter id={`pcBig${i}`} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation={10 * u} />
          </filter>
          <filter id={`pcSoft${i}`} x="-10%" y="-10%" width="120%" height="120%">
            <feGaussianBlur stdDeviation={3.5 * u} />
          </filter>
        </defs>
        {/* a deep red band with a short glow; every second person's band gets a fiery orange edge */}
        <path d={vPath(0)} fill="none" stroke={glow} strokeWidth={T * 1.55} strokeLinejoin="round" opacity={i % 2 ? 0.5 : 0.32} filter={`url(#pcBig${i})`} />
        {i % 2 === 1 && <path d={vPath(0)} fill="none" stroke="#ff9a2a" strokeWidth={T * 1.18} strokeLinejoin="round" opacity={0.85} filter={`url(#pcSoft${i})`} />}
        <path d={vPath(0)} fill="none" stroke={i % 2 ? "#c8140c" : "#b80b12"} strokeWidth={T} strokeLinejoin="round" filter={`url(#pcSoft${i})`} />
        <path d={vPath(-T * 0.05)} fill="none" stroke={i % 2 ? "#e0200e" : "#d0101a"} strokeWidth={T * 0.55} strokeLinejoin="round" opacity={0.85} filter={`url(#pcSoft${i})`} />
        <path d={vPath(-T * 0.36)} fill="none" stroke={i % 2 ? "#ffc080" : "#ff9a9a"} strokeWidth={T * 0.08} strokeLinejoin="round" opacity={0.45} filter={`url(#pcSoft${i})`} />
      </svg>
      {/* the frosted card, behind the person */}
      <div
        style={{
          position: "absolute",
          left: cardL,
          top: cardT,
          width: cardW,
          height: cardH,
          opacity: cardIn,
          transform: `scale(${cardScale})`,
          transformOrigin: "50% 30%",
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            borderRadius: rad,
            backdropFilter: transparent ? undefined : `blur(${17 * u}px) saturate(1.25)`,
            WebkitBackdropFilter: transparent ? undefined : `blur(${17 * u}px) saturate(1.25)`,
            background: `linear-gradient(180deg, rgba(150,12,20,0.26) 0%, rgba(110,6,12,0.32) 30%, rgba(42,2,6,0.8) 52%, rgba(14,1,3,0.95) 66%, rgba(8,0,1,0.97) 100%)`,
            WebkitMaskImage: cutout ? undefined : `linear-gradient(180deg, rgba(0,0,0,0.15) 0%, rgba(0,0,0,0.15) 38%, #000 56%)`,
            maskImage: cutout ? undefined : `linear-gradient(180deg, rgba(0,0,0,0.15) 0%, rgba(0,0,0,0.15) 38%, #000 56%)`,
          }}
        />
        <div
          style={{
            position: "absolute",
            inset: 0,
            borderRadius: rad,
            border: `${2 * u}px solid ${glow}66`,
            boxShadow: `0 0 ${28 * u}px ${glow}55, inset 0 0 ${38 * u}px ${glow}66`,
            WebkitMaskImage: "linear-gradient(180deg, #000 0%, #000 40%, rgba(0,0,0,0.35) 80%)",
            maskImage: "linear-gradient(180deg, #000 0%, #000 40%, rgba(0,0,0,0.35) 80%)",
          }}
        />
        <div
          style={{
            position: "absolute",
            inset: 0,
            borderRadius: rad,
            background: `linear-gradient(90deg, ${glow}cc 0%, ${glow}00 8%, ${glow}00 92%, ${glow}cc 100%)`,
            WebkitMaskImage: "linear-gradient(180deg, #000 0%, #000 22%, rgba(0,0,0,0) 70%)",
            maskImage: "linear-gradient(180deg, #000 0%, #000 22%, rgba(0,0,0,0) 70%)",
          }}
        />
      </div>
      {/* the person in front of the card, fading into the card's dark bottom */}
      {cutout && (
        <Clip
          src={cutout}
          start={p.start}
          alpha
          zoom={zoom}
          origin={origin}
          filter={`sepia(${0.14 * g}) hue-rotate(${-12 * g}deg) saturate(${1 - 0.06 * g}) brightness(${1 - 0.06 * g}) contrast(1.06)`}
          style={{ WebkitMaskImage: fade(c.y + c.h * 0.47, c.y + c.h * 0.6), maskImage: fade(c.y + c.h * 0.47, c.y + c.h * 0.6) }}
        />
      )}
      {/* brand, name, category, paragraph */}
      {/* after the flash, a thin band of the title slips sideways for a few frames */}
      <AbsoluteFill style={glitch ? { clipPath: `polygon(0 0, 100% 0, 100% ${bandTop}px, 0 ${bandTop}px, 0 ${bandTop + bandH}px, 100% ${bandTop + bandH}px, 100% 100%, 0 100%)` } : undefined}>{text}</AbsoluteFill>
      {glitch && (
        <AbsoluteFill style={{ clipPath: `inset(${bandTop}px 0 ${H - bandTop - bandH}px 0)`, transform: `translateX(${(hash(frame * 5 + i) > 0.5 ? 1 : -1) * (16 + hash(frame * 3) * 22) * u}px)` }}>
          {text}
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};

// The two-frame red flash that covers the cut between two people.
const Flash: React.FC = () => {
  const frame = useCurrentFrame();
  return <AbsoluteFill style={{ background: "#c8101a", opacity: [0.86, 0.94, 0.45][Math.min(2, frame)] }} />;
};

const ProfileCardInner: React.FC<ProfileCardProps> = ({ people, brand, accent = "#e8202a", accent2 = "#ff5a1f", seconds = 1.43, fit = "cover", clipAudio = false, transparent = false, sfx = true, sfxVolume = 0.6 }) => {
  const { fps } = useVideoConfig();
  const ready = useExtraFonts(
    [
      { m: michroma, weights: ["400"] },
      { m: poppins, weights: ["300"] },
    ],
    "ProfileCard",
  );
  const len = Math.max(12, Math.round(seconds * (fps || FPS)));
  const list = people.length ? people : [{ name: "Your Name" }];
  if (!ready) return null;

  const cues: Cue[] = [];
  list.forEach((p, i) => {
    const s = i * len;
    if (i === 0) {
      cues.push({ at: s + 1, file: "whoosh-down", v: 0.4 });
      const n = Math.min(8, graphemes(brand ?? p.name).length);
      for (let k = 0; k < n; k++) cues.push({ at: s + 3 + k * 2, file: `key-${(k % 4) + 1}`, v: 0.16 });
      if (p.about) cues.push({ at: s + 10, file: "swish-soft", v: 0.22 });
    }
    if (i < list.length - 1) cues.push({ at: s + len - 3, file: "zap", v: 0.32 }, { at: s + len - 1, file: "hit", v: 0.4 }, { at: s + len + 1, file: "glitch", v: 0.22 });
  });

  return (
    <FitContext.Provider value={fit}>
    <AbsoluteFill style={{ background: transparent ? undefined : "#000" }}>
      {list.map((p, i) => (
        <Sequence key={i} from={i * len} durationInFrames={len} layout="none">
          <Card p={p} i={i} brand={brand} accent={accent} glow={i % 2 ? accent2 : accent} len={len} clipAudio={clipAudio} transparent={transparent} />
        </Sequence>
      ))}
      {list.slice(1).map((_, i) => (
        <Sequence key={`f${i}`} from={(i + 1) * len - 1} durationInFrames={3} layout="none">
          <Flash />
        </Sequence>
      ))}
      <SfxCues cues={cues} sfx={sfx} sfxVolume={sfxVolume} boost={2.34} />
    </AbsoluteFill>
    </FitContext.Provider>
  );
};

export const ProfileCard = withFonts(ProfileCardInner, ["sans", "display"]);
