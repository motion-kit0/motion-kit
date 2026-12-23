import { interpolate } from "remotion";
import { DISPLAY_FONT } from "../theme";
import { measureEm, upper } from "../lang";

export const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

// Fade to 0 over the last `frames` frames of the sequence.
export const fadeOut = (frame: number, duration: number, frames = 12) =>
  interpolate(frame, [duration - frames, duration], [1, 0], clamp);

// Width of a line in em, measured from the real glyphs of the font it is drawn in (any language).
export const estimateEm = (text: string, uppercase = false, family = DISPLAY_FONT, weight = 900) =>
  Math.max(0.5, measureEm(upper(text, uppercase), family, weight));

// Font size that makes `text` about `targetPx` wide, kept between min and max.
export const fitSize = (text: string, targetPx: number, min: number, max: number, uppercase = false, family = DISPLAY_FONT, weight = 900) =>
  Math.max(min, Math.min(max, targetPx / estimateEm(text, uppercase, family, weight)));

// The widest of several lines.
export const widest = (lines: string[], family = DISPLAY_FONT, weight = 900) =>
  lines.reduce((a, b) => (measureEm(b, family, weight) > measureEm(a, family, weight) ? b : a), lines[0] ?? "");

// Upper case for scripts that have it (English, Russian, Greek…); Bangla, Hindi, Arabic… stay as written.
export const caps = (text: string, on: boolean) => upper(text, on);

// Relative luminance of a #rgb / #rrggbb colour, 0 (black) to 1 (white).
export const luminance = (hex: string) => {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h.slice(0, 6);
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return 0;
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
};

// Black or white, whichever reads better on `bg`.
export const inkOn = (bg: string) => (luminance(bg) > 0.4 ? "#0a0a0a" : "#ffffff");
