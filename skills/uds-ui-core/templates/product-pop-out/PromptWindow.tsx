/**
 * The measured Figma prompt window for `corporate_stage` product-pop-out composites.
 *
 * GEOMETRY IS CLOSED. Padding, gaps, the type ramp, button sizes, radii, surfaces and
 * shadows are internal and are NOT expressible as props — so nothing about them can drift
 * run to run. CONTENT IS OPEN. PLACEMENT IS EXTERNAL: the moderator's contract rect decides
 * where the window sits; this component decides what it looks like.
 *
 * WIDTH (IONOS). `width` is the scale basis — every inset, gap, radius, the type and the controls
 * derive from it. prompt-simple HUGS its one line (user ruling 2026-11-26: "the width of
 * prompt-window, especially the single line prompt-window is based on what's the content in it,
 * it is not fixed"), from a MINIMUM (ruling 2026-11-30: "should have a minimum width from
 * starting") up to `width` (`fit-content` + `minWidth` + `maxWidth`), growing to the right from
 * `left`; past the cap the line ends in an ellipsis. prompt-full is FIXED at `width` (ruling
 * 2026-11-30: "should not grow width during inputting, it increases the height for a longer text,
 * but has a maximum 3 lines limitation"): it grows UP one line at a time to its 3-line clamp.
 * STRATO renders at `width`.
 *
 * Sources: Figma "Assets for AI" `StkUOHcGRMDXOZWT0E2nft`
 *   prompt-simple  node 770:9547  440 x 56        aspect 7.857 (was 398:4507, 451 x 72)
 *   prompt-full    node 398:4489  420.11 x 163.42 aspect 2.571; surface, glow and type (15/20 at
 *                  440) from 770:9547
 */
import {
  PROMPT_WINDOW_BRANDS, aiGradient, type PromptWindowBrand,
} from './promptWindow.brands';
import {
  FlatIcon, SEND_SVG, ACTION_SVG,
  type AiIconName, type PromptAction, type SendGlyph,
} from './promptWindow.icons';
import { IONOS_AI_GRADIENT } from './ionos/tokens';
import { StratoPromptWindow, type StratoMotion } from './promptWindow.strato';

export interface PromptWindowProps extends StratoMotion {
  variant: 'prompt-simple' | 'prompt-full';
  brand: PromptWindowBrand;
  /** The window's copy. Comes from `texts.promptText` so market re-renders can translate it. */
  promptText: string;
  /**
   * `prompt-full` only. The design has exactly TWO outlined round icon buttons, so the count
   * is fixed and only the glyphs are open — that keeps the control row's width closed.
   */
  actions?: readonly [PromptAction, PromptAction];
  /** STRATO: the AI glyph inside the gradient badge (full) or the round AI button (simple). A star
   *  is not expressible here, by design. Ignored on IONOS: neither IONOS design draws a leading
   *  marker (770:9547 has none; 398:4489 never did). Kept so stored compositions still compile. */
  leadingIcon?: AiIconName | 'none';
  /** STRATO `prompt-full` only: the short uppercase context line beside the AI badge
   *  (e.g. "Anforderung KI Website-Generator"). Ignored on IONOS. */
  label?: string;
  /** Ignored. IONOS always draws the design's `filled-paper-plane` (Visual/KI-Senden, 770:9547);
   *  STRATO has no send button. Kept so stored compositions passing it still compile. */
  sendGlyph?: SendGlyph;
  /** px, from the contract rect (or the floating window's own rect): the scale basis of every
   *  inset, gap, radius, font and control. IONOS prompt-simple hugs its line between
   *  `SIMPLE.minOfW × width` and it; IONOS prompt-full and STRATO render at it. */
  width: number;
  /** px. The window is ALWAYS a floating entity — absolute, a direct child of the root — never
   *  placed inside an interface (a prompt inside an interface is a drawn field + an AI button). */
  left: number;
  bottom: number;
}

