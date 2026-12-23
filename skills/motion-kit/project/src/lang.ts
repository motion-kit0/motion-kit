// Every language Motion Kit writes: which script a text is in, the best font for it, its direction,
// how it may be split into words and letters without breaking, and loading only the fonts a text needs.
import React, { useEffect, useMemo, useRef, useState } from "react";
import { cancelRender, continueRender, delayRender } from "remotion";
import { getInfo as amiri } from "@remotion/google-fonts/Amiri";
import { getInfo as anekBangla } from "@remotion/google-fonts/AnekBangla";
import { getInfo as anekDevanagari } from "@remotion/google-fonts/AnekDevanagari";
import { getInfo as anekGujarati } from "@remotion/google-fonts/AnekGujarati";
import { getInfo as anekGurmukhi } from "@remotion/google-fonts/AnekGurmukhi";
import { getInfo as anekKannada } from "@remotion/google-fonts/AnekKannada";
import { getInfo as anekMalayalam } from "@remotion/google-fonts/AnekMalayalam";
import { getInfo as anekOdia } from "@remotion/google-fonts/AnekOdia";
import { getInfo as anekTamil } from "@remotion/google-fonts/AnekTamil";
import { getInfo as anekTelugu } from "@remotion/google-fonts/AnekTelugu";
import { getInfo as cairo } from "@remotion/google-fonts/Cairo";
import { getInfo as dmSerif } from "@remotion/google-fonts/DMSerifDisplay";
import { getInfo as frankRuhl } from "@remotion/google-fonts/FrankRuhlLibre";
import { getInfo as heebo } from "@remotion/google-fonts/Heebo";
import { getInfo as hind } from "@remotion/google-fonts/Hind";
import { getInfo as hindGuntur } from "@remotion/google-fonts/HindGuntur";
import { getInfo as hindMadurai } from "@remotion/google-fonts/HindMadurai";
import { getInfo as hindSiliguri } from "@remotion/google-fonts/HindSiliguri";
import { getInfo as hindVadodara } from "@remotion/google-fonts/HindVadodara";
import { getInfo as inter } from "@remotion/google-fonts/Inter";
import { getInfo as kanit } from "@remotion/google-fonts/Kanit";
import { getInfo as montserrat } from "@remotion/google-fonts/Montserrat";
import { getInfo as nastaliq } from "@remotion/google-fonts/NotoNastaliqUrdu";
import { getInfo as notoArmenian } from "@remotion/google-fonts/NotoSansArmenian";
import { getInfo as notoEthiopic } from "@remotion/google-fonts/NotoSansEthiopic";
import { getInfo as notoGeorgian } from "@remotion/google-fonts/NotoSansGeorgian";
import { getInfo as notoJP } from "@remotion/google-fonts/NotoSansJP";
import { getInfo as notoKannada } from "@remotion/google-fonts/NotoSansKannada";
import { getInfo as notoKhmer } from "@remotion/google-fonts/NotoSansKhmer";
import { getInfo as notoKR } from "@remotion/google-fonts/NotoSansKR";
import { getInfo as notoLao } from "@remotion/google-fonts/NotoSansLao";
import { getInfo as notoMalayalam } from "@remotion/google-fonts/NotoSansMalayalam";
import { getInfo as notoMyanmar } from "@remotion/google-fonts/NotoSansMyanmar";
import { getInfo as notoSC } from "@remotion/google-fonts/NotoSansSC";
import { getInfo as notoSinhala } from "@remotion/google-fonts/NotoSansSinhala";
import { getInfo as notoTC } from "@remotion/google-fonts/NotoSansTC";
import { getInfo as notoThai } from "@remotion/google-fonts/NotoSansThai";
import { getInfo as notoSerifDisplay } from "@remotion/google-fonts/NotoSerifDisplay";
import { getInfo as notoSerifGujarati } from "@remotion/google-fonts/NotoSerifGujarati";
import { getInfo as notoSerifJP } from "@remotion/google-fonts/NotoSerifJP";
import { getInfo as notoSerifKR } from "@remotion/google-fonts/NotoSerifKR";
import { getInfo as notoSerifMalayalam } from "@remotion/google-fonts/NotoSerifMalayalam";
import { getInfo as notoSerifOriya } from "@remotion/google-fonts/NotoSerifOriya";
import { getInfo as notoSerifSC } from "@remotion/google-fonts/NotoSerifSC";
import { getInfo as notoSerifTC } from "@remotion/google-fonts/NotoSerifTC";
import { getInfo as notoSerifThai } from "@remotion/google-fonts/NotoSerifThai";
import { getInfo as tiroBangla } from "@remotion/google-fonts/TiroBangla";
import { getInfo as tiroDevanagari } from "@remotion/google-fonts/TiroDevanagariHindi";
import { getInfo as tiroGurmukhi } from "@remotion/google-fonts/TiroGurmukhi";
import { getInfo as tiroKannada } from "@remotion/google-fonts/TiroKannada";
import { getInfo as tiroTamil } from "@remotion/google-fonts/TiroTamil";
import { getInfo as tiroTelugu } from "@remotion/google-fonts/TiroTelugu";
import { getInfo as vazirmatn } from "@remotion/google-fonts/Vazirmatn";

