import React from "react";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { Cue, SfxCues } from "../sfx";
import { Background } from "../components/Background";
import { clamp, fadeOut, fitSize, widest } from "../components/kit";
import { DEFAULT_ACCENT } from "../theme";
import { PUNCT_ALL, langOf, letterUnits, lineFor, splitWords, withFonts, wordGap } from "../lang";

export type RevealEffect = "blur" | "rise" | "slide" | "zoom" | "mask" | "type" | "wave";

export type TextRevealProps = {
  text: string; // "\n" = new line; Bangla or English
  effect?: RevealEffect;
  by?: "word" | "letter"; // animate whole words or each letter (Bangla conjuncts stay whole)
  emphasis?: string; // one word shown in the accent colour
  subtitle?: string;
  accent?: string;
  fontSize?: number;
  transparent?: boolean;
  sfx?: boolean; // sound effects (default on)
  sfxVolume?: number;
};

const PUNCT = PUNCT_ALL;

// One title, seven ways to bring it in. The same text and effect always render the same.
const TextRevealInner: React.FC<TextRevealProps> = ({
  text,
  effect = "blur",
  by = "word",
  emphasis,
  subtitle,
  accent = DEFAULT_ACCENT,
  fontSize,
  transparent = false,
  sfx = true,
  sfxVolume = 0.6,
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height, durationInFrames } = useVideoConfig();
  const u = Math.min(width, height);
  const lines = text.split("\n").filter((l) => l.trim());
  const L = langOf(text, subtitle);
  const longest = widest(lines, L.display, 800);
  const size = fontSize ?? fitSize(longest, width * 0.76, u * 0.05, u * 0.13, false, L.display, 800);
  const lh = lineFor(L, 1.2);
  const pad = size * (0.08 + (lh - 1.2) * 0.5); // room for tall marks inside the "mask" window
  const emph = emphasis?.replace(PUNCT, "").trim();
  const stagger = by === "letter" ? (effect === "type" ? 2 : 1.4) : effect === "type" ? 5 : 4;
  const dur = effect === "type" ? 1 : 16;

  let index = 0;
  const built = lines.map((line) =>
    splitWords(line, L)
      .map((word) => {
        const units = by === "letter" ? letterUnits(word, L) : [word];
        return { word, units: units.map((g) => ({ g, i: index++ })) };
      }),
  );
  const total = index;
  const lastStart = 6 + (total - 1) * stagger;
  const typed = Math.floor((frame - 6) / stagger) + 1; // units visible so far (type effect)
  const sub = interpolate(frame, [lastStart + 8, lastStart + 22], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });

  const unitStyle = (i: number): React.CSSProperties => {
    const local = frame - 6 - i * stagger;
    const p = interpolate(local, [0, dur], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
    switch (effect) {
      case "blur":
        return { opacity: p, filter: `blur(${(1 - p) * size * 0.18}px)`, transform: `scale(${1.25 - 0.25 * p})` };
      case "rise":
        return { opacity: p, transform: `translateY(${(1 - p) * size * 0.6}px)` };
      case "slide":
        return { opacity: p, transform: `translateX(${(1 - p) * -size * 0.9 * L.side}px) skewX(${(1 - p) * -14 * L.side}deg)` };
      case "zoom": {
        const s = spring({ frame: local, fps, config: { damping: 11, stiffness: 180 } });
        return { opacity: Math.min(1, s * 2), transform: `scale(${s})` };
      }
      case "mask":
        return { transform: `translateY(${(1 - p) * 112}%)` };
      case "type":
        return { opacity: local >= 0 ? 1 : 0 };
      case "wave": {
        const bob = Math.sin((frame - i * 3) / 7) * size * 0.05 * Math.min(1, p);
        return { opacity: p, transform: `translateY(${(1 - p) * size * 0.5 + bob}px)` };
      }
    }
  };

  const cursorOn = effect === "type" && Math.floor(frame / 8) % 2 === 0;

  // sound fits the effect: key clicks for type, pops for zoom, swishes for slide/rise/mask, a breeze for blur/wave
  const cues: Cue[] = [];
  const each = Math.max(1, Math.ceil(total / 10)); // never more than ~10 cues
  for (let i = 0; i < total; i += effect === "type" ? 1 : each) {
    const at = 6 + i * stagger - 1;
    if (effect === "type") cues.push({ at, file: `key-${(i % 4) + 1}`, v: 0.4 });
    else if (effect === "zoom") cues.push({ at, file: `pop-${(i % 4) + 1}`, v: 0.38 });
    else if (effect === "slide" || effect === "rise" || effect === "mask") cues.push({ at, file: `swish-${(i % 3) + 1}`, v: 0.36 });
  }
  if (effect === "blur" || effect === "wave") cues.push({ at: 4, file: "magic", v: 0.38 });
  if (subtitle) cues.push({ at: lastStart + 8, file: "shimmer", v: 0.22 });

  return (
    <AbsoluteFill>
      {!transparent && <Background accent={accent} grid glow="center" />}
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", opacity: fadeOut(frame, durationInFrames) }}>
        <div style={{ textAlign: "center", padding: `0 ${width * 0.07}px`, direction: L.dir }}>
          {built.map((words, li) => (
            <div
              key={li}
              style={{
                display: "flex",
                flexWrap: "wrap",
                justifyContent: "center",
                columnGap: wordGap(L, size * 0.28),
                fontFamily: L.display,
                fontWeight: 800,
                fontSize: size,
                lineHeight: lh,
                color: "#fff",
              }}
            >
              {words.map(({ word, units }, wi) => {
                const isEmph = emph && word.replace(PUNCT, "") === emph;
                return (
                  <span
                    key={wi}
                    style={{
                      display: "inline-flex",
                      color: isEmph ? accent : undefined,
                      textShadow: isEmph ? `0 0 ${size * 0.3}px ${accent}66` : `0 ${size * 0.04}px ${size * 0.14}px rgba(0,0,0,0.5)`,
                    }}
                  >
                    {units.map(({ g, i }) => (
                      <span
                        key={i}
                        style={{
                          display: "inline-block",
                          overflow: effect === "mask" ? "hidden" : undefined,
                          verticalAlign: "bottom",
                          paddingTop: effect === "mask" ? pad : 0,
                          paddingBottom: effect === "mask" ? pad : 0,
                          marginTop: effect === "mask" ? -pad : 0,
                          marginBottom: effect === "mask" ? -pad * 0.5 : 0,
                        }}
                      >
                        <span style={{ display: "inline-block", whiteSpace: "pre", ...unitStyle(i) }}>{g}</span>
                      </span>
                    ))}
                    {effect === "type" && units[units.length - 1].i === Math.min(typed, total) - 1 && (
                      <span
                        style={{
                          display: "inline-block",
                          width: size * 0.07,
                          height: size * 0.95,
                          marginInlineStart: size * 0.06,
                          alignSelf: "center",
                          backgroundColor: accent,
                          opacity: cursorOn || typed < total ? 1 : 0,
                        }}
                      />
                    )}
                  </span>
                );
              })}
            </div>
          ))}
          {subtitle && (
            <div
              style={{
                marginTop: size * 0.35,
                fontFamily: L.sans,
                fontWeight: 600,
                fontSize: size * 0.32,
                lineHeight: lineFor(L, 1.2),
                color: "rgba(255,255,255,0.85)",
                opacity: sub,
                transform: `translateY(${(1 - sub) * size * 0.2}px)`,
              }}
            >
              {subtitle}
            </div>
          )}
        </div>
      </AbsoluteFill>
      <SfxCues cues={cues} sfx={sfx} sfxVolume={sfxVolume} boost={1.9 * (({ mask: 0.87, rise: 0.87, slide: 0.87, blur: 1.7, wave: 1.7, zoom: 0.86, type: 1.2 } as Record<string, number>)[effect] ?? 1)} />
    </AbsoluteFill>
  );
};

export const TextReveal = withFonts(TextRevealInner, ["display", "sans"]);