/** The window's own positioning: absolute, bottom-anchored. */
function placement(p: { left: number; bottom: number }): Record<string, string | number> {
  // zIndex: 100 — carried over from the retired `shared/floating-card.md` skeleton rule,
  // which used this exact value for this exact floating element. Z-ORDER IS GEOMETRY: the
  // component decides it here, the same way it decides padding/gaps/type ramp/radii, rather
  // than exposing it as a prop codegen could omit or contradict (that gap is what let an
  // un-z-indexed window lose a stacking fight to the interface panel drawn after it).
  return { position: 'absolute', left: p.left, bottom: p.bottom, zIndex: 100 };
}

/**
 * INSETS, GAPS AND RADII ARE RATIOS OF `p.width`, APPLIED IN PX — never CSS percentages.
 *
 * A CSS percentage re-bases itself against a box this component does not control, differently
 * for each property (all three measured in Chromium against these exact declarations):
 *   - `padding`: percentages resolve against the CONTAINING BLOCK's width — on every side,
 *     top/bottom included. This window is `position:absolute` directly under the composition's
 *     root `AbsoluteFill`, so that block is the 1280px CANVAS, not the ~484px window, and
 *     `4.94%` painted 63.2px per side instead of 23.9px. That 2.6x over-pad on all four sides
 *     IS the original production defect this template exists to remove ("over-padded, content
 *     as a centred island") — it was never LLM drift; the prose skeleton it replaced carried
 *     the same percentages and the same wrong explanation.
 *   - `gap`: percentages resolve against the container's OWN CONTENT box in that axis, so a
 *     percentage gap drifts with the padding (`4.4%` gave 17.0px under the inflated padding,
 *     19.7px under the correct one, against 21.3px intended). Worse, `prompt-full` is a column
 *     with `height:auto`: a percentage ROW gap against an indefinite block size resolves to
 *     ZERO, so its 3.71% gap contributed literally nothing, and `1.54%` between the two ring
 *     buttons resolved against their shrink-to-fit row and gave 1.25px instead of 7.45px.
 *   - `borderRadius`: percentages resolve horizontally against width but VERTICALLY AGAINST
 *     HEIGHT, so one measured corner becomes an ellipse — `3.09%` on 484x187 is 14.96px x
 *     5.78px, not the uniform 14.96px corner that was measured.
 * px off `p.width` is the only basis that reproduces the Figma measurement in any containing
 * block at any width. Every Figma ratio below is applied on that basis.
 */

/** prompt-simple ratios, node 770:9547 (440 x 56): the sheet's px over 440 (W) or 56 (H). H is
 *  derived from `width`, so both read the same basis — and neither from the hugged box width. */
export const SIMPLE = {
  aspect: 440 / 56,
  /** Where the text starts. Asymmetric by design: 22 on the left against the circle's 6. */
  padLeftOfW: 22 / 440,
  /** Top, right AND bottom: the send circle's inset. The 44/56 circle then fills the content
   *  height exactly, and `alignItems:'center'` keeps it centred. */
  insetOfH: 6 / 56,
  gapOfW: 12 / 440,
  /** Overpass Regular 15 / 20, one line. */
  fontOfH: 15 / 56,
  lineOfH: 20 / 56,
  /** Visual/KI-Senden, 44 x 44. */
  sendOfH: 44 / 56,
  /** The 22 x 22 `filled-paper-plane` frame in the 44 circle. The icon's 40-unit viewBox puts the
   *  glyph at 16.9 x 14.7 inside it, the sheet's 16.88 x 14.66. */
  glyphOfSend: 22 / 44,
  /** px, not a ratio — a pill is a pill at any width (the sheet's 999 paints the same). */
  radius: 9999,
  /** The hugged pill's MINIMUM width, so typing starts from a pill, not a stub (user ruling 2026-11-30): the
   *  design's chrome (22 inset + 12 gap + 44 send + 6 inset) plus a third of its 356 px text box, over 440:
   *  0.4606 of W, 202.7 px at 440. An empty or short prompt renders at it. */
  minOfW: (22 + 356 / 3 + 12 + 44 + 6) / 440,
} as const;

