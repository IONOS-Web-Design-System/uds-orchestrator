import { describe, it, expect } from 'vitest';
import type { ReactElement } from 'react';
import { PromptWindow, RingButton, SendButton, FULL } from '../PromptWindow';
import { ACTION_SVG, AiIcon, FlatIcon, SEND_SVG } from '../promptWindow.icons';
import { PROMPT_WINDOW_BRANDS } from '../promptWindow.brands';

const W = 483.6;

/** `ReactElement`'s P defaults to `unknown` in @types/react 19, so a bare cast makes
 *  `.props` unreadable and tsc fails TS18046. These tests read only `style` and
 *  `children`, so name that shape once. */
type StyledEl = ReactElement<{ style?: Record<string, unknown>; children?: unknown }>;

const render = (over: Record<string, unknown> = {}) =>
  PromptWindow({
    variant: 'prompt-full', brand: 'ionos',
    promptText: 'Erstelle eine moderne Website für ein Bistro',
    actions: ['edit', 'regenerate'], leadingIcon: 'filled-sparkles',
    sendGlyph: 'arrow', width: W, left: 0, bottom: 100, ...over,
  } as Parameters<typeof PromptWindow>[0]) as StyledEl;

function walk(el: unknown, out: StyledEl[] = []): StyledEl[] {
  if (!el || typeof el !== 'object') return out;
  const node = el as StyledEl;
  if (node.props) out.push(node);
  const c = node.props?.children;
  if (Array.isArray(c)) c.forEach((k) => walk(k, out));
  else if (c) walk(c, out);
  return out;
}

/** The direct children of an element, flattened, non-elements dropped. Child COMPONENTS
 *  appear unexpanded — their `props` are what the composition passed them. */
function kids(el: StyledEl): StyledEl[] {
  const c = el.props?.children;
  return (Array.isArray(c) ? c : [c]).filter(
    (k): k is StyledEl => !!k && typeof k === 'object',
  );
}

