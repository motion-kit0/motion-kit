import React, { useMemo } from "react";
import { AbsoluteFill, CalculateMetadataFunction, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { Cue, SfxCues } from "../sfx";
import { BG, DEFAULT_ACCENT } from "../theme";
import { PUNCT_ALL, SENTENCE_END_ALL, langOf, lineFor, splitWords, withFonts, wordGap } from "../lang";

export type WordByWordProps = {
  text: string; // the words to show; "\n" or a sentence end (। . ! ?) starts a new line
  wordMs?: number; // time each word gets, in milliseconds (default 380; lower = faster)
  style?: "karaoke" | "pop"; // karaoke = a short line pops in and a highlight moves word by word; pop = one big word at a time
  highlight?: string; // colour of the current word and key words
  keywords?: string[]; // words always shown in the highlight colour and larger
  position?: "bottom" | "center" | "top";
  maxWords?: number; // karaoke: most words on screen at once (default 4)
  fontSize?: number; // px at the output size; default scales with the video
  box?: boolean; // dark rounded box behind the line instead of only an outline
  transparent?: boolean;
  sfx?: boolean; // sound effects (default on)
  sfxVolume?: number;
};

const PUNCT = PUNCT_ALL;
const norm = (s: string) => s.trim().toLowerCase().replace(PUNCT, "");
const SENTENCE_END = SENTENCE_END_ALL;
const LEAD_IN_MS = 250;
const HOLD_MS = 600;

type Word = { text: string; startMs: number; endMs: number; breakAfter: boolean };
type Page = { words: Word[]; startMs: number; endMs: number };

// Timing comes from the text alone: every word gets wordMs, with a short pause after each sentence and line.
export const wordTimings = (text: string, wordMs = 380): Word[] => {
  const words: Word[] = [];
  let t = LEAD_IN_MS;
  const L = langOf(text);
  for (const line of text.split("\n")) {
    for (const w of splitWords(line, L)) {
      const end = SENTENCE_END.test(w);
      words.push({ text: w, startMs: t, endMs: t + wordMs - 40, breakAfter: end });
      t += wordMs + (end ? wordMs * 0.6 : 0);
    }
    if (words.length) words[words.length - 1].breakAfter = true;
    t += wordMs * 0.4;
  }
  return words;
};

// Total length in seconds for a given text, used for the composition length and by EditPlan.
export const wordByWordSeconds = (props: Partial<WordByWordProps>) => {
  const words = wordTimings(props.text ?? "", props.wordMs);
  return words.length ? (words[words.length - 1].endMs + HOLD_MS + 100) / 1000 : 1;
};

export const calculateWordByWordMetadata: CalculateMetadataFunction<WordByWordProps> = ({ props }) => ({
  durationInFrames: Math.max(1, Math.ceil(wordByWordSeconds(props) * 30)),
});

const paginate = (words: Word[], maxWords: number): Page[] => {
  const pages: Page[] = [];
  let cur: Word[] = [];
  const flush = () => {
    if (cur.length) pages.push({ words: cur, startMs: cur[0].startMs, endMs: cur[cur.length - 1].endMs });
    cur = [];
  };
  for (const w of words) {
    if (cur.length >= maxWords) flush();
    cur.push(w);
    if (w.breakAfter) flush();
  }
  flush();
  // keep a line up until the next one starts, so the text never flickers
  pages.forEach((p, i) => {
    const next = pages[i + 1];
    p.endMs = Math.max(p.endMs, next ? Math.min(next.startMs, p.endMs + HOLD_MS) : p.endMs + HOLD_MS);
  });
  return pages;
};

// Kinetic text, word by word, from typed text: Bangla and English, any aspect ratio.
const WordByWordInner: React.FC<WordByWordProps> = ({
  text,
  wordMs = 380,
  style = "karaoke",
  highlight = DEFAULT_ACCENT,
  keywords = [],
  position = "bottom",
  maxWords = 4,
  fontSize,
  box = false,
  transparent = false,
  sfx = true,
  sfxVolume = 0.6,
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const pop = style === "pop";
  const L = langOf(text);
  const pages = useMemo(() => paginate(wordTimings(text, wordMs), pop ? 1 : Math.max(1, maxWords)), [text, wordMs, pop, maxWords]);
  const keySet = useMemo(() => new Set(keywords.map(norm)), [keywords]);

  const ms = (frame / fps) * 1000;
  const vertical = height > width;
  const base = fontSize ?? Math.round(Math.min(width, height) * (vertical ? 0.082 : 0.058)) * (pop ? 1.6 : 1);
  // vertical: stay above the bottom 350 px of platform UI (on 1920 high)
  const centreY = position === "center" ? 0.5 : position === "top" ? (vertical ? 0.2 : 0.16) : vertical ? 0.7 : 0.82;
  const page = pages.find((p) => ms >= p.startMs && ms < p.endMs);

  const outline = `${Math.max(2, base * 0.045)}px rgba(0,0,0,0.9)`;
  const shadow = `0 ${base * 0.05}px ${base * 0.14}px rgba(0,0,0,0.65)`;
  const toFrame = (t: number) => (t / 1000) * fps;

  // sound: a light pop on every word (bigger for pop style and key words)
  const cues: Cue[] = pages.flatMap((p) => p.words).map((w, k) => ({ at: toFrame(w.startMs) - 1, file: pop ? `pop-${(k % 4) + 1}` : `tap-${(k % 3) + 1}`, v: (pop ? 0.45 : 0.3) * (keySet.has(norm(w.text)) ? 1.4 : 1) }));

  return (
    <AbsoluteFill style={{ backgroundColor: transparent ? undefined : BG }}>
      {page && (
        <div
          style={{
            position: "absolute",
            left: "50%",
            top: height * centreY,
            transform: "translate(-50%, -50%)",
            width: width * 0.88,
            display: "flex",
            justifyContent: "center",
            opacity: interpolate(ms, [page.endMs - 90, page.endMs], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
          }}
        >
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "center",
              alignItems: "baseline",
              columnGap: wordGap(L, base * 0.34),
              direction: L.dir,
              rowGap: base * 0.08,
              padding: box ? `${base * 0.22}px ${base * 0.42}px` : 0,
              borderRadius: base * 0.28,
              backgroundColor: box ? "rgba(0,0,0,0.58)" : undefined,
              fontFamily: L.sans,
              fontWeight: 800,
              lineHeight: lineFor(L, 1.28),
            }}
          >
            {page.words.map((w, i) => {
              // karaoke: the whole line pops in together; pop: each word pops in on its own
              const enter = spring({ frame: frame - toFrame(page.startMs), fps, config: { damping: 14, stiffness: 220 } });
              const hit = spring({ frame: frame - toFrame(w.startMs), fps, config: { damping: 10, stiffness: 240 } });
              const next = page.words[i + 1];
              const reached = ms >= w.startMs;
              const active = reached && (next ? ms < next.startMs : true);
              const isKey = keySet.has(norm(w.text));
              const lit = isKey || (!pop && active);
              const size = base * (isKey ? 1.4 : 1);
              // the current word gets a quick bump that settles back
              const bump = active ? 1 + 0.08 * Math.max(0, 1 - hit) + 0.03 : 1;
              const appear = pop ? hit : enter;
              const scale = (pop ? 0.4 + 0.6 * appear : 0.8 + 0.2 * appear) * (pop ? 1 : bump);
              return (
                <span
                  key={`${w.startMs}-${i}`}
                  style={{
                    display: "inline-block",
                    transformOrigin: "50% 80%",
                    fontSize: size,
                    color: lit ? highlight : "#ffffff",
                    opacity: Math.min(1, appear * 1.6),
                    transform: `translateY(${(1 - appear) * base * 0.18}px) scale(${scale})`,
                    WebkitTextStroke: box ? undefined : outline,
                    paintOrder: "stroke fill",
                    textShadow: box ? undefined : shadow,
                  }}
                >
                  {w.text}
                </span>
              );
            })}
          </div>
        </div>
      )}
      <SfxCues cues={cues} sfx={sfx} sfxVolume={sfxVolume} boost={1.9 * (style === "pop" ? 0.9 : 1.48)} />
    </AbsoluteFill>
  );
};

export const WordByWord = withFonts(WordByWordInner, ["sans"]);