type Meta = {
  fontFamily: string;
  unicodeRanges: Record<string, string>;
  fonts: Record<string, Record<string, Record<string, string>>>;
};
export type Role = "sans" | "display" | "serif" | "promo";

export type Script =
  | "latin" | "vietnamese" | "bengali" | "devanagari" | "gurmukhi" | "gujarati" | "odia" | "tamil" | "telugu" | "kannada" | "malayalam" | "sinhala"
  | "arabic" | "persian" | "urdu" | "hebrew" | "thai" | "lao" | "khmer" | "myanmar"
  | "chinese" | "chinese-tw" | "japanese" | "korean" | "armenian" | "georgian" | "ethiopic";

type Def = {
  fonts: Record<"sans" | "display" | "serif", () => Meta>;
  rtl?: boolean;
  cursive?: boolean; // letters join (Arabic, Persian): split letters only with joiners
  wordsOnly?: boolean; // never split a word into letters (Urdu Nastaliq stacks letters diagonally)
  spaceless?: boolean; // no spaces between words: find words with the dictionary segmenter
  caseful?: boolean; // has upper case
  track?: boolean; // letter-spacing is safe (it breaks joined scripts and the headline of Bangla/Hindi)
  line: number; // smallest safe line height (tall marks above/below must not be cut)
  locale: string;
};

const LATIN = { sans: inter, display: inter, serif: dmSerif };
const indic = (sans: () => Meta, display: () => Meta, serif: () => Meta, line: number, locale: string, track = false): Def => ({
  fonts: { sans, display, serif },
  line,
  locale,
  track,
});

