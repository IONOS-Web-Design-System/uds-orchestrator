import { describe, it, expect } from 'vitest';
import type { ReactElement } from 'react';
import { PromptWindow, SendButton, SIMPLE } from '../PromptWindow';
import { AiIcon, SEND_SVG } from '../promptWindow.icons';

const W = 440;                         // the Figma node 770:9547 is 440 x 56
const H = W / SIMPLE.aspect;           // 56px

/** `ReactElement`'s P defaults to `unknown` in @types/react 19, so a bare cast makes
 *  `.props` unreadable and tsc fails TS18046. These tests read only `style` and
 *  `children`, so name that shape once. */
type StyledEl = ReactElement<{ style?: Record<string, unknown>; children?: unknown }>;

const render = (over: Partial<Parameters<typeof PromptWindow>[0]> = {}) =>
  PromptWindow({
    variant: 'prompt-simple', brand: 'ionos',
    promptText: 'Erstelle eine moderne App',
    leadingIcon: 'filled-sparkles', sendGlyph: 'arrow',
    width: W, left: 0, bottom: 100, ...over,
  } as Parameters<typeof PromptWindow>[0]) as StyledEl;

/** Depth-first walk of a returned element tree. Child COMPONENTS appear unexpanded — their
 *  `props` are what the composition passed them, which is exactly what these tests assert. */
function walk(el: unknown, out: StyledEl[] = []): StyledEl[] {
  if (!el || typeof el !== 'object') return out;
  const node = el as StyledEl;
  if (node.props) out.push(node);
  const c = node.props?.children;
  if (Array.isArray(c)) c.forEach((k) => walk(k, out));
  else if (c) walk(c, out);
  return out;
}

/** The direct children of an element, flattened, non-elements dropped. */
function kids(el: StyledEl): StyledEl[] {
  const c = el.props?.children;
  return (Array.isArray(c) ? c : [c]).filter(
    (k): k is StyledEl => !!k && typeof k === 'object',
  );
}

const sendOf = (el: StyledEl) => kids(el).find((n) => n.type === SendButton)!;
type SendProps = { size: number; glyph: string; glyphRatio: number; style?: unknown };