describe('prompt-full geometry', () => {
  it('sets NO height — the column grows from its own content', () => {
    const style = render().props.style as Record<string, unknown>;
    expect(style.height).toBeUndefined();
    expect(style.minHeight).toBeUndefined();
    expect(style.flexDirection).toBe('column');
    expect(style.bottom).toBe(100);       // bottom-anchored, so it grows UPWARD
    expect(style.top).toBeUndefined();
  });

  it('its width is FIXED at `width` for any copy: it never hugs and never grows while typing', () => {
    // R4 user ruling 2026-11-30: "The multiple-line prompt window should not grow width during inputting, it increases
    // the height for a longer text, but has a maximum 3 lines limitation." (It hugged its content up to `width`
    // before.) The moderator's footprint estimate already assumed this box: the text box at the full width.
    const texts = [
      '',                                                                   // typing not started
      'Logo',                                                               // one short line
      'Erstelle eine moderne Website für ein Bistro',                       // one line
      'Erstelle eine moderne Website für mein Bistro am Marktplatz mit Speisekarte, Öffnungszeiten und Online-Reservierung', // three
      'Erstelle eine moderne Website für mein Bistro am Marktplatz mit Speisekarte, Öffnungszeiten, Online-Reservierung, Galerie, Anfahrt und einem Blog über die Küche', // past three: clamped
    ];
    for (const promptText of texts) {
      const style = render({ promptText }).props.style as Record<string, unknown>;
      expect(style.width, promptText).toBe(W);
      expect(style.maxWidth).toBeUndefined();
      expect(style.minWidth).toBeUndefined();
      expect(style.boxSizing).toBe('border-box');
      expect(style.left).toBe(0);
      expect(style.right).toBeUndefined();
    }
  });

  it('grows UP one line at a time while typing and stops at 3 lines: no height, bottom-anchored, 3-line clamp', () => {
    // The card's height is its content's: 2·pad + n·line + gap + controls for n wrapped lines (the text box is the
    // fixed width's), clamped at FULL.maxLines. Chromium measured 128.28 / 150.27 / 172.25 px for 1 / 2 / 3 lines at
    // W 483.6 under preflight (moderator highlight.ts); the arithmetic gives 128.33 / 150.31 / 172.29.
    const style = render().props.style as Record<string, unknown>;
    for (const k of ['height', 'minHeight', 'maxHeight']) expect(style[k], k).toBeUndefined();
    expect(style.bottom).toBe(100);
    const text = walk(render()).find((n) => typeof n.props?.children === 'string')!.props.style as Record<string, unknown>;
    expect(text.WebkitLineClamp).toBe(FULL.maxLines);
    expect(FULL.maxLines).toBe(3);
    const pad = W * FULL.padOfW, gap = W * FULL.gapOfW, line = W * FULL.lineOfW;
    const controls = Math.max(W * FULL.actionOfW, W * FULL.sendOfW);
    const at = (n: number) => pad * 2 + Math.min(n, FULL.maxLines) * line + gap + controls;
    [128.33, 150.31, 172.29].forEach((h, i) => expect(at(i + 1)).toBeCloseTo(h, 1));
    expect(at(2) - at(1)).toBeCloseTo(line, 9);
    expect(at(3) - at(2)).toBeCloseTo(line, 9);
    expect(at(4)).toBe(at(3));
    expect(at(9)).toBe(at(3));
  });

  it('an empty prompt is already one line tall, so the first typed character does not move the card', () => {
    // Measured in Chromium (gallery PromptWindow-full-strip): with no text the span had no line box and the card was
    // one 20 px line shorter than with one word, so typing started with a jump. The text keeps one line as a minimum.
    for (const promptText of ['', 'Logo']) {
      const text = walk(render({ promptText })).find((n) => n.type === 'span' && n.props?.style?.WebkitLineClamp)!;
      const s = text.props.style as Record<string, unknown>;
      expect(s.minHeight as number).toBeCloseTo(W * FULL.lineOfW, 9);
      expect(s.minHeight as number).toBeCloseTo(parseFloat(String(s.lineHeight)), 9);
    }
  });

  it('RESOLVES padding to px off its own width — one value, all four sides', () => {
    // The defect this replaced: `padding:'4.94%'` resolves against the CONTAINING BLOCK's
    // width, not the element's own — and for this absolutely-positioned window that block is
    // the root AbsoluteFill's 1280px canvas, so it painted 63.2px per side (measured in
    // Chromium) instead of 23.9px. The old assertion read the declaration STRING and did its
    // own arithmetic on it, so nothing in the suite observed what CSS computed. A NUMBER is
    // what makes that observable without a browser: it is already the resolved px.
    const style = render({ width: 484 }).props.style as Record<string, unknown>;
    expect(typeof style.padding).toBe('number');            // px — never a '%' string
    expect(style.padding as number).toBeCloseTo(23.9, 1);   // 0.0494 * 484, uniform
    expect(style.padding as number).toBeCloseTo(484 * FULL.padOfW, 6);  // the ratio, not a literal
    // ...and it tracks `width`, so it is right in any containing block at any width.
    const half = render({ width: 242 }).props.style as Record<string, unknown>;
    expect(half.padding as number).toBeCloseTo(11.95, 1);
  });

  it('RESOLVES the column gap to px — a percentage row-gap here resolves to ZERO', () => {
    // `gap` percentages resolve against the container's own content box in that axis. This card
    // is a column with `height:auto`, so the block axis is INDEFINITE and Chromium resolved
    // `3.71%` to 0px: the card was 18px short as well as over-padded, and the two Figma bands
    // touched. px off the width is what the ratio always meant.
    const style = render({ width: 484 }).props.style as Record<string, unknown>;
    expect(typeof style.gap).toBe('number');
    expect(style.gap as number).toBeCloseTo(17.96, 1);      // 0.0371 * 484
    expect(style.gap as number).toBeCloseTo(484 * FULL.gapOfW, 6);
  });

  it('RESOLVES the corner radius to px — a percentage radius is an ellipse, not a corner', () => {
    // `borderRadius` percentages resolve horizontally against width but VERTICALLY against
    // height, so `3.09%` on this 484x187 card is a 14.96 x 5.78 ELLIPSE (confirmed by
    // hit-testing the corner in Chromium: the px box clips the corner point, the % box does
    // not). One measured radius must therefore be one px value.
    const style = render({ width: 484 }).props.style as Record<string, unknown>;
    expect(typeof style.borderRadius).toBe('number');
    expect(style.borderRadius as number).toBeCloseTo(14.96, 1);   // 0.0309 * 484
  });

  it('RESOLVES the ring-button gap to px — the percentage resolved against a shrink-to-fit row', () => {
    // `1.54%` resolved against the action row's OWN content box, and that row shrink-wraps its
    // two buttons (81px), so Chromium painted 1.25px — the two rings all but touching — instead
    // of 7.45px.
    const controls = walk(render({ width: 484 })).find(
      (n) => (n.props?.style as Record<string, unknown> | undefined)?.justifyContent === 'space-between',
    );
    const group = kids(controls!).find(
      (n) => typeof (n.props?.style as Record<string, unknown> | undefined)?.gap !== 'undefined',
    );
    const gap = (group!.props.style as Record<string, unknown>).gap;
    expect(typeof gap).toBe('number');
    expect(gap as number).toBeCloseTo(7.45, 1);            // 0.0154 * 484
  });

  it('lets NO percentage padding or width survive anywhere in the tree', () => {
    // Padding is the one property whose percentage silently re-bases against the CANVAS (the
    // containing block), so a '%' here is never recoverable by scaling and never visible in a
    // ratio assertion. Width too, now that the card hugs its content (`fit-content` + a px cap).
    // `gap` and `borderRadius` percentages resolve against the element's own box, so they are
    // legitimate CSS — this component still uses px for them, for the separate reasons
    // documented on FULL, but they are not banned.
    const trees = [
      ...walk(render()),
      ...walk(RingButton({ action: 'edit', size: 40, brand: 'ionos', ink: '#001B41', surface: '#FFFFFF' }) as StyledEl),
    ];
    for (const node of trees) {
      const style = (node.props?.style ?? {}) as Record<string, unknown>;
      for (const [key, value] of Object.entries(style)) {
        if (!/^(padding|width|maxWidth|minWidth)/i.test(key)) continue;
        expect(String(value)).not.toContain('%');
      }
    }
  });

  it('derives its 3-line height from the ratio table and is SHORTER when the copy is shorter', () => {
    // The component sets NO height — the browser computes it from the wrapped line count, and
    // jsdom has no layout, so this asserts the ARITHMETIC the component's own ratio table
    // produces. Every input is read from FULL, so a changed ratio fails here instead of passing
    // against a literal copied out of the spec. (With the old CSS percentages Chromium measured
    // 247.75px at width 484: 63.2px padding per side and a collapsed 0px gap.)
    const pad = W * FULL.padOfW, gap = W * FULL.gapOfW, line = W * FULL.lineOfW;
    const controls = Math.max(W * FULL.actionOfW, W * FULL.sendOfW);
    const at = (n: number) => pad * 2 + n * line + gap + controls;
    // R10: prompt-full takes 770:9547's 20/440 line (was 398:4489's 0.0556), so 3 lines are
    // ~15px shorter than the old 187.0 box and than the moderator's current contract h
    // (0.1961 * 960 = 188.3). Bottom-anchored with no height, the card under-fills that rect; it
    // never overflows it.
    expect(at(FULL.maxLines)).toBeCloseTo(172.3, 1);
    expect(at(FULL.maxLines)).toBeLessThan(188.3);
    expect(at(1)).toBeLessThan(at(FULL.maxLines) - 40); // two 22px lines shorter
  });

  it('clamps the text at 3 lines instead of hard-clipping a glyph', () => {
    const text = walk(render()).find((n) => typeof n.props?.children === 'string');
    const s = text!.props.style as Record<string, unknown>;
    expect(s.display).toBe('-webkit-box');
    expect(s.WebkitLineClamp).toBe(3);
    expect(s.WebkitBoxOrient).toBe('vertical');
    expect(s.overflow).toBe('hidden');
    // The new design's type (770:9547) on both variants (R10): Overpass Regular 15/20 at 440,
    // `text/base` #001B41, px off `width`. (Was 398:4489's own 0.0448 / 0.0556 of W.)
    expect(s.fontFamily).toBe('Overpass');
    expect(s.fontWeight).toBe(400);
    expect(s.color).toBe('#001B41');
    expect(s.fontSize as number).toBeCloseTo(W * 15 / 440, 6);
    expect(parseFloat(String(s.lineHeight))).toBeCloseTo(W * 20 / 440, 6);
    expect(String(s.lineHeight)).toMatch(/px$/);
    const at440 = walk(render({ width: 440 })).find((n) => typeof n.props?.children === 'string')!
      .props.style as Record<string, unknown>;
    expect(at440.fontSize as number).toBeCloseTo(15, 6);
    expect(parseFloat(String(at440.lineHeight))).toBeCloseTo(20, 6);
  });

  it('sets the same type as prompt-simple at the same width — one visual approach', () => {
    // The reviewer measured 21.7px (full) against 16.5px (simple) at W 484 before R10.
    const textStyle = (variant: 'prompt-simple' | 'prompt-full') =>
      walk(render({ variant, width: 484 })).find((n) => typeof n.props?.children === 'string')!
        .props.style as Record<string, unknown>;
    const full = textStyle('prompt-full'), simple = textStyle('prompt-simple');
    expect(full.fontSize as number).toBeCloseTo(simple.fontSize as number, 6);
    expect(parseFloat(String(full.lineHeight))).toBeCloseTo(parseFloat(String(simple.lineHeight)), 6);
    expect(full.fontSize as number).toBeCloseTo(16.5, 1);
  });

  it('puts the send button IN the control row, not centred on the card', () => {
    const row = walk(render()).find((n) => {
      const s = n.props?.style as Record<string, unknown> | undefined;
      return s?.justifyContent === 'space-between' && s?.display === 'flex';
    });
    expect(row).toBeDefined();
    // The button must be inside the row — prod floated it at the card's vertical centre.
    // Its element carries a `glyph` prop, which nothing else in the tree has.
    const send = walk(row).find((n) => 'glyph' in (n.props ?? {}));
    expect(send).toBeDefined();
    // Sized AND glyph-scaled off FULL's ratio table — the send button must not inherit
    // prompt-simple's numbers or a hardcoded component default.
    expect((send!.props as { glyphRatio: number }).glyphRatio).toBe(FULL.glyphOfSend);
    expect((row!.props.style as Record<string, unknown>).alignItems).toBe('center');
    // ...and NOT a direct child of the card, which is what "centred on the card" looked like.
    expect(kids(render()).some((n) => 'glyph' in (n.props ?? {}))).toBe(false);
  });

  it('wires exactly two ring buttons, sized off the width ratio', () => {
    const rings = walk(render()).filter((n) => n.type === RingButton);
    expect(rings).toHaveLength(2);
    const props = rings[0].props as { action: string; size: number; ink: string; surface: string };
    expect(props.size).toBeCloseTo(W * 0.0833, 3);
    expect(props.action).toBe('edit');
    expect(props.ink).toBe('#001B41');
    // The ring's padding-box centre IS the card's surface — read from the brand table, so it can
    // never drift from it. The card is now the design's solid #FFFFFF (was 0.88 glass), so the
    // centre is solid white too: exactly what the old 0.88 layer composited to over white.
    expect(props.surface).toBe(PROMPT_WINDOW_BRANDS.ionos.full.surface);
    expect(props.surface).toBe('#FFFFFF');
    expect((rings[1].props as { action: string }).action).toBe('regenerate');
  });

  it('prompt-full keeps its two outlined action buttons', () => {
    // Count and ring style unchanged from origin/main (values read off the base commit's render
    // at W=484). The ONLY difference is the padding-box layer's colour: it follows the card's
    // surface, which went from rgba(255,255,255,0.88) to the solid #FFFFFF.
    const rings = walk(render({ width: 484 })).filter((n) => n.type === RingButton);
    expect(rings).toHaveLength(2);
    expect(rings.map((r) => (r.props as { action: string }).action)).toEqual(['edit', 'regenerate']);
    for (const ring of rings) {
      const painted = RingButton(ring.props as Parameters<typeof RingButton>[0]) as StyledEl;
      expect(painted.props.style).toEqual({
        flex: 'none', width: 484 * 0.0833, height: 484 * 0.0833, borderRadius: 9999,
        border: '1.5px solid transparent',
        background: 'linear-gradient(#FFFFFF,#FFFFFF) padding-box, linear-gradient(45deg, #095BB1, #D746F5) border-box',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      });
      const glyph = painted.props.children as StyledEl;
      expect(glyph.type).toBe(FlatIcon);
      const action = (ring.props as { action: 'edit' | 'regenerate' }).action;
      expect(glyph.props).toEqual({ svg: ACTION_SVG[action], size: 484 * 0.0833 * 0.44, colour: '#001B41' });
    }
    // The ring group is the base commit's, unchanged. The control row gained only a `gap` floor
    // (the ring gap): a hugged narrow card otherwise lets the send circle touch the second ring
    // (measured in Chromium: 0px between them on a one-word card). At the cap, space-between wins.
    const row = walk(render({ width: 484 })).find(
      (n) => (n.props?.style as Record<string, unknown> | undefined)?.justifyContent === 'space-between',
    )!;
    expect(row.props.style).toEqual({
      display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 484 * 0.0154,
    });
    expect(kids(row)[0]!.props.style).toEqual({ display: 'flex', gap: 484 * 0.0154 });
  });

  it('prompt-full submit is the paper plane', () => {
    // On IONOS `sendGlyph` is ignored: a stored composition passing "arrow" still compiles and now
    // shows the design's filled paper plane (Visual/KI-Senden, 770:9547).
    for (const sendGlyph of ['arrow', 'paper-plane', undefined] as const) {
      const send = walk(render({ sendGlyph })).find((n) => n.type === SendButton)!;
      expect((send.props as { glyph: string }).glyph, String(sendGlyph)).toBe('paper-plane');
      const painted = SendButton(send.props as Parameters<typeof SendButton>[0]) as StyledEl;
      const glyph = painted.props.children as StyledEl;
      expect((glyph.props as { svg: string }).svg).toBe(SEND_SVG['paper-plane']);
      expect((painted.props.style as Record<string, unknown>).background)
        .toBe('linear-gradient(59.47deg, #095BB1 0%, #D746F5 100%)');
    }
  });

  it('keeps its multi-line layout: text, then the control row — no leading marker, as in 398:4489', () => {
    // The 398:4489 card never drew a leading AI marker on IONOS; that stays so. `leadingIcon`
    // remains in the props type (STRATO reads it) and does not change this layout.
    for (const leadingIcon of ['filled-sparkles', 'none', undefined] as const) {
      const tree = render({ leadingIcon });
      expect(walk(tree).some((n) => n.type === AiIcon)).toBe(false);
      expect(kids(tree).map((n) => n.type)).toEqual(['span', 'div']);
    }
  });

  it('paints a ring button as a gradient ring around a surface-coloured centre', () => {
    // The TEST invokes the sub-component directly; the composition uses a `<RingButton/>` tag.
    const el = RingButton({
      action: 'edit', size: 40, brand: 'ionos', ink: '#001B41', surface: '#FFFFFF',
    }) as StyledEl;
    const s = el.props.style as Record<string, unknown>;
    expect(s.border).toBe('1.5px solid transparent');
    expect(String(s.background)).toContain('linear-gradient(#FFFFFF,#FFFFFF) padding-box');
    expect(String(s.background)).toContain('linear-gradient(45deg, #095BB1, #D746F5) border-box');
    expect(s.borderRadius).toBe(9999);
    const glyph = walk(el).find((n) => (n.props as { svg?: string })?.svg === ACTION_SVG.edit);
    expect((glyph!.props as { colour: string }).colour).toBe('#001B41');
  });

  it('defaults actions to edit + regenerate', () => {
    const actions = walk(render({ actions: undefined }))
      .filter((n) => n.type === RingButton)
      .map((n) => (n.props as { action: string }).action);
    expect(actions).toEqual(['edit', 'regenerate']);
  });

  it('sets its own zIndex — 100, carried from the retired floating-card rule for this exact element — so codegen has no way to leave it un-stacked', () => {
    const style = render().props.style as Record<string, unknown>;
    expect(style.zIndex).toBe(100);
  });

  it('takes the new design surface: solid surface/base white with the light AI glow, no glass', () => {
    // 770:9547's material on both IONOS variants (the old one was 0.88 glass + blur(14px)). A
    // backdrop blur behind an opaque fill is a no-op, so none is emitted.
    const style = render().props.style as Record<string, unknown>;
    expect(style.background).toBe('#FFFFFF');
    expect(style.backdropFilter).toBeUndefined();
    expect(style.boxShadow).toBe('0px 0px 24px 0px rgba(215,70,245,0.35)');
  });
});