export const SCRIPTS: Record<Script, Def> = {
  latin: { fonts: LATIN, caseful: true, track: true, line: 0, locale: "en" },
  // stacked tone marks (Ể, Ệ) need room between lines; DM Serif has no Vietnamese, Noto Serif Display does
  vietnamese: { fonts: { sans: inter, display: inter, serif: notoSerifDisplay }, caseful: true, track: true, line: 1.18, locale: "vi" },
  bengali: indic(hindSiliguri, anekBangla, tiroBangla, 1.12, "bn"),
  devanagari: indic(hind, anekDevanagari, tiroDevanagari, 1.22, "hi"),
  gurmukhi: indic(anekGurmukhi, anekGurmukhi, tiroGurmukhi, 1.22, "pa"),
  gujarati: indic(hindVadodara, anekGujarati, notoSerifGujarati, 1.22, "gu"),
  odia: indic(anekOdia, anekOdia, notoSerifOriya, 1.3, "or"),
  tamil: indic(hindMadurai, anekTamil, tiroTamil, 1.2, "ta"),
  telugu: indic(hindGuntur, anekTelugu, tiroTelugu, 1.35, "te"),
  kannada: indic(notoKannada, anekKannada, tiroKannada, 1.35, "kn"),
  malayalam: indic(notoMalayalam, anekMalayalam, notoSerifMalayalam, 1.3, "ml"),
  sinhala: indic(notoSinhala, notoSinhala, notoSinhala, 1.3, "si"),
  arabic: { fonts: { sans: cairo, display: cairo, serif: amiri }, rtl: true, cursive: true, line: 1.35, locale: "ar" },
  persian: { fonts: { sans: vazirmatn, display: vazirmatn, serif: amiri }, rtl: true, cursive: true, line: 1.35, locale: "fa" },
  urdu: { fonts: { sans: nastaliq, display: nastaliq, serif: nastaliq }, rtl: true, cursive: true, wordsOnly: true, line: 1.95, locale: "ur" },
  hebrew: { fonts: { sans: heebo, display: heebo, serif: frankRuhl }, rtl: true, track: true, line: 1.05, locale: "he" },
  thai: { fonts: { sans: notoThai, display: kanit, serif: notoSerifThai }, spaceless: true, line: 1.4, locale: "th" },
  lao: { fonts: { sans: notoLao, display: notoLao, serif: notoLao }, spaceless: true, line: 1.45, locale: "lo" },
  khmer: { fonts: { sans: notoKhmer, display: notoKhmer, serif: notoKhmer }, spaceless: true, line: 1.55, locale: "km" },
  myanmar: { fonts: { sans: notoMyanmar, display: notoMyanmar, serif: notoMyanmar }, spaceless: true, line: 1.65, locale: "my" },
  chinese: { fonts: { sans: notoSC, display: notoSC, serif: notoSerifSC }, spaceless: true, track: true, line: 1.12, locale: "zh" },
  "chinese-tw": { fonts: { sans: notoTC, display: notoTC, serif: notoSerifTC }, spaceless: true, track: true, line: 1.12, locale: "zh-TW" },
  japanese: { fonts: { sans: notoJP, display: notoJP, serif: notoSerifJP }, spaceless: true, track: true, line: 1.12, locale: "ja" },
  korean: { fonts: { sans: notoKR, display: notoKR, serif: notoSerifKR }, track: true, line: 1.1, locale: "ko" },
  armenian: { fonts: { sans: notoArmenian, display: notoArmenian, serif: notoArmenian }, caseful: true, track: true, line: 1.05, locale: "hy" },
  georgian: { fonts: { sans: notoGeorgian, display: notoGeorgian, serif: notoGeorgian }, track: true, line: 1.15, locale: "ka" },
  ethiopic: { fonts: { sans: notoEthiopic, display: notoEthiopic, serif: notoEthiopic }, track: true, line: 1.15, locale: "am" },
};

// ---------- which script a text is in ----------
const RANGES: [RegExp, Script][] = [
  [/[ঀ-৿]/u, "bengali"],
  [/[ऀ-ॿ꣠-ꣿ]/u, "devanagari"],
  [/[਀-੿]/u, "gurmukhi"],
  [/[઀-૿]/u, "gujarati"],
  [/[଀-୿]/u, "odia"],
  [/[஀-௿]/u, "tamil"],
  [/[ఀ-౿]/u, "telugu"],
  [/[ಀ-೿]/u, "kannada"],
  [/[ഀ-ൿ]/u, "malayalam"],
  [/[඀-෿]/u, "sinhala"],
  [/[؀-ۿݐ-ݿࡰ-ࣿﭐ-﷿ﹰ-﻿]/u, "arabic"],
  [/[֐-׿יִ-ﭏ]/u, "hebrew"],
  [/[฀-๿]/u, "thai"],
  [/[຀-໿]/u, "lao"],
  [/[ក-៿᧠-᧿]/u, "khmer"],
  [/[က-႟ꩠ-ꩿ]/u, "myanmar"],
  [/[぀-ヿㇰ-ㇿｦ-ﾟ]/u, "japanese"],
  [/[가-힯ᄀ-ᇿ㄰-㆏]/u, "korean"],
  [/[一-鿿㐀-䶿豈-﫿]/u, "chinese"],
  [/[԰-֏]/u, "armenian"],
  [/[Ⴀ-ჿᲐ-Ჿ]/u, "georgian"],
  [/[ሀ-᎟ⶀ-⷟]/u, "ethiopic"],
];
const URDU = /[ٹڈڑںےۓہ]/u;
const VIETNAMESE = /[Ạ-ỹơưƠƯđĐ]/u;
const PERSIAN = /[پچژگکی]/u;
// common characters that only Traditional Chinese uses
const TRADITIONAL = /[們這個來說時學國會對發動開關電話愛為聽見東車長門問風飛馬魚鳥書畫樂視頻網號點體廣業產實經過還進運興讓從歡迎買賣貨價錢優質營專團隊與們]/u;

