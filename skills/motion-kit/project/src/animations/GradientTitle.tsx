import React from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { Cue, SfxCues } from "../sfx";
import { Background } from "../components/Background";
import { clamp, fadeOut, fitSize, widest } from "../components/kit";
import { DEFAULT_ACCENT } from "../theme";
import { langOf, lineFor, trackFor, withFonts } from "../lang";

export type GradientTitleProps = {
  text: string; // "\n" = new line; Bangla or English
  subtitle?: string;
  colors?: string[]; // gradient stops, 2-4 colours
  align?: "center" | "left";
  fontSize?: number;
  transparent?: boolean;
  sfx?: boolean; // sound effects (default on)
  sfxVolume?: number;
};

// Each line is wiped in left to right through a soft-edged mask; the fill is a slowly moving colour gradient
// and an underline bar sweeps out under the last line.
const GradientTitleInner: React.FC<GradientTitleProps> = ({
  text,
  subtitle,
  colors = [DEFAULT_ACCENT, "#2fd6c3", "#6a7bff"],
  align = "center",
  fontSize,
  transparent = false,
  sfx = true,
  sfxVolume = 0.6,
}) => {
  const frame = useCurrentFrame();
  const { width, height, durationInFrames } = useVideoConfig();
  const u = Math.min(width, height);
  const lines = text.split("\n").filter((l) => l.trim());
  const L = langOf(text, subtitle);
  const longest = widest(lines, L.display, 900);
  const size = fontSize ?? fitSize(longest, width * 0.78, u * 0.06, u * (height > width ? 0.15 : 0.17), false, L.display, 900);
  const lh = lineFor(L, 1.12);
  const stops = [...colors, colors[0]].join(", ");
  const shift = (frame * 1.4) % 200;
  const lastLineEnd = 8 + (lines.length - 1) * 7 + 22;

  const bar = interpolate(frame, [lastLineEnd - 6, lastLineEnd + 14], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const sub = interpolate(frame, [lastLineEnd, lastLineEnd + 16], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });

  // sound: a swish as each line wipes in, a light pass for the underline, a tick for the subtitle
  const cues: Cue[] = lines.map((_, i) => ({ at: 8 + i * 7, file: `swish-${(i % 3) + 1}`, v: 0.42 }));
  cues.push({ at: lastLineEnd - 6, file: "swish-soft", v: 0.3 });
  if (subtitle) cues.push({ at: lastLineEnd + 2, file: "tick", v: 0.2 });

  return (
    <AbsoluteFill>
      {!transparent && <Background accent={colors[0]} glow="sweep" />}
      <AbsoluteFill
        style={{
          justifyContent: "center",
          alignItems: align === "left" ? "flex-start" : "center",
          padding: `0 ${width * 0.08}px`,
          opacity: fadeOut(frame, durationInFrames),
          direction: L.dir,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", alignItems: align === "left" ? "flex-start" : "center" }}>
          {lines.map((line, i) => {
            const start = 8 + i * 7;
            const p = interpolate(frame, [start, start + 22], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
            const edge = -15 + p * 130; // mask edge in %, soft over 15%
            const mask = `linear-gradient(${L.rtl ? 270 : 90}deg, black ${edge - 15}%, transparent ${edge}%)`;
            return (
              <div
                key={i}
                style={{
                  fontFamily: L.display,
                  fontWeight: 900,
                  fontSize: size,
                  lineHeight: lh,
                  whiteSpace: "pre",
                  // the gradient is painted only inside the box, so tall marks need room
                  paddingTop: size * (lh - 1.12) * 0.25,
                  paddingBottom: size * (0.06 + (lh - 1.12) * 0.25),
                  backgroundImage: `linear-gradient(100deg, ${stops})`,
                  backgroundSize: "200% 100%",
                  backgroundPosition: `${shift}% 50%`,
                  WebkitBackgroundClip: "text",
                  backgroundClip: "text",
                  color: "transparent",
                  maskImage: mask,
                  WebkitMaskImage: mask,
                  transform: `translateX(${(1 - p) * -size * 0.25 * L.side}px)`,
                  filter: `drop-shadow(0 ${size * 0.04}px ${size * 0.12}px rgba(0,0,0,0.45))`,
                }}
              >
                {line}
              </div>
            );
          })}
          <div
            style={{
              height: Math.max(4, size * 0.07),
              width: `${bar * 38}%`,
              minWidth: 0,
              marginTop: size * 0.12,
              borderRadius: size,
              backgroundImage: `linear-gradient(90deg, ${stops})`,
              alignSelf: align === "left" ? "flex-start" : "center",
            }}
          />
          {subtitle && (
            <div
              style={{
                marginTop: size * 0.3,
                fontFamily: L.sans,
                fontWeight: 600,
                fontSize: size * 0.3,
                lineHeight: lineFor(L, 1.2),
                color: "rgba(255,255,255,0.88)",
                letterSpacing: trackFor(L, `${(1 - sub) * 0.3 + 0.04}em`),
                opacity: sub,
                transform: `translateY(${(1 - sub) * size * 0.15}px)`,
                textAlign: align === "left" ? "start" : "center",
              }}
            >
              {subtitle}
            </div>
          )}
        </div>
      </AbsoluteFill>
      <SfxCues cues={cues} sfx={sfx} sfxVolume={sfxVolume} boost={2.3} />
    </AbsoluteFill>
  );
};

export const GradientTitle = withFonts(GradientTitleInner, ["display", "sans"]);