/** prompt-full ratios, all against WIDTH. Node 398:4489, except the type. */
export const FULL = {
  /** ONE value, all four sides — the design's inset is uniform. */
  padOfW: 0.0494,
  gapOfW: 0.0371,
  /** 770:9547's type, 15 / 20 at 440 — the same as prompt-simple at the same width, so both
   *  variants read as one design (was 398:4489's 0.0448 / 0.0556). */
  fontOfW: 15 / 440,
  lineOfW: 20 / 440,
  maxLines: 3,
  actionOfW: 0.0833,
  actionGapOfW: 0.0154,
  sendOfW: 0.084,
  glyphOfSend: 0.44,
  radiusOfW: 0.0309,
  ringPx: 1.5,
} as const;

/** Exported so a test can invoke it directly and inspect its own painted style — the same
 *  way Task 2's tests inspect AiIcon/FlatIcon. The composition uses it as a JSX tag.
 *
 *  `glyphRatio` is REQUIRED and carries no default on purpose. A default would be a THIRD
 *  copy of the same number next to `SIMPLE.glyphOfSend` and `FULL.glyphOfSend`, and it is
 *  what let both call sites silently stop reading the ratio tables — the same
 *  looks-authoritative-but-read-by-nothing split as the 135°/45° gradient drift. */
export function SendButton({ size, brand, glyph, glyphRatio }: {
  size: number; brand: PromptWindowBrand; glyph: SendGlyph; glyphRatio: number;
}) {
  return (
    // The CIRCLE carries the AI gradient; the GLYPH is flat, in the brand's on-gradient colour. `alignItems:'center'` on
    // the parent row is what gives equal clearance above and below — this button must never
    // carry its own vertical offset. On IONOS it is Visual/KI-Senden (770:9547): the sheet's
    // 59.47° gradient, no effect. STRATO never renders it (its window draws its own AI circle).
    <div style={{
      flex: 'none', height: size, aspectRatio: 1, borderRadius: 9999,
      background: brand === 'ionos' ? IONOS_AI_GRADIENT : aiGradient(brand),
      display: 'flex', alignItems: 'center', justifyContent: 'center',
    }}>
      <FlatIcon svg={SEND_SVG[glyph]} size={size * glyphRatio} colour={PROMPT_WINDOW_BRANDS[brand].onGradient} />
    </div>
  );
}

/** Exported for the same reason as SendButton: a test invokes it directly to inspect its own
 *  painted style. The composition uses it as a JSX tag.
 *
 *  `surface` is wired straight from `b.full.surface` — the same value the card itself paints —
 *  so the ring's centre cannot drift from the card (the invariant this component's tests pin).
 *  The card is now the solid #FFFFFF of 770:9547, so the centre is solid white: exactly what the
 *  former 0.88 glass layer composited to over a white card. The ring itself is unchanged. */
export function RingButton({ action, size, brand, ink, surface }: {
  action: PromptAction; size: number; brand: PromptWindowBrand; ink: string; surface: string;
}) {
  return (
    // Outlined round button: transparent centre with a gradient RING. The two-layer
    // background is what draws a gradient border without a gradient fill.
    <div style={{
      flex: 'none', width: size, height: size, borderRadius: 9999,
      border: `${FULL.ringPx}px solid transparent`,
      background: `linear-gradient(${surface},${surface}) padding-box, ${aiGradient(brand)} border-box`,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
    }}>
      <FlatIcon svg={ACTION_SVG[action]} size={size * FULL.glyphOfSend} colour={ink} />
    </div>
  );
}

