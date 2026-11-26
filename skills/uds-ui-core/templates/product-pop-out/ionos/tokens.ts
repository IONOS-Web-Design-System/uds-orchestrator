/**
 * IONOS illustration constants, measured from the Figma file "Assets for AI"
 * (StkUOHcGRMDXOZWT0E2nft, sheet docs/superpowers/specs/2026-11-26-ionos-figma-measurements.md).
 * Colours are hex on purpose: most `ionos/*` Figma variables are not UDS tokens. The Figma
 * variable name sits in each comment. Every IONOS piece is Overpass.
 */

export const FONT_FAMILY = 'Overpass';

/** `text/base` */
export const INK = '#001B41';
/** `surface/base` */
export const SURFACE_BASE = '#FFFFFF';
/** `surface/subtle` */
export const SURFACE_SUBTLE = '#F4F7FA';
/** `ionos/neutral-grey-200`: Visual/Skeleton Ton=Hell, on white cards */
export const SKELETON = '#D7D7D7';
/** `ionos/cool-grey-700`: sub-content-card-dark fill */
export const SUB_DARK = '#2E4360';
/** `ionos/cool-grey-500`: Visual/Skeleton Ton=Dunkel, on the dark context card */
export const SUB_DARK_BAR = '#718095';
/** `ionos/neutral-grey-200`: skeleton bars on the light context card */
export const SUB_LIGHT_BAR = '#D7D7D7';

/** `rounded/default` (1rem) */
export const RADIUS_CARD = 16;
/** `rounded/default`: browser-window and app-window */
export const RADIUS_WINDOW = 16;

/** `private/ai/primary-start` */
export const AI_START = '#095BB1';
/** `private/ai/primary-end` */
export const AI_END = '#D746F5';
/** AI gradient at a sheet angle, stops at 0 % and 100 %. */
export const aiGradient = (deg: number): string =>
  `linear-gradient(${deg}deg, ${AI_START} 0%, ${AI_END} 100%)`;
/** Square boxes: KI-Senden circle, ai-tile M (59.47°). Other aspects pass their own angle (L: 51.32°). */
export const IONOS_AI_GRADIENT = aiGradient(59.47);

/** `Visual/KI-Textlinien` bars: `ionos-color/ai-color/primary-2` -> `ionos/purple-100`, 90° */
export const AI_LINE_START = '#D746F5';
export const AI_LINE_END = '#FAE7FE';
export const AI_LINE_GRADIENT = `linear-gradient(90deg, ${AI_LINE_START} 0%, ${AI_LINE_END} 100%)`;
/** The same ramp mirrored back, for a 200%-wide bar background: at position 0% the visible left half is exactly AI_LINE_GRADIENT. */
export const AI_LINE_GRADIENT_LOOP =
  `linear-gradient(90deg, ${AI_LINE_START} 0%, ${AI_LINE_END} 50%, ${AI_LINE_START} 100%)`;

/** `elevation/ai-glow (Vorschlag)`: #D746F5 α0.70 0/0 blur 16 + α0.55 0/0 blur 64 spread 8 */
export const IONOS_AI_GLOW =
  '0px 0px 16px 0px rgba(215,70,245,0.7), 0px 0px 64px 8px rgba(215,70,245,0.55)';

/** `elevation/lg`: #000 α0.10 0/10 blur 15 spread -3 + 0/4 blur 6 spread -4 */
export const IONOS_FLOAT_SHADOW =
  '0px 10px 15px -3px rgba(0,0,0,0.1), 0px 4px 6px -4px rgba(0,0,0,0.1)';

/** `elevation/md`: 0/4 blur 6 (spread -1) + 0/2 blur 4 (spread -2); drop-shadow has no spread, so it is dropped. */
export const ELEVATION_MD_FILTER =
  'drop-shadow(0px 4px 6px rgba(0,0,0,0.1)) drop-shadow(0px 2px 4px rgba(0,0,0,0.1))';

/** `ionos/cool-grey-400`: browser-window bar dots */
export const BROWSER_DOT = '#8896AA';
/** `ionos/cool-grey-500`: browser-window URL text */
export const BROWSER_URL_TEXT = '#718095';
/** `accent`: app-window bar fill */
export const ACCENT = '#003D8F';
/** `text/base-invert`: product name on the app-window bar */
export const TEXT_INVERT = '#FFFFFF';

/** `rounded/md` (inline AI thinking block). */
export const RADIUS_INLINE = 8;
/** `ionos/purple-100`: pale AI fill of the inline AI thinking block. */
export const AI_PALE_FILL = '#FAE7FE';

/** `ionos/blue-400`: Visual/Button fill (IllustrationButton, concept default) */
export const BUTTON_BLUE = '#1474C4';
/** `rounded/md`: Visual/Button radius */
export const RADIUS_BUTTON = 8;
