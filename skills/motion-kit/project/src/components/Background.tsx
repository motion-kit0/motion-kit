import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { BG } from "../theme";

type Props = { accent: string; grid?: boolean; glow?: "corner" | "sweep" | "center" };

// Dark backdrop with a slowly drifting accent glow and an optional fading grid.
export const Background: React.FC<Props> = ({ accent, grid = false, glow = "corner" }) => {
  const frame = useCurrentFrame();
  const t = frame / 30;

  const pos = {
    corner: { x: 78 + Math.sin(t * 0.6) * 6, y: 22 + Math.cos(t * 0.5) * 6 },
    sweep: { x: 30 + t * 6, y: 70 - t * 4 },
    center: { x: 50, y: 50 + Math.sin(t) * 3 },
  }[glow];

  const gridOpacity = interpolate(frame, [0, 20], [0, 1], { extrapolateRight: "clamp" });

  return (
    <AbsoluteFill style={{ backgroundColor: BG, overflow: "hidden" }}>
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse 55% 45% at ${pos.x}% ${pos.y}%, ${accent}aa 0%, ${accent}33 35%, transparent 70%)`,
        }}
      />
      {grid && (
        <AbsoluteFill
          style={{
            opacity: gridOpacity * 0.6,
            backgroundImage: `linear-gradient(${accent}66 2px, transparent 2px), linear-gradient(90deg, ${accent}66 2px, transparent 2px)`,
            backgroundSize: "160px 160px",
            backgroundPosition: "center center",
            maskImage: "radial-gradient(ellipse 70% 70% at 50% 50%, black 30%, transparent 85%)",
            WebkitMaskImage: "radial-gradient(ellipse 70% 70% at 50% 50%, black 30%, transparent 85%)",
          }}
        />
      )}
      <AbsoluteFill
        style={{ background: "radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,0.65) 100%)" }}
      />
    </AbsoluteFill>
  );
};