describe('prompt-simple geometry', () => {
  it('prompt-simple derives its height from 440/56, not from a prop', () => {
    expect(SIMPLE.aspect).toBe(440 / 56);               // node 770:9547
    const style = render().props.style as Record<string, unknown>;
    expect(style.height as number).toBeCloseTo(56, 6);
    // ...and from `width` at any other width: the height never follows the hugged content.
    const wide = render({ width: 483.6 }).props.style as Record<string, unknown>;
    expect(wide.height as number).toBeCloseTo(483.6 * 56 / 440, 6);   // 61.55
  });

  it('hugs its content up to `width` — the width prop is the maximum, not the box width', () => {
    // User ruling 2026-11-26: "the width of prompt-window, especially the single line
    // prompt-window is based on what's the content in it, it is not fixed." `width` stays the
    // scale basis (every inset, the type and the circle derive from it) AND the cap.
    const style = render().props.style as Record<string, unknown>;
    expect(style.maxWidth).toBe(W);
    expect(style.width).toBe('fit-content');
    expect(style.width).not.toBe(W);
    expect(style.boxSizing).toBe('border-box');          // the cap includes the insets
  });

  it('starts from a pill, not a stub: a minimum width of the chrome plus a third of the design\'s text box', () => {
    // R4 user ruling 2026-11-30: "the auto width growing single prompt window should have a minimum width from
    // starting". 770:9547 at 440: 22 (text inset) + 356 (text box) + 12 (gap) + 44 (send) + 6 (inset). The minimum
    // keeps the chrome and a third of the text box: (22 + 356/3 + 12 + 44 + 6) / 440 = 0.4606 of W, 202.7 px at 440.
    expect(SIMPLE.minOfW).toBeCloseTo((22 + 356 / 3 + 12 + 44 + 6) / 440, 12);
    for (const width of [W, 483.6, 300]) {
      const style = render({ width }).props.style as Record<string, unknown>;
      expect(style.minWidth as number).toBeCloseTo(width * SIMPLE.minOfW, 6);
      expect(style.minWidth as number).toBeLessThan(style.maxWidth as number);
    }
    expect((render().props.style as Record<string, unknown>).minWidth as number).toBeCloseTo(202.67, 2);
    // An empty prompt (typing not started) or a few letters: the hugged box (fit-content) is the chrome plus the text,
    // under the minimum, so the pill renders AT the minimum. Empty: 84 px of chrome < 202.7.
    for (const promptText of ['', 'Erst']) {
      const style = render({ promptText }).props.style as Record<string, unknown>;
      const send = sendOf(render({ promptText })).props as SendProps;
      const chrome = (style.paddingLeft as number) + (style.gap as number) + send.size + (style.paddingRight as number);
      expect(chrome).toBeCloseTo(84, 6);
      // 'Erst' is ~26 px of 15 px Overpass (advance < 0.6 em a letter): far under a third of the 356 px text box
      expect(chrome + promptText.length * 0.6 * 15).toBeLessThan(style.minWidth as number);
    }
  });

  it('the text fills the pill at its minimum, so the send circle sits at the right end from the first frame', () => {
    // `flex-grow 1`: at the minimum the span takes the free space and the circle stays at the right inset; above it the
    // span's basis is its own text (fit-content), so nothing is free and the pill hugs; at the cap it shrinks
    // (`minWidth: 0`) and the one line ends in an ellipsis.
    const text = walk(render({ promptText: '' })).find((n) => n.type === 'span')!;
    const s = text.props.style as Record<string, unknown>;
    expect(s.flex).toBe('1 1 auto');
    expect(s.minWidth).toBe(0);
  });

  it('RESOLVES the measured insets to px — the text starts at 22/440 of W, the circle sits 6/56 of H in', () => {
    // The defect this template replaced: `padding:'0 1.77% 0 5.76%'` resolves against the
    // CONTAINING BLOCK's width, not the element's own. This bar is absolutely positioned under
    // the root AbsoluteFill, so Chromium painted the insets off the 1280px canvas. Numbers ARE the
    // resolved px, so they can be asserted with no layout engine.
    const style = render().props.style as Record<string, unknown>;
    expect(style.padding).toBeUndefined();                        // no shorthand, so no '%' string
    expect(style.paddingLeft as number).toBeCloseTo(22, 6);       // 22/440 of W
    expect(style.paddingTop as number).toBeCloseTo(6, 6);         // 6/56 of H
    expect(style.paddingRight as number).toBeCloseTo(6, 6);
    expect(style.paddingBottom as number).toBeCloseTo(6, 6);
    expect(style.paddingLeft as number).toBeCloseTo(W * SIMPLE.padLeftOfW, 6);
    expect(style.paddingRight as number).toBeCloseTo(H * SIMPLE.insetOfH, 6);
    // ...and it tracks `width`, so it is right in any containing block at any width.
    const dbl = render({ width: 880 }).props.style as Record<string, unknown>;
    expect(dbl.paddingLeft as number).toBeCloseTo(44, 6);
    expect(dbl.paddingRight as number).toBeCloseTo(12, 6);
  });

  it('RESOLVES the row gap to px off the width, not against a padding-dependent content box', () => {
    // `gap` percentages resolve against the container's own CONTENT box, so a percentage gap
    // moves with the padding. px off `width` is the only stable reading.
    const style = render().props.style as Record<string, unknown>;
    expect(typeof style.gap).toBe('number');
    expect(style.gap as number).toBeCloseTo(12, 6);               // 12/440 of W
    expect(style.gap as number).toBeCloseTo(W * SIMPLE.gapOfW, 6);
  });

  it('keeps the pill radius in px — a percentage radius would be an ellipse', () => {
    // `borderRadius` percentages resolve horizontally against width and VERTICALLY against
    // height, so a percentage could never express this pill. 9999px can.
    const style = render().props.style as Record<string, unknown>;
    expect(style.borderRadius).toBe(9999);
  });

  it('lets NO percentage padding or width survive anywhere in the tree', () => {
    // Padding is the one property whose percentage silently re-bases against the CANVAS (the
    // containing block), so a '%' there is unrecoverable and invisible to a ratio assertion.
    // Width too, now that the box hugs its content: `fit-content` + a px cap, never a percentage.
    const trees = [
      ...walk(render()),
      ...walk(SendButton({ size: 44, brand: 'ionos', glyph: 'paper-plane', glyphRatio: SIMPLE.glyphOfSend }) as StyledEl),
    ];
    for (const node of trees) {
      const style = (node.props?.style ?? {}) as Record<string, unknown>;
      for (const [key, value] of Object.entries(style)) {
        if (!/^(padding|width|maxWidth|minWidth)/i.test(key)) continue;
        expect(String(value)).not.toContain('%');
      }
    }
  });

  it('anchors on `bottom` and `left` and never sets a clipping overflow — it grows to the right', () => {
    const style = render().props.style as Record<string, unknown>;
    expect(style.position).toBe('absolute');
    expect(style.bottom).toBe(100);
    expect(style.left).toBe(0);
    expect(style.top).toBeUndefined();
    expect(style.right).toBeUndefined();
    expect(style.overflow).toBeUndefined();
  });

  it('send circle is 44/56 of H with a 6/56 inset', () => {
    const style = render().props.style as Record<string, unknown>;
    const send = sendOf(render()).props as SendProps;
    expect(send.size).toBeCloseTo(44, 6);
    expect(send.size).toBeCloseTo(H * SIMPLE.sendOfH, 6);
    // The same 6/56 inset on top, right and bottom: the circle fills the bar's content height
    // exactly, so `alignItems:'center'` gives equal clearance above and below.
    expect((style.height as number) - (style.paddingTop as number) - (style.paddingBottom as number))
      .toBeCloseTo(send.size, 6);
    // The sheet's horizontal budget at the full width: 22 + text 356 + gap 12 + circle 44 + 6.
    expect(W - (style.paddingLeft as number) - (style.gap as number) - send.size - (style.paddingRight as number))
      .toBeCloseTo(356, 6);
    // The button cannot carry its own vertical offset: it receives NO style prop at all.
    expect(send.style).toBeUndefined();
    // The call site reads the ratio table, not FULL's or a component default.
    expect(send.glyphRatio).toBe(SIMPLE.glyphOfSend);
    expect(SIMPLE.glyphOfSend).toBe(22 / 44);
    expect(style.alignItems).toBe('center');
    expect(style.flexDirection).toBeUndefined();
  });

  it('renders the send circle as Visual/KI-Senden: the 59.47° AI gradient with a flat white 22px glyph', () => {
    // Invoking the sub-component directly is the TEST reaching in; the composition above
    // still uses a `<SendButton/>` JSX tag.
    const el = SendButton({
      size: 44, brand: 'ionos', glyph: 'paper-plane', glyphRatio: SIMPLE.glyphOfSend,
    }) as StyledEl;
    const s = el.props.style as Record<string, unknown>;
    expect(s.background).toBe('linear-gradient(59.47deg, #095BB1 0%, #D746F5 100%)');
    expect(s.aspectRatio).toBe(1);
    expect(s.height).toBe(44);
    expect(s.borderRadius).toBe(9999);
    expect(s.boxShadow).toBeUndefined();                           // "no effect"
    expect(s.marginTop).toBeUndefined();
    expect(s.alignSelf).toBeUndefined();
    const glyph = el.props.children as StyledEl;
    expect((glyph.props as { colour: string }).colour).toBe('#FFFFFF');
    expect((glyph.props as { size: number }).size).toBeCloseTo(22, 6);
    expect((glyph.props as { svg: string }).svg).toBe(SEND_SVG['paper-plane']);
  });

  it('ionos ignores sendGlyph: arrow still renders the paper plane', () => {
    // Stored compositions pass `sendGlyph="arrow"` and recompile against fresh templates on a
    // re-render: they must still compile AND now show the design's filled paper plane.
    for (const sendGlyph of ['arrow', 'paper-plane', undefined] as const) {
      const send = sendOf(render({ sendGlyph }));
      expect((send.props as SendProps).glyph, String(sendGlyph)).toBe('paper-plane');
      const painted = SendButton(send.props as Parameters<typeof SendButton>[0]) as StyledEl;
      const glyph = painted.props.children as StyledEl;
      expect((glyph.props as { svg: string }).svg).toBe(SEND_SVG['paper-plane']);
      expect((glyph.props as { svg: string }).svg).not.toBe(SEND_SVG.arrow);
    }
  });

  it('sets one line of Overpass 15/20 #001B41 that ends in an ellipsis at the cap and never wraps', () => {
    const text = walk(render()).find((n) => n.props?.children === 'Erstelle eine moderne App');
    const s = text!.props.style as Record<string, unknown>;
    expect(s.whiteSpace).toBe('nowrap');
    expect(s.textOverflow).toBe('ellipsis');
    expect(s.overflow).toBe('hidden');
    // Content-sized above the minimum (the box hugs this span), filling the pill at it; past the cap it shrinks
    // (`minWidth: 0`) and the ellipsis takes over.
    expect(s.flex).toBe('1 1 auto');
    expect(s.minWidth).toBe(0);
    expect(s.fontFamily).toBe('Overpass');
    expect(s.fontWeight).toBe(400);
    expect(s.color).toBe('#001B41');
    expect(s.fontSize as number).toBeCloseTo(15, 6);
    expect(parseFloat(String(s.lineHeight))).toBeCloseTo(20, 6);
    expect(String(s.lineHeight)).toMatch(/px$/);
    expect(s.fontSize as number).toBeCloseTo(H * SIMPLE.fontOfH, 6);
  });

  it('draws NO leading AI marker on IONOS — the 770:9547 pill has none, whatever leadingIcon says', () => {
    for (const leadingIcon of ['filled-sparkles', 'filled-chat-ai', 'none', undefined] as const) {
      const tree = render({ leadingIcon });
      expect(walk(tree).some((n) => n.type === AiIcon), String(leadingIcon)).toBe(false);
      expect(kids(tree).map((n) => n.type)).toEqual(['span', SendButton]);
    }
  });

  it('sets its own zIndex — 100, carried from the retired floating-card rule for this exact element — so codegen has no way to leave it un-stacked', () => {
    const style = render().props.style as Record<string, unknown>;
    expect(style.zIndex).toBe(100);
  });

  it('is the solid surface/base white with the light AI glow — no glass, no stroke (770:9547)', () => {
    // The old IONOS material was 0.88 glass + blur(14px). The design is an opaque #FFFFFF pill,
    // and a backdrop blur behind an opaque fill is a no-op, so none is emitted.
    const style = render().props.style as Record<string, unknown>;
    expect(style.background).toBe('#FFFFFF');
    expect(style.backdropFilter).toBeUndefined();
    expect(style.boxShadow).toBe('0px 0px 24px 0px rgba(215,70,245,0.35)');
    expect(style.border).toBeUndefined();
  });
});