const scriptOfChar = (c: string): Script | null => {
  for (const [re, s] of RANGES) if (re.test(c)) return s;
  return null;
};

// The main script of a text: the one with the most letters (Latin, Cyrillic and Greek count as "latin").
export const scriptOf = (text: string): Script => {
  const count = new Map<Script, number>();
  for (const c of text) {
    const s = scriptOfChar(c);
    if (s) count.set(s, (count.get(s) ?? 0) + 1);
  }
  if (!count.size) return VIETNAMESE.test(text) ? "vietnamese" : "latin";
  // kana or hangul decide the language of the Han characters around them
  if (count.has("japanese")) return "japanese";
  if (count.has("korean") && (count.get("korean") ?? 0) >= (count.get("chinese") ?? 0)) return "korean";
  let best = "latin" as Script;
  let n = 0;
  for (const [k, v] of count) {
    if (v > n) {
      n = v;
      best = k;
    }
  }
  if (best === "arabic") return URDU.test(text) ? "urdu" : PERSIAN.test(text) ? "persian" : "arabic";
  if (best === "chinese" && TRADITIONAL.test(text)) return "chinese-tw";
  return best;
};

// Every script that appears in a text (for loading fonts).
const scriptsIn = (text: string): Set<Script> => {
  const out = new Set<Script>(["latin"]);
  const main = scriptOf(text);
  out.add(main);
  for (const c of text) {
    const s = scriptOfChar(c);
    if (s && s !== "arabic" && s !== "chinese") out.add(s);
  }
  if (/[؀-ۿ]/u.test(text) && !["arabic", "persian", "urdu"].includes(main)) out.add("arabic");
  if (/[一-鿿]/u.test(text) && !["chinese", "chinese-tw", "japanese", "korean"].includes(main)) out.add("chinese");
  return out;
};

// ---------- font stacks ----------
const fam = (m: () => Meta) => `"${m().fontFamily}"`;
const ALL_ORDER: Script[] = [
  "bengali", "devanagari", "arabic", "urdu", "persian", "hebrew", "thai", "tamil", "telugu", "kannada", "malayalam", "gujarati", "gurmukhi",
  "odia", "sinhala", "lao", "khmer", "myanmar", "armenian", "georgian", "ethiopic", "chinese", "japanese", "korean", "chinese-tw",
];
const roleFonts = (role: Role, s: Script) => SCRIPTS[s].fonts[role === "promo" ? "display" : role];
const LATIN_OF: Record<Role, () => Meta> = { sans: inter, display: inter, serif: dmSerif, promo: montserrat };

// Latin first (so English words keep their font), then the main script's font, then every other script as a fallback.
export const stackFor = (role: Role, main: Script): string => {
  const list = [fam(main === "vietnamese" && role === "serif" ? notoSerifDisplay : LATIN_OF[role])];
  if (role === "serif" || role === "promo") list.push(fam(role === "serif" ? notoSerifDisplay : inter)); // Cyrillic, Greek, Vietnamese
  const add = (s: Script) => {
    const f = fam(roleFonts(role, s));
    if (!list.includes(f)) list.push(f);
  };
  if (main !== "latin") add(main);
  ALL_ORDER.forEach(add);
  list.push(role === "serif" ? "serif" : "sans-serif");
  return list.join(", ");
};