export function PromptWindow(p: PromptWindowProps) {
  // STRATO is its own design (glow + glass + text glow; badge/label or pill + AI button), not a
  // recolour of the IONOS window. The motion props (StratoMotion) only exist there.
  if (p.brand === 'strato') {
    return (
      <StratoPromptWindow variant={p.variant} promptText={p.promptText} label={p.label}
        icon={p.leadingIcon && p.leadingIcon !== 'none' ? p.leadingIcon : 'filled-sparkles'}
        width={p.width} left={p.left} bottom={p.bottom}
        glow={p.glow} caret={p.caret} pulse={p.pulse} glowAngleDeg={p.glowAngleDeg} />
    );
  }
  const b = PROMPT_WINDOW_BRANDS[p.brand];
  // IONOS (770:9547): the send glyph is ALWAYS the filled paper plane and there is no leading
  // marker. `sendGlyph` / `leadingIcon` stay in the props type and are ignored here.
  const sendGlyph: SendGlyph = 'paper-plane';
  if (p.variant === 'prompt-simple') {
    const h = p.width / SIMPLE.aspect;   // height is DERIVED from `width`, never a prop
    const inset = h * SIMPLE.insetOfH;
    return (
      <div style={{
        ...placement(p),
        // hugs its line between the minimum and `width` (see the header)
        width: 'fit-content', minWidth: p.width * SIMPLE.minOfW, maxWidth: p.width,
        height: h, boxSizing: 'border-box',
        display: 'flex', alignItems: 'center', gap: p.width * SIMPLE.gapOfW,
        paddingTop: inset, paddingRight: inset,
        paddingBottom: inset, paddingLeft: p.width * SIMPLE.padLeftOfW,
        borderRadius: SIMPLE.radius,
        background: b.simple.surface,
        boxShadow: b.shadow,
      }}>
        {/* `1 1 auto`: its basis is its own text, so above the minimum the pill hugs it; at the
            minimum it takes the free space, keeping the send circle at the right inset; at the cap
            it shrinks (`minWidth: 0`) and the one line ends in an ellipsis. */}
        <span style={{
          flex: '1 1 auto', minWidth: 0, overflow: 'hidden',
          whiteSpace: 'nowrap', textOverflow: 'ellipsis',
          color: b.text, fontFamily: b.simple.face, fontWeight: 400,
          fontSize: h * SIMPLE.fontOfH, lineHeight: `${h * SIMPLE.lineOfH}px`,
        }}>{p.promptText}</span>
        <SendButton size={h * SIMPLE.sendOfH} brand={p.brand} glyph={sendGlyph}
          glyphRatio={SIMPLE.glyphOfSend} />
      </div>
    );
  }

  // prompt-full — FIXED width, NO height. The width is `width` for any copy, so typing never
  // widens it; the column grows from its own wrapped line count, anchored on `bottom` (it grows
  // UP), clamped at 3 lines, so 1/2/3 lines all fit exactly: under-fill and mid-glyph clipping
  // both become unrepresentable. Safe because the sales badge's Y_MIN derives from the
  // constant-shaped `salesReservedBand`, not from this live rect; the moderator sizes its footprint
  // by the copy's line count at this full text box.
  const actions = p.actions ?? (['edit', 'regenerate'] as const);
  return (
    <div style={{
      ...placement(p),
      width: p.width, boxSizing: 'border-box',
      display: 'flex', flexDirection: 'column', gap: p.width * FULL.gapOfW,
      padding: p.width * FULL.padOfW, borderRadius: p.width * FULL.radiusOfW,
      background: b.full.surface,
      boxShadow: b.shadow,
    }}>
      {/* `minHeight`: one line even before the first character, so typing never moves the card. */}
      <span style={{
        display: '-webkit-box', WebkitLineClamp: FULL.maxLines,
        WebkitBoxOrient: 'vertical', overflow: 'hidden',
        color: b.text, fontFamily: b.full.face, fontWeight: 400,
        fontSize: p.width * FULL.fontOfW,
        lineHeight: `${p.width * FULL.lineOfW}px`, minHeight: p.width * FULL.lineOfW,
      }}>{p.promptText}</span>
      {/* `gap` is a floor, not a spacing: at the fixed width `space-between` gives far more. It
          only shows on a very narrow `width`, where the send circle would otherwise touch the
          second ring. Same value as between the rings. */}
      <div style={{
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        gap: p.width * FULL.actionGapOfW,
      }}>
        <span style={{ display: 'flex', gap: p.width * FULL.actionGapOfW }}>
          {actions.map((a) => (
            <RingButton key={a} action={a} size={p.width * FULL.actionOfW}
              brand={p.brand} ink={b.text} surface={b.full.surface} />
          ))}
        </span>
        <SendButton size={p.width * FULL.sendOfW} brand={p.brand} glyph={sendGlyph}
          glyphRatio={FULL.glyphOfSend} />
      </div>
    </div>
  );
}
