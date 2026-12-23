import React from "react";
import { AbsoluteFill, Easing, Img, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { getInfo as tinos } from "@remotion/google-fonts/Tinos";
import { getInfo as mrsSaint } from "@remotion/google-fonts/MrsSaintDelafield";
import { Cue, SfxCues } from "../sfx";
import { graphemes, langOf, withFonts } from "../lang";
import { clamp, familyOf, ramp, srcOf, textWidth, useColumn, useExtraFonts } from "../components/Stage";

// A glossy red profile badge curved around a big dark ball, seen from close up: it swings in from the left
// (slow-fast-slow, with motion blur), a red ring sweeps over the top of the ball, small app tiles sit under the
// badge, and a white flash ends it so the next clip can cut in from white. The curve and the camera were fitted
// to the reference reel from the badge's measured height across the frame (0.17 of the height at the front,
// 0.11 near the right end) and its swing-in, frame by frame.

export type SocialBadgeProps = {
  name?: string; // the account name on the badge
  sub?: string; // the smaller line under it (a person, a handle or a slogan)
  stars?: number; // white stars under the text (0-5, default 3)
  avatar?: string; // a square logo or photo (public/ or https); left out = the name's initials, handwritten
  verified?: boolean; // the round tick after the name (default on)
  accent?: string; // badge colour (default red)
  flash?: boolean; // white flash at the end (default on)
  seconds?: number; // default 2
  transparent?: boolean; // no dark background behind the ball
  sfx?: boolean;
  sfxVolume?: number;
};

export const socialBadgeSeconds = (p: Partial<SocialBadgeProps>) => p.seconds ?? 2;
const SERIF = familyOf(tinos);
const SIGN = familyOf(mrsSaint);
const DEG = Math.PI / 180;
const S = 5; // the badge is drawn this much larger, then shrunk in 3D, so its text stays sharp up close

const rgbOf = (hex: string) => {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((ch) => ch + ch).join("") : h.slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
// mix a colour toward white (to = 255) or black (to = 0)
const mix = (hex: string, to: number, k: number) => {
  const m = (v: number) => Math.round(v + (to - v) * Math.max(0, Math.min(1, k)));
  const [r, g, b] = rgbOf(hex);
  return `rgb(${m(r)},${m(g)},${m(b)})`;
};

// light from the upper left, in front of the ball
const LV = (() => {
  const v = [-0.42, -0.5, 1];
  const m = Math.hypot(v[0], v[1], v[2]);
  return v.map((x) => x / m);
})();
const lambert = (lamDeg: number, phiDeg: number) => {
  const l = lamDeg * DEG;
  const p = phiDeg * DEG;
  return Math.cos(p) * Math.sin(l) * LV[0] - Math.sin(p) * LV[1] + Math.cos(p) * Math.cos(l) * LV[2];
};

const STAR = Array.from({ length: 10 }, (_, i) => {
  const r = i % 2 ? 0.43 : 1;
  const a = -Math.PI / 2 + (i * Math.PI) / 5;
  return `${(r * Math.cos(a)).toFixed(3)},${(r * Math.sin(a)).toFixed(3)}`;
}).join(" ");
const HEART = "M12 20.5s-7.4-4.5-9.4-9C1.2 8.2 3.2 4.6 6.6 4.6c2 0 3.6 1.1 5.4 3 1.8-1.9 3.4-3 5.4-3 3.4 0 5.4 3.6 4 6.9-2 4.5-9.4 9-9.4 9z";
const PLAY = "M8.2 5.2v13.6L19.6 12z";
const CHAT = "M4.5 4.5h15a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H10l-4.6 3.6V17.5h-.9a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2z";
const TILES = [
  { lam: -19.5, phi: -15.5, icon: HEART },
  { lam: 5.5, phi: -12, icon: PLAY },
  { lam: 31, phi: -11, icon: CHAT },
];

const SocialBadgeInner: React.FC<SocialBadgeProps> = ({
  name = "IronFit Studio",
  sub = "Rafi Ahmed · Head Coach",
  stars = 3,
  avatar,
  verified = true,
  accent = "#e0161c",
  flash = true,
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
      { m: tinos, weights: ["400"] },
      { m: mrsSaint, weights: ["400"] },
    ],
    "SocialBadge",
  );
  if (!ready) return null;
  const L = langOf(name, sub);
  const latin = L.script === "latin";
  const serif = latin ? SERIF : L.serif;

  // ---- the badge's curve: a cylinder 0.28 of the width across, the camera very close (radius / distance 0.79),
  // its front at 0.48 of the width (all fitted to the reference). The ball behind is bigger and further away.
  const bx = c.x + 0.48 * c.w;
  const by = c.y + 0.471 * c.h;
  const Rb = 0.28 * c.w;
  const Pb = Rb / 0.79;
  const R = 0.64 * c.w; // the ball
  const P = 1.9 * R;
  const Rs = (R * P) / Math.sqrt(P * P - R * R); // the ball's outline on screen
  const limb = R / P; // a point on the ball shows while its depth (Z / R) is above this
  const cx = bx;
  const cy = by;

  // ---- the swing: -31 degrees to rest in about 10 frames, slow-fast-slow (measured on the reference)
  const turnAt = (f: number) => -31 * (1 - interpolate(f, [0, 10.5], [0, 1], { ...clamp, easing: Easing.bezier(0.42, 0, 0.5, 1) }));
  const turn = turnAt(frame);
  const spin = 0.65 * turn; // the ball turns less
  const speed = Math.abs(turn - turnAt(frame - 1)) * DEG * Rb * 4.7; // px per frame at the front of the badge
  const mblur = Math.min(40 * u, speed * 0.3);
  const zoom = interpolate(frame, [0, N], [1, 1.04]);

  const proj = (lam: number, phi: number): [number, number, number] => {
    const le = (lam + spin) * DEG;
    const ph = phi * DEG;
    const X = R * Math.cos(ph) * Math.sin(le);
    const Y = -R * Math.sin(ph);
    const Z = R * Math.cos(ph) * Math.cos(le);
    const s = P / (P - Z);
    return [cx + X * s, cy + Y * s, Z / R];
  };
  // a band on the ball as small shaded pieces (only the part that faces the camera)
  const band = (key: string, from: number, to: number, phiOf: (l: number) => number, half: number, paint: (light: number) => string, step = 1.5, taper: (l: number) => number = () => 1) => {
    const out: React.ReactNode[] = [];
    for (let l = from; l < to - 1e-6; l += step) {
      const l2 = Math.min(to, l + step);
      const a = phiOf(l);
      const b = phiOf(l2);
      const h1 = half * taper(l);
      const h2 = half * taper(l2);
      const pts = [proj(l, a + h1), proj(l2, b + h2), proj(l2, b - h2), proj(l, a - h1)];
      if (Math.min(...pts.map((p) => p[2])) < limb + 0.01) continue;
      const fill = paint(lambert((l + l2) / 2 + spin, (a + b) / 2));
      out.push(<polygon key={`${key}${l.toFixed(1)}`} points={pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ")} fill={fill} stroke={fill} strokeWidth={0.8} />);
    }
    return out;
  };
  const red = (light: number) => (light >= 0.72 ? mix(accent, 255, (light - 0.72) * 1.1) : mix(accent, 0, (0.72 - light) * 0.95));

  // the red ring over the top left (a tilted ring that rises to the right), drawn on as the ball turns
  const ringPhi = (l: number) => 18.85 + 0.546 * l; // fitted to the reference's ring edges
  const ringEnd = interpolate(frame, [0, 10], [-30, -2], { ...clamp, easing: Easing.out(Easing.cubic) });
  const ringTop: string[] = [];
  for (let l = -130; l <= ringEnd; l += 1.5) {
    const p = proj(l, ringPhi(l) + 1.9 * Math.min(1, (ringEnd - l) / 3));
    if (p[2] > limb + 0.02) ringTop.push(`${p[0].toFixed(1)},${p[1].toFixed(1)}`);
  }

  // ---- the badge, flat (drawn S times larger), then wrapped around its curve in thin vertical strips
  const L0 = -19.5;
  const L1 = 33.5;
  const Lb = Rb * (L1 - L0) * DEG; // badge length along the curve
  const Hb = 72 * u;
  const yOff = 14 * u; // a little under the camera's eye line
  const k = u * S;
  const textX = 57;
  const avail = Lb / u - textX - 16;
  const nameW = name ? textWidth(name, `400 100px ${serif}`) / 100 : 1;
  const nameSize = Math.min(21.2, (avail - (verified ? 17 : 0)) / Math.max(0.01, nameW));
  const subW = sub ? textWidth(sub, `400 100px ${serif}`) / 100 : 1;
  const subSize = Math.min(14.1, avail / Math.max(0.01, subW));
  const initials = latin
    ? name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0].toUpperCase())
        .join("")
    : (graphemes(name.trim())[0] ?? "");
  const content = (
    <div style={{ position: "absolute", left: 0, top: 0, width: Lb * S, height: Hb * S }}>
      <div
        style={{
          position: "absolute",
          inset: 0,
          borderRadius: 0.35 * Hb * S,
          background: `linear-gradient(180deg, ${mix(accent, 255, 0.2)} 0%, ${accent} 40%, ${mix(accent, 0, 0.45)} 100%)`,
          border: `${1.4 * k}px solid ${mix(accent, 0, 0.55)}`,
          boxShadow: `inset 0 ${1.8 * k}px ${1.4 * k}px rgba(255,205,195,0.55), inset 0 ${-3.2 * k}px ${3.2 * k}px rgba(45,0,0,0.5)`,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 5 * k,
          top: ((Hb / u - 48) / 2) * k,
          width: 48 * k,
          height: 48 * k,
          borderRadius: 8 * k,
          background: "#0b0a0c",
          boxShadow: `0 0 0 ${1 * k}px rgba(255,255,255,0.16)`,
          overflow: "hidden",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {avatar ? (
          <Img src={srcOf(avatar)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        ) : (
          <span style={{ fontFamily: latin ? SIGN : L.display, fontSize: (latin ? 35 : 25) * k, lineHeight: 1, color: "#ffffff", marginTop: (latin ? 6 : 0) * k }}>{initials}</span>
        )}
      </div>
      <div style={{ position: "absolute", left: textX * k, top: (27.24 - 0.84 * nameSize) * k, display: "flex", alignItems: "center", gap: 0.22 * nameSize * k, whiteSpace: "nowrap", direction: L.dir }}>
        <span style={{ fontFamily: serif, fontSize: nameSize * k, lineHeight: 1, color: "#ffffff" }}>{name}</span>
        {verified && (
          <svg width={nameSize * 0.62 * k} height={nameSize * 0.62 * k} viewBox="0 0 24 24" style={{ flex: "none" }}>
            <circle cx={12} cy={12} r={11} fill="#ffffff" />
            <path d="M7.2 12.4l3.1 3.1 6.4-6.6" fill="none" stroke={accent} strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </div>
      {sub && <div style={{ position: "absolute", left: textX * k, top: (43.06 - 0.84 * subSize) * k, fontFamily: serif, fontSize: subSize * k, lineHeight: 1, color: "rgba(255,255,255,0.93)", whiteSpace: "nowrap", direction: L.dir }}>{sub}</div>}
      {stars > 0 && (
        <div style={{ position: "absolute", left: textX * k, top: 47.25 * k, display: "flex", gap: 3.2 * k }}>
          {Array.from({ length: Math.min(5, Math.round(stars)) }, (_, i) => (
            <svg key={i} width={10 * k} height={10 * k} viewBox="-1 -1 2 2">
              <polygon points={STAR} fill="#ffffff" />
            </svg>
          ))}
        </div>
      )}
    </div>
  );
  const NS = 44;
  const dL = (L1 - L0) / NS;
  const sw = Lb / NS;
  const ov = 0.45 * u; // strips overlap a hair so no seam shows
  const blimb = 0.79; // the badge's own horizon
  const strips: React.ReactNode[] = [];
  for (let i = 0; i < NS; i++) {
    const lc = L0 + (i + 0.5) * dL;
    const le = lc + turn;
    if (Math.cos(le * DEG) < blimb + 0.008) continue;
    const b = Math.max(0.4, Math.min(1.08, 0.38 + 0.85 * lambert(le, 0)));
    strips.push(
      <div
        key={i}
        style={{
          position: "absolute",
          left: (-(sw + ov) * S) / 2,
          top: yOff - (Hb * S) / 2,
          width: (sw + ov) * S,
          height: Hb * S,
          overflow: "hidden",
          transform: `rotateY(${lc.toFixed(3)}deg) translateZ(${Rb.toFixed(2)}px) scale(${1 / S})`,
          backfaceVisibility: "hidden",
        }}
      >
        <div style={{ position: "absolute", left: (-i * sw + ov / 2) * S, top: 0, width: Lb * S, height: Hb * S, filter: `brightness(${b.toFixed(3)})` }}>{content}</div>
      </div>,
    );
  }
  // small app tiles on the ball under the badge, each with a red dot
  const ts = 60 * u;
  const tiles = TILES.map((t, i) => {
    const le = t.lam + spin;
    if (Math.cos(t.phi * DEG) * Math.cos(le * DEG) < limb + 0.03) return null;
    const b = Math.max(0.35, Math.min(1.1, 0.38 + 0.85 * lambert(le, t.phi)));
    return (
      <div
        key={`t${i}`}
        style={{
          position: "absolute",
          left: (-ts * S) / 2,
          top: (-ts * S) / 2,
          width: ts * S,
          height: ts * S,
          transform: `rotateY(${t.lam}deg) rotateX(${t.phi}deg) translateZ(${(R + u).toFixed(2)}px) scale(${1 / S})`,
          backfaceVisibility: "hidden",
        }}
      >
        <div style={{ position: "absolute", inset: 0, filter: `brightness(${b.toFixed(3)})` }}>
          <div style={{ position: "absolute", inset: 0, borderRadius: 11 * k, background: "linear-gradient(160deg, #2a272e, #111013)", boxShadow: `inset 0 0 0 ${1.2 * k}px rgba(255,255,255,0.14)` }} />
          <svg viewBox="0 0 24 24" style={{ position: "absolute", left: "26%", top: "26%", width: "48%", height: "48%" }}>
            <path d={t.icon} fill="#f0eef2" />
          </svg>
          <div style={{ position: "absolute", right: -2.5 * k, top: -2.5 * k, width: 12 * k, height: 12 * k, borderRadius: "50%", background: "#ff2a2a", boxShadow: `0 0 ${5 * k}px rgba(255,40,40,0.8)` }} />
        </div>
      </div>
    );
  });

  const flashOn = flash ? interpolate(frame, [N - 4, N - 1], [0, 1], clamp) : 0;
  const cues: Cue[] = [
    { at: 0, file: "spin", v: 0.45 },
    { at: 9, file: "notify", v: 0.26 },
  ];

  return (
    <AbsoluteFill style={{ background: transparent ? undefined : "#030102" }}>
      <svg width={0} height={0} style={{ position: "absolute" }}>
        <filter id="sbBlur" x="-20%" y="0" width="140%" height="100%">
          <feGaussianBlur stdDeviation={`${mblur.toFixed(2)} 0`} />
        </filter>
      </svg>
      <AbsoluteFill style={{ opacity: ramp(frame, 0, 2), transform: `scale(${zoom})`, transformOrigin: `${cx}px ${cy}px`, filter: mblur > 0.4 ? "url(#sbBlur)" : undefined }}>
        {/* the ball: almost black, a soft highlight at the top left and a faint red rim */}
        <div
          style={{
            position: "absolute",
            left: cx - Rs,
            top: cy - Rs,
            width: 2 * Rs,
            height: 2 * Rs,
            borderRadius: "50%",
            background: "radial-gradient(ellipse 24% 13% at 29% 20%, rgba(255,236,236,0.09), rgba(255,236,236,0) 100%), radial-gradient(circle at 30% 27%, #2b0c0f 0%, #160608 32%, #0a0304 60%, #040102 100%)",
            boxShadow: `inset 0 0 ${34 * u}px rgba(255,60,60,0.10), 0 0 ${70 * u}px rgba(120,8,14,0.22)`,
          }}
        />
        <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
          {/* a darker ring for the tiles, and two grey light reflections */}
          {band("tr", -100, 80, () => -13.5, 4.6, (lt) => `rgba(70,64,72,${(0.26 * Math.max(0, lt)).toFixed(3)})`, 2)}
          {band("up", -75, 25, () => 31, 0.7, (lt) => `rgba(205,205,215,${(0.05 + 0.2 * Math.max(0, lt)).toFixed(3)})`, 2)}
          {band("dn", -85, -4, () => -24, 0.8, (lt) => `rgba(195,195,205,${(0.06 + 0.3 * Math.max(0, lt)).toFixed(3)})`, 2)}
          {/* the red ring and its shine */}
          {band("ring", -130, ringEnd, ringPhi, 2.45, red, 1.5, (l) => Math.min(1, 0.25 + (ringEnd - l) / 4))}
          {ringTop.length > 1 && <polyline points={ringTop.join(" ")} fill="none" stroke="rgba(255,195,185,0.8)" strokeWidth={2.2 * u} strokeLinecap="round" />}
        </svg>
        <div style={{ position: "absolute", inset: 0, perspective: `${P.toFixed(2)}px`, perspectiveOrigin: `${cx.toFixed(2)}px ${cy.toFixed(2)}px` }}>
          <div style={{ position: "absolute", left: cx, top: cy, width: 0, height: 0, transformStyle: "preserve-3d", transform: `rotateY(${spin.toFixed(3)}deg)` }}>{tiles}</div>
        </div>
        <div style={{ position: "absolute", inset: 0, perspective: `${Pb.toFixed(2)}px`, perspectiveOrigin: `${bx.toFixed(2)}px ${by.toFixed(2)}px` }}>
          <div style={{ position: "absolute", left: bx, top: by, width: 0, height: 0, transformStyle: "preserve-3d", transform: `rotateY(${turn.toFixed(3)}deg)` }}>{strips}</div>
        </div>
      </AbsoluteFill>
      {flashOn > 0 && <AbsoluteFill style={{ background: "#ffffff", opacity: flashOn }} />}
      <SfxCues cues={cues} sfx={sfx} sfxVolume={sfxVolume} boost={3.0} />
    </AbsoluteFill>
  );
};

export const SocialBadge = withFonts(SocialBadgeInner, ["serif", "display"]);
