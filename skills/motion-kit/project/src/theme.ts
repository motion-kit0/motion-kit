import { graphemes as splitGraphemes, stackFor } from "./lang";

// Font stacks for text in any language: Latin first, then every script's best font as a fallback.
// Animations pick the stack for their own text with langOf(text) (see lang.ts); these are the Latin defaults.
export const FONT = stackFor("sans", "latin");
export const DISPLAY_FONT = stackFor("display", "latin");

// True when the text contains Bangla letters.
export const hasBangla = (text: string) => /[ঀ-৿]/.test(text);

export const DEFAULT_ACCENT = "#9be53c";
export const BG = "#040704";

// User-perceived characters; conjuncts (যুক্তাক্ষর, संयुक्ताक्षर …) never break.
export const graphemes = splitGraphemes;