export type Lang = Def & {
  script: Script;
  sans: string;
  display: string;
  serif: string;
  promo: string;
  dir: "ltr" | "rtl";
  side: 1 | -1; // 1 = text runs left to right; multiply "comes from the left" offsets by it
};

const langCache = new Map<string, Lang>();
export const langOf = (...texts: Array<string | undefined | null>): Lang => {
  const text = texts.filter(Boolean).join(" ");
  const script = scriptOf(text);
  const hit = langCache.get(script);
  if (hit) return hit;
  const d = SCRIPTS[script];
  const L: Lang = {
    ...d,
    script,
    sans: stackFor("sans", script),
    display: stackFor("display", script),
    serif: stackFor("serif", script),
    promo: stackFor("promo", script),
    dir: d.rtl ? "rtl" : "ltr",
    side: d.rtl ? -1 : 1,
  };
  langCache.set(script, L);
  return L;
};

// Line height that never cuts the script's tall marks.
export const lineFor = (L: Lang, base: number) => Math.max(base, L.line);
// Letter-spacing only where it cannot break the writing.
export const trackFor = <T extends number | string>(L: Lang, value: T): T | 0 => (L.track ? value : 0);
// Italic only for scripts that have it.
export const italicOk = (L: Lang) => L.script === "latin" || L.script === "armenian";

// Upper case for scripts that have it, with Turkish dotted/dotless i done right and Greek capitals without accents.
export const upper = (text: string, on: boolean) => {
  if (!on || !SCRIPTS[scriptOf(text)].caseful) return text;
  if (/[ğşıİĞŞ]/u.test(text)) return text.toLocaleUpperCase("tr");
  const up = text.toUpperCase();
  // Greek capitals drop the accent marks (ΙΣΤΟΡΙΑ, not ΙΣΤΟΡΊΑ); the diaeresis stays
  return /[Ͱ-Ͽἀ-῿]/u.test(text) ? up.normalize("NFD").replace(/[́͂̓̔ͅ]/gu, "").normalize("NFC") : up;
};

// ---------- splitting without breaking ----------
const VIRAMA = /[्্੍્୍்్್്්္្ฺ‍]$/u;
const graphemeSeg = new Intl.Segmenter(undefined, { granularity: "grapheme" });

// User-perceived characters. A consonant with a virama stays with the next one, so conjuncts
// (Bangla যুক্তাক্ষর, Hindi संयुक्ताक्षर, Tamil, Telugu, Kannada, Malayalam, Sinhala, Khmer, Myanmar) never break.
export const graphemes = (text: string): string[] => {
  const out: string[] = [];
  for (const { segment } of graphemeSeg.segment(text)) {
    if (out.length && VIRAMA.test(out[out.length - 1]) && segment !== " ") out[out.length - 1] += segment;
    else out.push(segment);
  }
  return out;
};

// Arabic joining: letters that join on both sides, and letters that join only to the letter before them.
const ARABIC_LETTER = /[ؠ-يٮ-ۓەۮۯۺ-ۼۿݐ-ݿࢠ-ࣉ]/u;
const RIGHT_ONLY = /[آ-إاةد-زوٱ-ٳٵ-ٷڈ-ڙۀۃ-ۋۍۏےۓەۮۯݙ-ݛݫݬݱݳݴݸݹ]/u;
const ZWJ = "‍";
const joinsNext = (g: string) => ARABIC_LETTER.test(g[0]) && !RIGHT_ONLY.test(g[0]) && g[0] !== "ء";
const joinsPrev = (g: string) => ARABIC_LETTER.test(g[0]) && g[0] !== "ء";

