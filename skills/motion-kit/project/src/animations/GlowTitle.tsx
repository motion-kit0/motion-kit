import React from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { Cue, SfxCues } from "../sfx";
import { Background } from "../components/Background";
import { DEFAULT_ACCENT } from "../theme";
import { PUNCT_ALL, italicOk, langOf, lineFor, splitWords, trackFor, withFonts, wordGap } from "../lang";

export type GlowTitleProps = {
  title: string;
  emphasis?: string; // word in the title shown italic in the accent colour
  subtitle?: string;
  accent?: string;
  transparent?: boolean;
  sfx?: boolean; // sound effects (default on)
  sfxVolume?: number;
};

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

// A bold title rises out of blur behind a light flash, then a subtitle fades in below.
const GlowTitleInner: React.FC<GlowTitleProps> = ({
  title,
  emphasis,
  subtitle,
  accent = DEFAULT_ACCENT,
  transparent = false,
  sfx = true,
  sfxVolume = 0.6,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames, width } = useVideoConfig();
  const L = langOf(title, subtitle);
  const words = splitWords(title, L);

  const flash = interpolate(frame, [6, 16, 40], [0, 1, 0.25], clamp);
  const streak = interpolate(frame, [6, 18, 45], [0.2, 1.4, 1], { ...clamp, easing: Easing.out(Easing.quad) });
  const sub = interpolate(frame, [26, 40], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const out = interpolate(frame, [durationInFrames - 12, durationInFrames], [1, 0], clamp);

  // sound: a short riser into the flash, a cinematic hit on the flash, a shimmer with the subtitle
  const cues: Cue[] = [{ at: 0, file: "riser", v: 0.32 }, { at: 17, file: "impact", v: 0.5 }];
  if (subtitle) cues.push({ at: 26, file: "shimmer", v: 0.25 });

  return (
    <AbsoluteFill>
      {!transparent && <Background accent={accent} grid glow="corner" />}
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", opacity: out }}>
        {/* light flash + horizontal streak */}
        <div
          style={{
            position: "absolute",
            width: 900,
            height: 900,
            borderRadius: "50%",
            background: "radial-gradient(circle, rgba(255,255,255,0.85) 0%, rgba(255,255,255,0.15) 18%, transparent 45%)",
            opacity: flash,
          }}
        />
        <div
          style={{
            position: "absolute",
            width: 1400,
            height: 14,
            borderRadius: "50%",
            background: `radial-gradient(ellipse, #ffffff 0%, ${accent}99 40%, transparent 70%)`,
            transform: `scaleX(${streak})`,
            opacity: flash,
            filter: "blur(2px)",
          }}
        />
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 18, fontFamily: L.sans, direction: L.dir }}>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "center",
              maxWidth: width * 0.9,
              columnGap: wordGap(L, 30),
              fontSize: 112,
              fontWeight: 800,
              lineHeight: lineFor(L, 1.15),
              letterSpacing: trackFor(L, -3),
            }}
          >
            {words.map((w, i) => {
              const local = frame - 8 - i * 4;
              const p = interpolate(local, [0, 16], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
              const isEm = emphasis && w.replace(PUNCT_ALL, "") === emphasis.replace(PUNCT_ALL, "");
              return (
                <span
                  key={i}
                  style={{
                    display: "inline-block",
                    opacity: p,
                    transform: `translateY(${(1 - p) * 50}px)`,
                    filter: `blur(${(1 - p) * 14}px)`,
                    color: isEm ? accent : "#ffffff",
                    fontStyle: isEm && italicOk(L) ? "italic" : "normal",
                    textShadow: `0 0 40px ${accent}55`,
                  }}
                >
                  {w}
                </span>
              );
            })}
          </div>
          {subtitle && (
            <div
              style={{
                fontSize: 40,
                fontWeight: 600,
                color: accent,
                opacity: sub * 0.9,
                transform: `translateY(${(1 - sub) * 20}px)`,
                letterSpacing: trackFor(L, 1),
              }}
            >
              {subtitle}
            </div>
          )}
        </div>
      </AbsoluteFill>
      <SfxCues cues={cues} sfx={sfx} sfxVolume={sfxVolume} boost={1.6} />
    </AbsoluteFill>
  );
};

export const GlowTitle = withFonts(GlowTitleInner, ["sans"]);
