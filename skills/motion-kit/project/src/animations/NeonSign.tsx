import React from "react";
import { AbsoluteFill, interpolate, random, useCurrentFrame, useVideoConfig } from "remotion";
import { Cue, SfxCues } from "../sfx";
import { clamp, fadeOut, fitSize, widest } from "../components/kit";
import { BG } from "../theme";
import { langOf, lineFor, trackFor, withFonts } from "../lang";

export type NeonSignProps = {
  text: string; // "\n" = new line; Bangla or English
  subtitle?: string;
  color?: string; // tube colour
  frame?: boolean; // neon outline box that draws itself first
  flicker?: boolean; // tube flickers on like a real sign
  fontSize?: number;
  seed?: number;
  transparent?: boolean;
  sfx?: boolean; // sound effects (default on)
  sfxVolume?: number;
};

const glow = (c: string, s: number, level: number) =>
  level <= 0.05
    ? "none"
    : [
        `0 0 ${s * 0.02}px rgba(255,255,255,${0.9 * level})`,
        `0 0 ${s * 0.06}px ${c}`,
        `0 0 ${s * 0.14}px ${c}`,
        `0 0 ${s * 0.3}px ${c}`,
        `0 0 ${s * 0.55}px ${c}aa`,
      ].join(", ");

// A neon sign: the outline tube draws itself, then the lettering flickers on and keeps a soft hum.
const NeonSignInner: React.FC<NeonSignProps> = ({
  text,
  subtitle,
  color = "#3cf2ff",
  frame: withFrame = true,
  flicker = true,
  fontSize,
  seed = 1,
  transparent = false,
  sfx = true,
  sfxVolume = 0.6,
}) => {
  const f = useCurrentFrame();
  const { width, height, durationInFrames } = useVideoConfig();
  const u = Math.min(width, height);
  const lines = text.split("\n").filter((l) => l.trim());
  const L = langOf(text, subtitle);
  const longest = widest(lines, L.display, 800);
  const size = fontSize ?? fitSize(longest, width * 0.66, u * 0.06, u * 0.16, false, L.display, 800);

  const draw = withFrame ? interpolate(f, [2, 22], [0, 1], clamp) : 1;
  const on0 = withFrame ? 16 : 4; // frame the lettering starts to switch on
  // flicker: random on/off for ~20 frames, then steady with a faint hum
  const level = (() => {
    if (f < on0) return 0;
    const t = f - on0;
    const hum = 0.93 + 0.07 * Math.sin(f * 0.9) * Math.sin(f * 0.37);
    if (!flicker || t > 20) return hum;
    const chance = 0.25 + t / 26;
    return random(`neon-${seed}-${f}`) < chance ? hum : 0.08;
  })();
  const boxLevel = withFrame ? Math.min(1, draw * 1.2) : 0;
  const sub = interpolate(f, [on0 + 22, on0 + 36], [0, 1], clamp);
  const tube = Math.max(3, size * 0.045);

  // sound: electric crackle while the frame draws, a zap on every flicker, then a low hum
  const cues: Cue[] = [];
  if (withFrame) cues.push({ at: 2, file: "zap", v: 0.3 });
  let wasOn = false;
  for (let t = on0; t <= on0 + 20; t++) {
    const on = !flicker || random(`neon-${seed}-${t}`) < 0.25 + (t - on0) / 26;
    if (on && !wasOn) cues.push({ at: t, file: "zap", v: 0.32 });
    wasOn = on;
    if (!flicker) break;
  }
  cues.push({ at: on0 + 18, file: "hum", v: 0.3 });

  return (
    <AbsoluteFill style={{ backgroundColor: transparent ? undefined : BG }}>
      {!transparent && (
        <AbsoluteFill
          style={{
            background: `radial-gradient(ellipse 50% 40% at 50% 50%, ${color}${level > 0.5 ? "30" : "10"} 0%, transparent 70%),
              repeating-linear-gradient(90deg, rgba(255,255,255,0.025) 0 2px, transparent 2px ${u * 0.09}px)`,
          }}
        />
      )}
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", opacity: fadeOut(f, durationInFrames) }}>
        <div style={{ position: "relative", padding: withFrame ? `${size * 0.42}px ${size * 0.7}px` : 0, textAlign: "center", direction: L.dir }}>
          {withFrame && (
            <svg style={{ position: "absolute", inset: 0, width: "100%", height: "100%", overflow: "visible" }}>
              <rect
                x={0}
                y={0}
                width="100%"
                height="100%"
                rx={size * 0.35}
                pathLength={1}
                fill="none"
                stroke={color}
                strokeWidth={tube}
                strokeDasharray={`${draw} 1`}
                strokeLinecap="round"
                style={{ filter: `drop-shadow(0 0 ${size * 0.08}px ${color}) drop-shadow(0 0 ${size * 0.22}px ${color})`, opacity: boxLevel }}
              />
            </svg>
          )}
          {lines.map((line, i) => (
            <div
              key={i}
              style={{
                fontFamily: L.display,
                fontWeight: 800,
                fontSize: size,
                lineHeight: lineFor(L, 1.15),
                whiteSpace: "pre",
                color: level > 0.5 ? "#fdfdff" : `${color}55`,
                textShadow: glow(color, size, level),
              }}
            >
              {line}
            </div>
          ))}
          {subtitle && (
            <div
              style={{
                marginTop: size * 0.25,
                fontFamily: L.sans,
                fontWeight: 600,
                fontSize: size * 0.28,
                lineHeight: lineFor(L, 1.2),
                letterSpacing: trackFor(L, "0.12em"),
                color: "#fff",
                opacity: sub,
                textShadow: glow(color, size * 0.45, sub),
              }}
            >
              {subtitle}
            </div>
          )}
        </div>
      </AbsoluteFill>
      <SfxCues cues={cues} sfx={sfx} sfxVolume={sfxVolume} boost={3.5} />
    </AbsoluteFill>
  );
};

export const NeonSign = withFonts(NeonSignInner, ["display", "sans"]);