// Pieces of one word to animate one by one. Joined scripts keep their joins (each piece carries invisible
// joiners), lam-alef stays one ligature, and Urdu Nastaliq is never cut inside a word.
export const letterUnits = (word: string, L: Lang): string[] => {
  if (L.wordsOnly) return [word];
  const g = graphemes(word);
  if (!L.cursive) return g;
  const merged: string[] = [];
  for (const x of g) {
    const prev = merged[merged.length - 1];
    if (prev && /ل$/u.test(prev) && /^[آأإا]/u.test(x)) merged[merged.length - 1] = prev + x;
    else merged.push(x);
  }
  // a zero-width non-joiner (Persian می‌شود) means "do not join here"
  const breaks = (x: string) => x.includes("‌");
  return merged.map((x, i) => {
    const before = i > 0 && joinsNext(merged[i - 1]) && !breaks(merged[i - 1]) && joinsPrev(x);
    const after = i < merged.length - 1 && joinsNext(x) && !breaks(x) && joinsPrev(merged[i + 1]);
    return (before ? ZWJ : "") + x + (after ? ZWJ : "");
  });
};

// Units for a letter-by-letter animation over a whole line, spaces kept as their own units.
export const lineUnits = (line: string, L: Lang): string[] => {
  const out: string[] = [];
  line.split(/( +)/).forEach((part) => {
    if (!part) return;
    if (/^ +$/.test(part)) out.push(part);
    else out.push(...letterUnits(part, L));
  });
  return out;
};

