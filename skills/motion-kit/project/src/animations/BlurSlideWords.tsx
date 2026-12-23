import React from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { Cue, SfxCues } from "../sfx";
import { Background } from "../components/Background";
import { DEFAULT_ACCENT } from "../theme";
import { langOf, measureEm, trackFor, withFonts, wordGap } from "../lang";

export type BlurSlideWordsProps = {
  words: string[];
  accent?: string;
  transparent?: boolean;
  sfx?: boolean; // sound effects (default on)
  sfxVolume?: number;
  fontSize?: number;
};

const STAGGER = 9; // frames between words
const TRAVEL = 16; // frames a word takes to land
const DISTANCE = 170; // px a word slides

const progressAt = (f: number) =>
  interpolate(f, [0, TRAVEL], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

// Words fly in from the left with a directional motion-blur trail, one after another.
const BlurSlideWordsInner: React.FC<BlurSlideWordsProps> = ({
  words,
  accent = DEFAULT_ACCENT,
  transparent = false,
  sfx = true,
  sfxVolume = 0.6,
  fontSize: wanted = 120,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames, width } = useVideoConfig();
  const L = langOf(...words); // right-to-left scripts come in from the right
  // long lines (Tamil, German…) shrink to fit the frame instead of running off the sides
  const fontSize = Math.min(wanted, (width * 0.88) / Math.max(0.1, measureEm(words.join(" "), L.sans, 800) + Math.max(0, words.length - 1) * 0.28));
  const out = interpolate(frame, [durationInFrames - 12, durationInFrames], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // sound: a quick swish as each word flies in, a soft shimmer when the last one lands
  const cues: Cue[] = words.map((_, i) => ({ at: i * STAGGER - 1, file: `swish-${(i % 3) + 1}`, v: 0.5 }));
  cues.push({ at: (words.length - 1) * STAGGER + TRAVEL - 6, file: "shimmer", v: 0.28 });

  return (
    <AbsoluteFill>
      {!transparent && <Background accent={accent} glow="corner" />}
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", opacity: out }}>
        <div style={{ display: "flex", direction: L.dir, gap: wordGap(L, fontSize * 0.28), fontFamily: L.sans, fontWeight: 800, fontSize, letterSpacing: trackFor(L, -fontSize * 0.03) }}>
          {words.map((word, i) => {
            const local = frame - i * STAGGER;
            const p = progressAt(local);
            const velocity = (progressAt(local + 1) - p) * DISTANCE; // px per frame
            const x = (1 - p) * -DISTANCE * L.side;
            const appear = interpolate(local, [0, 5], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
            const isLast = i === words.length - 1;
            const settledColor = isLast ? "#ffffff" : "rgba(255,255,255,0.55)";
            const ghostStrength = Math.min(1, velocity / 12);

            return (
              <span key={i} style={{ position: "relative", display: "inline-block", transform: `translateX(${x}px)`, opacity: appear }}>
                {[1, 2, 3, 4, 5].map((k) => (
                  <span
                    key={k}
                    style={{
                      position: "absolute",
                      left: -k * velocity * 0.9 * L.side,
                      top: 0,
                      color: "#fff",
                      opacity: (1 - k / 6) * 0.35 * ghostStrength,
                      filter: `blur(${2 + k}px)`,
                    }}
                  >
                    {word}
                  </span>
                ))}
                <span style={{ position: "relative", color: settledColor, filter: `blur(${(1 - p) * 6}px)` }}>{word}</span>
              </span>
            );
          })}
        </div>
      </AbsoluteFill>
      <SfxCues cues={cues} sfx={sfx} sfxVolume={sfxVolume} boost={2.6} />
    </AbsoluteFill>
  );
};

export const BlurSlideWords = withFonts(BlurSlideWordsInner, ["sans"]);
