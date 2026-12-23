import React, { createContext, useContext, useEffect, useState } from "react";
import { AbsoluteFill, Img, OffthreadVideo, continueRender, delayRender, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

// Shared pieces for the overlay animations over a person's clip (ProfileCard, PixelTitle, PillBoost, PhotoPopCaption, LightningSurge, PlayerCard, InviteCard):
// the clip, the speaker cut out of it (so graphics can sit BEHIND the person), the 9:16 layout column, typing,
// text measuring and extra fonts.

export const srcOf = (p: string) => (/^(https?:|data:|blob:)/.test(p) ? p : staticFile(p.replace(/^\/+/, "")));
export const isVideo = (p: string) => /\.(mp4|mov|webm|m4v)(\?|$)/i.test(p);

// Layout unit: 1 = one pixel of a 1080-wide 9:16 frame, so the same numbers work in 16:9 and 1:1 too.
export const useUnit = () => {
  const { width, height } = useVideoConfig();
  return Math.min(width, height * 0.5625) / 1080;
};

// The 9:16 column every layout is measured in: the whole frame in 9:16, the centre strip in 16:9 and 1:1.
export const useColumn = () => {
  const { width: W, height: H } = useVideoConfig();
  const u = Math.min(W, H * 0.5625) / 1080;
  const w = 1080 * u;
  const h = Math.min(H, 1920 * u);
  return { u, x: (W - w) / 2, y: (H - h) / 2, w, h, W, H };
};

// How the clip sits in a frame wider than 9:16 (16:9 or 1:1): "cover" fills the whole frame (a wide clip),
// "column" keeps a phone (9:16) clip upright in the middle strip, over a blurred copy of itself.
export type Fit = "cover" | "column";
export const FitContext = createContext<Fit>("cover");
// Where the clip is drawn: the middle strip in "column" mode, otherwise the whole frame.
export const clipBox = (c: ReturnType<typeof useColumn>, fit: Fit = "cover") =>
  fit === "column" && c.w < c.W - 1 ? { x: c.x, y: 0, w: c.w, h: c.H, column: true } : { x: 0, y: 0, w: c.W, h: c.H, column: false };

export type ClipProps = {
  src: string;
  start?: number; // seconds to skip into the clip
  zoom?: number; // push-in, 1 = fill
  origin?: string; // where the push-in is centred
  filter?: string; // CSS filter (colour grade)
  muted?: boolean;
  volume?: number;
  alpha?: boolean; // a WebM with transparency (the cut-out person)
};

// One layer of the clip filling the frame. The plate and the cut-out person get the same props, so they stay
// exactly on top of each other while graphics are drawn between them.
export const Clip: React.FC<ClipProps & { style?: React.CSSProperties }> = ({ src, start, zoom = 1, origin = "50% 40%", filter, muted = true, volume = 1, alpha = false, style }) => {
  const { fps } = useVideoConfig();
  const c = useColumn();
  const box = clipBox(c, useContext(FitContext));
  const s = srcOf(src);
  const css: React.CSSProperties = { width: "100%", height: "100%", objectFit: "cover", transform: zoom === 1 ? undefined : `scale(${zoom})`, transformOrigin: origin, filter };
  const media = (look: React.CSSProperties, quiet: boolean) =>
    isVideo(s) ? (
      <OffthreadVideo src={s} muted={quiet} volume={volume} transparent={alpha} trimBefore={start ? Math.round(start * fps) : undefined} style={look} />
    ) : (
      <Img src={s} style={look} />
    );
  if (!box.column) return <AbsoluteFill style={{ overflow: "hidden", ...style }}>{media(css, muted)}</AbsoluteFill>;
  // phone clip in a wide frame: soft-edged strip in the middle, a dark blurred copy filling the sides
  const f = 80 * c.u;
  const edge = `linear-gradient(90deg, rgba(0,0,0,0) 0px, #000 ${f}px, #000 ${box.w - f}px, rgba(0,0,0,0) ${box.w}px)`;
  return (
    <AbsoluteFill style={{ overflow: "hidden", ...style }}>
      {!alpha && media({ ...css, transform: `scale(${Math.max(1.1, zoom * 1.1)})`, filter: `${filter ?? ""} blur(${44 * c.u}px) brightness(0.55)` }, true)}
      <div style={{ position: "absolute", left: box.x, top: box.y, width: box.w, height: box.h, overflow: "hidden", WebkitMaskImage: edge, maskImage: edge }}>{media(css, muted)}</div>
    </AbsoluteFill>
  );
};

// Width of a line of text in px, once its font is loaded (font = CSS shorthand like '400 90px "Michroma"').
let measureCtx: CanvasRenderingContext2D | null = null;
export const textWidth = (text: string, font: string) => {
  measureCtx = measureCtx ?? document.createElement("canvas").getContext("2d");
  if (!measureCtx) return text.length * 0.6 * Number((/([\d.]+)px/.exec(font) ?? [0, 40])[1]);
  measureCtx.font = font;
  return measureCtx.measureText(text).width;
};

// Letters as the reader sees them: a Bangla or Devanagari letter keeps its vowel signs, an emoji stays whole.
export const graphemes = (t: string): string[] => {
  try {
    const S = (Intl as unknown as { Segmenter?: new (l?: string, o?: object) => { segment: (x: string) => Iterable<{ segment: string }> } }).Segmenter;
    if (S) return Array.from(new S(undefined, { granularity: "grapheme" }).segment(t), (x) => x.segment);
  } catch {
    // fall through
  }
  return Array.from(t);
};

// Text that types itself in, one letter as the reader sees it (vowel signs stay with their letter).
// `look` styles the written part only (a gradient fill would otherwise show the letters still to come).
export const Typed: React.FC<{ text: string; at: number; per: number; look?: React.CSSProperties }> = ({ text, at, per, look }) => {
  const frame = useCurrentFrame();
  const g = graphemes(text);
  const n = Math.max(0, Math.min(g.length, Math.floor((frame - at) / per) + 1));
  if (n >= g.length) return <span style={look}>{text}</span>;
  return (
    <>
      <span style={look}>{g.slice(0, n).join("")}</span>
      <span style={{ opacity: 0 }}>{g.slice(n).join("")}</span>
    </>
  );
};

// ---------- extra Latin display fonts, loaded before the first frame ----------
type Meta = { fontFamily: string; fonts: Partial<Record<string, Record<string, Record<string, string>>>>; unicodeRanges: Record<string, string> };
export type ExtraFont = { m: () => unknown; style?: "normal" | "italic"; weights: string[] };
const loaded = new Map<string, Promise<void>>();
const loadFont = ({ m, style = "normal", weights }: ExtraFont) => {
  const meta = m() as Meta;
  const key = `${meta.fontFamily}|${style}|${weights.join(",")}`;
  if (!loaded.has(key)) {
    const jobs: Promise<unknown>[] = [];
    for (const w of weights) {
      for (const [subset, url] of Object.entries(meta.fonts[style]?.[w] ?? {})) {
        if (!/latin/.test(subset)) continue;
        const face = new FontFace(meta.fontFamily, `url(${url}) format("woff2")`, { weight: w, style, unicodeRange: meta.unicodeRanges[subset] });
        (document.fonts as unknown as { add: (f: FontFace) => void }).add(face);
        jobs.push(face.load());
      }
    }
    loaded.set(key, Promise.all(jobs).then(() => undefined));
  }
  return loaded.get(key)!;
};
export const familyOf = (m: () => unknown) => `"${(m() as Meta).fontFamily}"`;

export const useExtraFonts = (fonts: ExtraFont[], label: string) => {
  const [handle] = useState(() => delayRender(`${label} fonts`, { timeoutInMilliseconds: 120000 }));
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const done = () => {
      setReady(true);
      continueRender(handle);
    };
    Promise.all(fonts.map(loadFont)).then(done, done);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handle]);
  return ready;
};

// Small seeded noise so every render is the same.
export const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

export const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
export const ramp = (f: number, a: number, b: number) => interpolate(f, [a, b], [0, 1], clamp);
