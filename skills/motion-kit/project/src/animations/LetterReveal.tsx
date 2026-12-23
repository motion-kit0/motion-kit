import React from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { Cue, SfxCues } from "../sfx";
import { Background } from "../components/Background";
import { DEFAULT_ACCENT } from "../theme";
import { langOf, lineUnits, measureEm, withFonts } from "../lang";

export type LetterRevealProps = {
  text: string;
  accent?: string;
  transparent?: boolean;
  sfx?: boolean; // sound effects (default on)
  sfxVolume?: number;
  fontSize?: number;
};

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

// Each character sharpens out of a blur in reading order. Conjuncts never break, Arabic letters stay joined,
// right-to-left scripts run right to left, Urdu reveals word by word.
const LetterRevealInner: React.FC<LetterRevealProps> = ({
  text,
  accent = DEFAULT_ACCENT,
  transparent = false,
  sfx = true,
  sfxVolume = 0.6,
  fontSize: wanted = 104,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames, width } = useVideoConfig();
  const L = langOf(text);
  // a long line shrinks to fit the frame instead of running off the sides
  const fontSize = Math.min(wanted, (width * 0.88) / Math.max(0.1, ...text.split("\n").map((l) => measureEm(l, L.sans, 700))));
  const chars = lineUnits(text, L);
  const out = interpolate(frame, [durationInFrames - 12, durationInFrames], [1, 0], clamp);

  // sound: a soft magic breeze while the letters clear, a shimmer at the end
  const cues: Cue[] = [{ at: 2, file: "magic", v: 0.4 }, { at: 4 + chars.length * 1.6 + 6, file: "shimmer", v: 0.22 }];

  return (
    <AbsoluteFill>
      {!transparent && <Background accent={accent} grid glow="corner" />}
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", opacity: out }}>
        <div style={{ fontFamily: L.sans, direction: L.dir, fontSize, fontWeight: 700, color: "#fff", whiteSpace: "pre", textShadow: `0 0 30px ${accent}44` }}>
          {chars.map((c, i) => {
            const local = frame - 4 - i * 1.6;
            const p = interpolate(local, [0, 14], [0, 1], { ...clamp, easing: Easing.out(Easing.quad) });
            return (
              <span
                key={i}
                style={{
                  display: "inline-block",
                  opacity: p,
                  filter: `blur(${(1 - p) * 16}px)`,
                  transform: `scale(${1.35 - p * 0.35})`,
                }}
              >
                {c}
              </span>
            );
          })}
        </div>
      </AbsoluteFill>
      <SfxCues cues={cues} sfx={sfx} sfxVolume={sfxVolume} boost={3.1} />
    </AbsoluteFill>
  );
};

export const LetterReveal = withFonts(LetterRevealInner, ["sans"]);
