import React from "react";
import { AbsoluteFill, CalculateMetadataFunction, interpolate, random, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { Cue, SfxCues } from "../sfx";
import { caps, clamp, fadeOut, fitSize, inkOn } from "../components/kit";
import { DEFAULT_ACCENT } from "../theme";
import { langOf, lineFor, trackFor, withFonts } from "../lang";

export type BoldPunchProps = {
  words: string[]; // one word (or 2-3 short words) per beat; Bangla or English
  beatMs?: number; // time per word (default 420)
  colors?: string[]; // background of each beat, cycled
  blocks?: boolean; // true: full-screen colour blocks; false: words only on a dark (or transparent) background
  uppercase?: boolean; // English only
  shake?: number; // 0 = none, 1 = default
  seed?: number;
  transparent?: boolean;
  sfx?: boolean; // sound effects (default on)
  sfxVolume?: number;
};

const HOLD_FRAMES = 24;

export const boldPunchSeconds = (props: Partial<BoldPunchProps>) => {
  const beats = Math.max(1, props.words?.length ?? 1);
  return (beats * (props.beatMs ?? 420)) / 1000 + HOLD_FRAMES / 30;
};

export const calculateBoldPunchMetadata: CalculateMetadataFunction<BoldPunchProps> = ({ props }) => ({
  durationInFrames: Math.max(1, Math.ceil(boldPunchSeconds(props) * 30)),
});

// Promo-style punches: each word slams in on its own colour block with a flash and a short camera shake.
const BoldPunchInner: React.FC<BoldPunchProps> = ({
  words,
  beatMs = 420,
  colors = [DEFAULT_ACCENT, "#ffffff", "#0b0b0b"],
  blocks = true,
  uppercase = true,
  shake = 1,
  seed = 1,
  transparent = false,
  sfx = true,
  sfxVolume = 0.6,
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height, durationInFrames } = useVideoConfig();
  const u = Math.min(width, height);
  const beat = (beatMs / 1000) * fps;
  const i = Math.min(words.length - 1, Math.max(0, Math.floor(frame / beat)));
  const local = frame - i * beat;
  const L = langOf(...words);
  const word = caps(words[i] ?? "", uppercase);
  const bg = colors[i % colors.length];
  const fullBlock = blocks && !transparent;
  const ink = fullBlock ? inkOn(bg) : blocks ? inkOn(bg) : "#ffffff";

  const slam = spring({ frame: local, fps, config: { damping: 13, stiffness: 420, mass: 0.6 } });
  const scale = interpolate(slam, [0, 1], [2.3, 1]);
  const flash = interpolate(local, [0, 1, 5], [0, 0.35, 0], clamp);
  const amp = shake * u * 0.012 * interpolate(local, [1, 9], [1, 0], clamp);
  const dx = (random(`px-${seed}-${frame}`) - 0.5) * 2 * amp;
  const dy = (random(`py-${seed}-${frame}`) - 0.5) * 2 * amp;
  const size = fitSize(word, width * 0.84, u * 0.08, u * (height > width ? 0.3 : 0.36), uppercase, L.display, 900);
  // the block behind the word wipes in from alternating sides
  const wipe = interpolate(local, [0, 4], [0, 100], clamp);
  const fromLeft = i % 2 === 0;

  // sound: a punch on every word, a heavier impact on the first and last
  const cues: Cue[] = words.map((_, k) => ({ at: k * beat - 1, file: k === 0 || k === words.length - 1 ? "impact" : `punch-${(k % 4) + 1}`, v: 0.55 }));

  return (
    <AbsoluteFill style={{ backgroundColor: transparent ? undefined : fullBlock ? colors[(i + colors.length - 1) % colors.length] : "#060806", overflow: "hidden" }}>
      {fullBlock && (
        <AbsoluteFill
          style={{
            backgroundColor: bg,
            clipPath: i === 0 && local < 0 ? "none" : fromLeft ? `inset(0 ${100 - wipe}% 0 0)` : `inset(0 0 0 ${100 - wipe}%)`,
          }}
        />
      )}
      <AbsoluteFill
        style={{
          justifyContent: "center",
          alignItems: "center",
          transform: `translate(${dx}px, ${dy}px)`,
          opacity: fadeOut(frame, durationInFrames, 8),
        }}
      >
        <div
          style={{
            fontFamily: L.display,
            fontWeight: 900,
            fontSize: size,
            lineHeight: lineFor(L, 1),
            letterSpacing: trackFor(L, "-0.02em"),
            direction: L.dir,
            whiteSpace: "pre",
            color: ink,
            padding: !fullBlock && blocks ? `${size * 0.12}px ${size * 0.28}px` : 0,
            backgroundColor: !fullBlock && blocks ? bg : undefined,
            transform: `scale(${scale})`,
            filter: `blur(${Math.max(0, (scale - 1) * 6)}px)`,
            textShadow: !blocks ? `0 0 ${size * 0.25}px ${DEFAULT_ACCENT}55` : undefined,
          }}
        >
          {word}
        </div>
      </AbsoluteFill>
      <AbsoluteFill style={{ backgroundColor: "#ffffff", opacity: transparent ? 0 : flash, pointerEvents: "none" }} />
      <SfxCues cues={cues} sfx={sfx} sfxVolume={sfxVolume} boost={1.18} />
    </AbsoluteFill>
  );
};

export const BoldPunch = withFonts(BoldPunchInner, ["display"]);