const wordSegs = new Map<string, Intl.Segmenter>();
// Words of a line. Spaced scripts split on spaces; Thai, Lao, Khmer, Myanmar, Chinese and Japanese use
// the dictionary word finder. Punctuation stays on its word.
export const splitWords = (line: string, L: Lang = langOf(line)): string[] => {
  if (!L.spaceless) return line.split(/\s+/).filter(Boolean);
  let seg = wordSegs.get(L.locale);
  if (!seg) {
    seg = new Intl.Segmenter(L.locale, { granularity: "word" });
    wordSegs.set(L.locale, seg);
  }
  const out: string[] = [];
  let lead = "";
  for (const s of seg.segment(line)) {
    if (/^\s+$/u.test(s.segment)) continue;
    if (s.isWordLike) {
      out.push(lead + s.segment);
      lead = "";
    } else if (out.length && !/^[「『（(“‘《〈【]/u.test(s.segment)) out[out.length - 1] += s.segment;
    else lead += s.segment;
  }
  if (lead) out.push(lead);
  // very short pieces read better in pairs (one Chinese character is rarely a whole idea)
  const joined: string[] = [];
  for (const w of out) {
    const last = joined[joined.length - 1];
    if (last && (L.script === "chinese" || L.script === "chinese-tw" || L.script === "japanese") && graphemes(last).length + graphemes(w).length <= 2)
      joined[joined.length - 1] = last + w;
    else joined.push(w);
  }
  return joined;
};

// Gap between words, as a fraction of the font size (spaceless scripts have none).
export const wordGap = (L: Lang, gap: number) => (L.spaceless ? gap * 0.12 : gap);

// Punctuation of every script, for matching words.
export const PUNCT_ALL = /[।॥.,!?;:"'“”‘’()[\]\-–—…،؛؟۔«»。，、！？；：「」『』（）《》〈〉【】]/gu;
export const SENTENCE_END_ALL = /[।॥.!?؟۔。！？]$/u;

// ---------- real text width ----------
let ctx: CanvasRenderingContext2D | null = null;
const widthCache = new Map<string, number>();
// Width of `text` in em for the given font, measured from the real glyphs.
export const measureEm = (text: string, family: string, weight = 800) => {
  const key = `${weight}|${family}|${text}`;
  const hit = widthCache.get(key);
  if (hit !== undefined) return hit;
  if (typeof document === "undefined") return Math.max(0.5, graphemes(text).length * 0.6);
  ctx = ctx ?? document.createElement("canvas").getContext("2d");
  if (!ctx) return Math.max(0.5, graphemes(text).length * 0.6);
  ctx.font = `${weight} 100px ${family}`;
  const L = langOf(text);
  ctx.direction = L.dir;
  const w = Math.max(0.3, ctx.measureText(text).width / 100);
  widthCache.set(key, w);
  return w;
};

// ---------- loading only the fonts a text needs ----------
const WEIGHTS: Record<Role, number[]> = { sans: [400, 600, 700, 800], display: [800, 900], serif: [400, 700], promo: [600, 800, 900] };
const registered = new Set<string>();
const register = (m: () => Meta) => {
  const meta = m();
  if (registered.has(meta.fontFamily) || typeof document === "undefined") return meta.fontFamily;
  registered.add(meta.fontFamily);
  for (const [weight, subsets] of Object.entries(meta.fonts.normal ?? {})) {
    for (const [subset, url] of Object.entries(subsets)) {
      const face = new FontFace(meta.fontFamily, `url(${url}) format("woff2")`, {
        weight,
        style: "normal",
        unicodeRange: meta.unicodeRanges[subset],
      });
      (document.fonts as unknown as { add: (f: FontFace) => void }).add(face);
    }
  }
  return meta.fontFamily;
};

const BASIC = "AaBbQqRrGgMm0123456789.,!?'’\"-–:;()&@#%/";
const loaded = new Set<string>();
const keyOf = (text: string, roles: Role[]) => `${roles.join(",")}|${[...new Set(text)].sort().join("")}`;

export const loadFontsFor = async (text: string, roles: Role[]) => {
  const key = keyOf(text, roles);
  if (loaded.has(key) || typeof document === "undefined") return;
  const sample = `${BASIC}${text}${text.toUpperCase()}`;
  const jobs: Promise<unknown>[] = [];
  const scripts = scriptsIn(text);
  for (const role of roles) {
    const fams = new Set<() => Meta>([LATIN_OF[role]]);
    if (role === "serif") fams.add(notoSerifDisplay);
    if (role === "promo") fams.add(inter);
    scripts.forEach((s) => fams.add(roleFonts(role, s)));
    fams.forEach((m) => {
      const family = register(m);
      for (const w of WEIGHTS[role]) jobs.push(document.fonts.load(`${w} 64px "${family}"`, sample));
    });
  }
  await Promise.all(jobs);
  loaded.add(key);
};

// All the strings inside a props object (text, lines, words, labels…).
export const collectText = (value: unknown, out: string[] = []): string[] => {
  if (typeof value === "string") out.push(value);
  else if (Array.isArray(value)) value.forEach((v) => collectText(v, out));
  else if (value && typeof value === "object") Object.values(value).forEach((v) => collectText(v, out));
  return out;
};

// Holds the frame until the fonts for `text` are in, so text is never drawn (or measured) in a fallback font.
export const useFontsFor = (text: string, roles: Role[]) => {
  const key = keyOf(text, roles);
  const [readyKey, setReadyKey] = useState<string | null>(() => (loaded.has(key) ? key : null));
  const ready = readyKey === key || loaded.has(key);
  const handle = useRef<number | null>(null);
  if (!ready && handle.current === null) handle.current = delayRender(`Loading fonts for "${text.slice(0, 40)}"`, { timeoutInMilliseconds: 120000 });
  useEffect(() => {
    if (ready) return;
    let live = true;
    loadFontsFor(text, roles)
      .then(() => live && setReadyKey(key))
      .catch((e) => cancelRender(e));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ready]);
  useEffect(() => {
    if (ready && handle.current !== null) {
      continueRender(handle.current);
      handle.current = null;
    }
  }, [ready]);
  useEffect(
    () => () => {
      if (handle.current !== null) continueRender(handle.current);
    },
    [],
  );
  return ready;
};

// Wrap an animation so it loads the fonts its own text needs before it draws.
export const withFonts = <P extends object>(C: React.FC<P>, roles: Role[]): React.FC<P> => {
  const W: React.FC<P> = (props) => {
    const text = useMemo(() => collectText(props).join(" "), [props]);
    const ready = useFontsFor(text, roles);
    return ready ? React.createElement(C, props) : null;
  };
  W.displayName = `withFonts(${C.displayName ?? C.name})`;
  return W;
};
