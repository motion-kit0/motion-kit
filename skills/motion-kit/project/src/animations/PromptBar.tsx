import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { Cue, SfxCues } from "../sfx";
import { Background } from "../components/Background";
import { DEFAULT_ACCENT } from "../theme";
import { graphemes, langOf, withFonts } from "../lang";

export type PromptBarProps = {
  prompt: string;
  buttonLabel?: string;
  accent?: string;
  transparent?: boolean;
  sfx?: boolean; // sound effects (default on)
  sfxVolume?: number;
};

const TYPE_START = 18;
const FRAMES_PER_CHAR = 1.3;

// A glowing AI prompt box: it pops in, types the prompt, then the button appears and gets clicked.
const PromptBarInner: React.FC<PromptBarProps> = ({
  prompt,
  buttonLabel = "Generate",
  accent = DEFAULT_ACCENT,
  transparent = false,
  sfx = true,
  sfxVolume = 0.6,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const L = langOf(prompt, buttonLabel);
  const chars = graphemes(prompt); // typed as a growing string, so joined scripts keep their joins

  const boxIn = spring({ frame, fps, config: { damping: 14, mass: 0.7 } });
  const typed = Math.max(0, Math.min(chars.length, Math.floor((frame - TYPE_START) / FRAMES_PER_CHAR)));
  const typeEnd = TYPE_START + chars.length * FRAMES_PER_CHAR;
  const typing = frame >= TYPE_START && typed < chars.length;
  const cursorOn = typing || Math.floor(frame / 8) % 2 === 0;

  const btnIn = spring({ frame: frame - typeEnd - 4, fps, config: { damping: 11 } });
  const clickAt = typeEnd + 20;
  const press = interpolate(frame, [clickAt, clickAt + 3, clickAt + 9], [1, 0.9, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const ring = interpolate(frame, [clickAt, clickAt + 18], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  const out = interpolate(frame, [durationInFrames - 12, durationInFrames], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const angle = frame * 5;

  // sound: the box pops in, a key click every couple of letters, the button pops, then the click and a ping
  const cues: Cue[] = [{ at: 0, file: "pop", v: 0.4 }];
  for (let k = 0; k < chars.length; k += 2) if (chars[k].trim()) cues.push({ at: TYPE_START + k * FRAMES_PER_CHAR, file: `key-${(k / 2) % 4 + 1}`, v: 0.42 });
  cues.push({ at: typeEnd + 4, file: "pop", v: 0.3 }, { at: clickAt, file: "click", v: 0.6 }, { at: clickAt + 3, file: "notify", v: 0.32 });

  return (
    <AbsoluteFill>
      {!transparent && <Background accent={accent} glow="sweep" />}
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", opacity: out }}>
        <div
          style={{
            transform: `scale(${0.8 + boxIn * 0.2})`,
            opacity: boxIn,
            padding: 3,
            borderRadius: 80,
            background: `conic-gradient(from ${angle}deg, ${accent}22, ${accent} 12%, ${accent}22 30%, ${accent}22 60%, #ffffff 70%, ${accent}22 82%)`,
            boxShadow: `0 0 60px ${accent}55, 0 0 140px ${accent}22`,
          }}
        >
          <div
            style={{
              width: 1300,
              height: 130,
              borderRadius: 78,
              background: "rgba(10,16,10,0.92)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: L.rtl ? "0 56px 0 22px" : "0 22px 0 56px",
              boxSizing: "border-box",
              fontFamily: L.sans,
              direction: L.dir,
            }}
          >
            <div style={{ color: "#f2f7ee", fontSize: 46, fontWeight: 400, whiteSpace: "pre" }}>
              {chars.slice(0, typed).join("")}
              <span style={{ color: accent, opacity: cursorOn ? 1 : 0, marginInlineStart: 2 }}>|</span>
            </div>
            <div style={{ position: "relative", transform: `scale(${btnIn * press})` }}>
              <div
                style={{
                  position: "absolute",
                  inset: -ring * 30,
                  borderRadius: 60,
                  border: `3px solid ${accent}`,
                  opacity: ring > 0 ? 1 - ring : 0,
                }}
              />
              <div
                style={{
                  background: accent,
                  color: "#0a1405",
                  fontSize: 38,
                  fontWeight: 800,
                  borderRadius: 56,
                  padding: "22px 44px",
                  boxShadow: `0 0 30px ${accent}88`,
                }}
              >
                {buttonLabel}
              </div>
            </div>
          </div>
        </div>
      </AbsoluteFill>
      <SfxCues cues={cues} sfx={sfx} sfxVolume={sfxVolume} boost={2.2} />
    </AbsoluteFill>
  );
};

export const PromptBar = withFonts(PromptBarInner, ["sans"]);
