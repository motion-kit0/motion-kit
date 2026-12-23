import React from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { Cue, SfxCues } from "../sfx";
import { Background } from "../components/Background";
import { caps, clamp, fitSize } from "../components/kit";
import { DEFAULT_ACCENT } from "../theme";
import { Lang, langOf, lineFor, measureEm, splitWords, trackFor, withFonts } from "../lang";

export type KineticStackProps = {
  text: string; // "\n" = new line; without "\n" it is split into lines of 1-2 words. Bangla or English
  accent?: string;
  uppercase?: boolean; // English only
  tilt?: number; // degrees the whole stack leans (default -4)
  transparent?: boolean;
  sfx?: boolean; // sound effects (default on)
  sfxVolume?: number;
};

// Split into short lines when the user gave none: 1-2 words each, short words paired.
const autoLines = (text: string, L: Lang) => {
  const words = splitWords(text, L);
  const sep = L.spaceless ? "" : " ";
  const lines: string[] = [];
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const next = words[i + 1];
    // pair short words (measured, so it works the same in every script)
    if (next && measureEm(`${w}${sep}${next}`, L.display, 900) <= 4.4) {
      lines.push(`${w}${sep}${next}`);
      i++;
    } else lines.push(w);
  }
  return lines;
};

const EXIT = 14;

// Kinetic typography: every line is sized to the same width, so the block reads as one justified stack.
// Lines whip in from alternating sides, the stack drifts and leans, then the lines whip out the other way.
const KineticStackInner: React.FC<KineticStackProps> = ({
  text,
  accent = DEFAULT_ACCENT,
  uppercase = true,
  tilt = -4,
  transparent = false,
  sfx = true,
  sfxVolume = 0.6,
}) => {
  const frame = useCurrentFrame();
  const { width, height, durationInFrames } = useVideoConfig();
  const u = Math.min(width, height);
  const L = langOf(text);
  const raw = text.includes("\n") ? text.split("\n").filter((l) => l.trim()) : autoLines(text, L);
  const lines = raw.map((l) => caps(l.trim(), uppercase));
  const target = Math.min(width * 0.78, height * 0.62);
  const sizes = lines.map((l) => fitSize(l, target, u * 0.06, u * 0.3, false, L.display, 900));
  const lh = lineFor(L, 0.98);
  const totalH = sizes.reduce((a, s) => a + s * lh, 0);
  const squeeze = Math.min(1, (height * 0.78) / totalH); // keep the stack inside the frame
  const exitStart = durationInFrames - EXIT;

  const drift = interpolate(frame, [0, durationInFrames], [1, 1.06]);
  const lean = interpolate(frame, [0, 24], [tilt * 2.2, tilt], { ...clamp, easing: Easing.out(Easing.cubic) });

  // sound: a pass-by whoosh for each line rushing in, a thud as the stack locks, a whoosh out
  const cues: Cue[] = lines.map((_, i) => ({ at: 2 + i * 4, file: `passby-${(i % 3) + 1}`, v: 0.42 }));
  cues.push({ at: 15 + (lines.length - 1) * 4, file: "thud", v: 0.42 }, { at: exitStart, file: "whoosh-out", v: 0.45 });

  return (
    <AbsoluteFill>
      {!transparent && <Background accent={accent} glow="center" />}
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", overflow: "hidden" }}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", transform: `rotate(${lean}deg) scale(${drift * squeeze})` }}>
          {lines.map((line, i) => {
            const dir = i % 2 === 0 ? -1 : 1;
            const inP = interpolate(frame, [3 + i * 4, 15 + i * 4], [0, 1], { ...clamp, easing: Easing.out(Easing.exp) });
            const outP = interpolate(frame, [exitStart + i * 2, exitStart + i * 2 + 10], [0, 1], { ...clamp, easing: Easing.in(Easing.cubic) });
            const x = (1 - inP) * dir * width * 0.9 - outP * dir * width * 0.9;
            const speed = Math.abs(1 - inP) + outP;
            const style = i % 3; // 0 solid white, 1 accent, 2 outline
            return (
              <div
                key={i}
                style={{
                  fontFamily: L.display,
                  fontWeight: 900,
                  fontSize: sizes[i],
                  lineHeight: lh,
                  letterSpacing: trackFor(L, "-0.01em"),
                  direction: L.dir,
                  whiteSpace: "pre",
                  // outline: dark fill painted over a double-width stroke hides the font's inner overlaps
                  color: style === 0 ? "#ffffff" : style === 1 ? accent : "#060806",
                  WebkitTextStroke: style === 2 ? `${Math.max(4, sizes[i] * 0.05)}px #ffffff` : undefined,
                  paintOrder: "stroke fill",
                  transform: `translateX(${x}px) skewX(${dir * speed * -18}deg)`,
                  filter: speed > 0.02 ? `blur(${Math.min(12, speed * 14)}px)` : undefined,
                  textShadow: style === 1 ? `0 0 ${sizes[i] * 0.25}px ${accent}55` : undefined,
                }}
              >
                {line}
              </div>
            );
          })}
        </div>
      </AbsoluteFill>
      <SfxCues cues={cues} sfx={sfx} sfxVolume={sfxVolume} boost={2.25} />
    </AbsoluteFill>
  );
};

export const KineticStack = withFonts(KineticStackInner, ["display"]);
