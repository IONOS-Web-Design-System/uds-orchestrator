/**
 * Per-brand values for the PromptWindow template.
 *
 * These moved OUT of `rules/ionos/product-pop-out/prompt-window.md`, where they were a
 * markdown table an LLM re-typed on every run. Values are hardcoded (hex or rgba) on purpose:
 * CSS custom properties do not reliably resolve in a Remotion render. Font families are names
 * only — the workspace's `src/fonts.ts` has already baked the brand's faces as data URIs.
 *
 * IONOS takes the redrawn prompt (Figma 770:9547) on both variants: Overpass, a solid white
 * surface, the light AI glow. The Figma variable name sits beside each IONOS value.
 */

/** Static. Never animated or interpolated — see `ionos-ai-features.md`. */
export const AI_GRADIENT_ANGLE_DEG = 45;

export interface BrandValues {
  /** `blurPx` belongs to a translucent surface; IONOS is opaque and has none. */
  simple: { surface: string; blurPx?: number; face: string };
  full: { surface: string; blurPx?: number; face: string };
  text: string;
  /** [start, end] of the brand's AI gradient (IONOS blue→magenta, STRATO blue→cyan). */
  gradient: readonly [string, string];
  /** Glyph/label colour ON the gradient (UDS `text-semantic-ai`): white on both brands. */
  onGradient: string;
  shadow: string;
}

export const PROMPT_WINDOW_BRANDS = {
  ionos: {
    // `surface/base`, no stroke, no backdrop blur: the former 0.88 glass + blur(14px) is retired
    // (a blur behind an opaque fill does nothing). `prompt-full`'s ring buttons take their
    // padding-box centre from `full.surface` (see `RingButton`), so it follows to solid white.
    simple: { surface: '#FFFFFF', face: 'Overpass' },
    full: { surface: '#FFFFFF', face: 'Overpass' },
    text: '#001B41',                    // `text/base`
    gradient: ['#095BB1', '#D746F5'],   // `private/ai/primary-start` / `-end`
    onGradient: '#FFFFFF',              // `ionos/white`
    // `elevation/ai-glow-hell (Vorschlag)`: #D746F5 α0.35, 0/0, blur 24, spread 0.
    shadow: '0px 0px 24px 0px rgba(215,70,245,0.35)',
  },
  // STRATO AI concept (uds-style-guide/rules/strato-ai-features.md; UDS core 0.42
  // --private-ai-primary-start/end = oklch(0.452 0.3132 264.05) / oklch(0.9054 0.1546 194.77),
  // exactly #0000FF / #00FFFF): blue→cyan with a WHITE label (--text-semantic-ai = white).
  // Body text Blu1100, face Poppins. Its `simple`/`full` surfaces are not painted: the STRATO
  // window draws its own glass (`STRATO_PROMPT.glass`).
  strato: {
    simple: { surface: 'rgba(255,255,255,0.88)', blurPx: 14, face: 'Poppins' },
    full: { surface: 'rgba(255,255,255,0.88)', blurPx: 14, face: 'Poppins' },
    text: '#2F2F70',
    gradient: ['#0000FF', '#00FFFF'],
    onGradient: '#FFFFFF',
    shadow: '0 8px 24px rgba(47,47,112,0.10)',
  },
} as const satisfies Record<string, BrandValues>;

export type PromptWindowBrand = keyof typeof PROMPT_WINDOW_BRANDS;

/** The ONE place the gradient string is built, so the angle cannot drift again. */
export function aiGradient(brand: PromptWindowBrand): string {
  const [start, end] = PROMPT_WINDOW_BRANDS[brand].gradient;
  return `linear-gradient(${AI_GRADIENT_ANGLE_DEG}deg, ${start}, ${end})`;
}
