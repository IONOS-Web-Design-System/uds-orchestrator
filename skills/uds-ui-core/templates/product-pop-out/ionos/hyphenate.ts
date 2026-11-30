import { getInputProps } from 'remotion';
import { DE_PATTERNS } from './hyphenPatternsDe';

/**
 * German hyphenation for the wrapping IONOS labels (`AiTile`, the `AiThinkingCard` title).
 *
 * CSS `hyphens: auto` cannot do it where the renders run: agent-svc renders in Debian's Chromium, which Remotion
 * launches with `--disable-component-update`, so Chromium's hyphenation dictionaries never download and `auto`
 * breaks nothing (a German compound broke mid-word without a hyphen, "Zusammenfa / ssung"). So the label gets soft
 * hyphens (U+00AD) here, from the German TeX patterns (`hyphenPatternsDe.ts`, MIT) and Liang's algorithm; Chromium
 * breaks at a soft hyphen and draws the hyphen on every platform. The labels keep `hyphens: 'manual'` (soft hyphens
 * only, the same on a Mac as in the container) and `overflowWrap: 'anywhere'` as the last resort.
 */
export const SHY = '­';

/** Chromium's own minimum word length; TeX's German hyphenmins (left 2, right 2). */
const MIN_WORD = 5;
const LEFT_MIN = 2;
const RIGHT_MIN = 2;

let table: Map<string, number[]> | null = null;
let maxPattern = 0;

/** The patterns as letters → inter-letter values (built once per page, ~37k entries). */
function patterns(): Map<string, number[]> {
  if (table) return table;
  const t = new Map<string, number[]>();
  for (const p of DE_PATTERNS.split(/\s+/)) {
    if (!p) continue;
    let letters = '';
    const values = [0];
    for (const ch of p) {
      if (ch >= '0' && ch <= '9') values[values.length - 1] = Number(ch);
      else { letters += ch; values.push(0); }
    }
    t.set(letters, values);
    maxPattern = Math.max(maxPattern, letters.length);
  }
  table = t;
  return t;
}

/** One word with soft hyphens where Liang's algorithm allows a break. */
function hyphenateWord(word: string): string {
  const chars = [...word];
  if (chars.length < MIN_WORD) return word;
  const lower = `.${word.toLowerCase()}.`;
  const low = [...lower];
  // A lower-case form of another length (e.g. a Turkish dotted I) cannot be mapped back: leave the word whole.
  if (low.length !== chars.length + 2) return word;
  const t = patterns();
  const values = new Array<number>(low.length + 1).fill(0);
  for (let i = 0; i < low.length; i++) {
    let sub = '';
    for (let j = i; j < Math.min(low.length, i + maxPattern); j++) {
      sub += low[j];
      const v = t.get(sub);
      if (v) for (let k = 0; k < v.length; k++) values[i + k] = Math.max(values[i + k]!, v[k]!);
    }
  }
  let out = '';
  chars.forEach((ch, m) => {
    // values[m + 1] is the gap before chars[m] (the leading '.' shifts it by one); odd = a break.
    if (m >= LEFT_MIN && chars.length - m >= RIGHT_MIN && values[m + 1]! % 2 === 1 && !/\p{M}/u.test(ch)) out += SHY;
    out += ch;
  });
  return out;
}

const memo = new Map<string, string>();

/**
 * `text` with soft hyphens in every German word of 5+ letters, when `lang` is German (`de`, `de-DE`, …); any other
 * language, or copy that already carries soft hyphens (its author placed them), comes back unchanged. Removing the
 * soft hyphens always gives `text` back: case, punctuation and spacing are untouched.
 */
export function hyphenate(text: string, lang: string): string {
  if (!/^de(-|$)/i.test(lang) || text.includes(SHY)) return text;
  let out = memo.get(text);
  if (out === undefined) {
    out = text.replace(/[\p{L}\p{M}]+/gu, hyphenateWord);
    memo.set(text, out);
  }
  return out;
}

/** BCP 47 tag of each agent-svc market (`gb` is British English; the others are their language's own code). */
const MARKET_LANG: Record<string, string> = { gb: 'en-GB' };

/**
 * The copy's language: the explicit `lang`, else the render's market (agent-svc passes `market` in every render's
 * input props, re-renders included, and translates the copy per market), else German. Outside a render (no window),
 * or in a `<Player>`, where `getInputProps` throws, it is German.
 */
export function copyLang(lang?: string): string {
  if (lang) return lang;
  try {
    if (typeof window !== 'undefined') {
      const market = (getInputProps() as { market?: unknown }).market;
      if (typeof market === 'string' && market) return MARKET_LANG[market] ?? market;
    }
  } catch {
    // a <Player>, or a page without input props: the default below
  }
  return 'de';
}
