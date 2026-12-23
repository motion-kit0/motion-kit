import React from "react";
import { Html5Audio, Sequence, staticFile, useVideoConfig } from "remotion";

// Shared sound-effect player. Every animation lists its cues (frame, sound name, volume) and this plays
// them from public/sfx/<name>.wav. Where each sound comes from is listed in public/sfx/SOURCES.txt;
// public/sfx/own keeps the base set we synthesized ourselves.

export type Cue = { at: number; file: string; v: number };

export type SfxProps = { sfx?: boolean; sfxVolume?: number };

export const SfxCues: React.FC<{ cues: Cue[]; sfx?: boolean; sfxVolume?: number; boost?: number }> = ({ cues, sfx = true, sfxVolume = 0.6, boost = 1.9 }) => {
  const { durationInFrames: N, fps } = useVideoConfig();
  if (!sfx) return null;
  return (
    <>
      {cues.map((c, i) => {
        const at = Math.round(c.at);
        if (at < 0 || at >= N) return null;
        return (
          <Sequence key={`sfx${i}`} from={at} durationInFrames={Math.min(Math.round(fps * 3), N - at)} layout="none">
            <Html5Audio src={staticFile(`sfx/${c.file}.wav`)} volume={Math.min(1, c.v * sfxVolume * boost)} />
          </Sequence>
        );
      })}
    </>
  );
};
