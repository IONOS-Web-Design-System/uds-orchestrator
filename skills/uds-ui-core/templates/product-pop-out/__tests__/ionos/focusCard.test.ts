import { describe, it, expect } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { FocusCard } from '../../ionos/FocusCard';
import { FocusLimit } from '../../ionos/windowInset';
import { SkeletonBar } from '../../ionos/parts';
import { IONOS_AI_GLOW, IONOS_FLOAT_SHADOW, SURFACE_BASE } from '../../ionos/tokens';
import { walk, type StyledEl } from './helpers';

describe('FocusCard', () => {
  // Task 9h H1 (user, 2026-12-09: "fixed format … extreme empty with white space"): the card's height hugs its content,
  // `height` is only its maximum; the width stays the slot's. Task 9j J1: MomentLayout's focus box gives the band's
  // height (the most the card can grow), not the slot's.
  it('is the board focus card: white, radius 16, padding 20, the slot\'s width, its height a maximum (it hugs)', () => {
    const el = FocusCard({ ai: true, width: 300, height: 150 }) as StyledEl;
    expect(el.props.style).toMatchObject({
      width: 300, maxHeight: 150, padding: 20, borderRadius: 16, background: SURFACE_BASE, boxShadow: IONOS_AI_GLOW,
      boxSizing: 'border-box', overflow: 'hidden',
    });
    expect(el.props.style).not.toHaveProperty('height');
    expect(el.props.style).not.toHaveProperty('minHeight');
  });
  it('non-AI takes the float shadow and no glow', () => {
    expect((FocusCard({ ai: false, width: 335, height: 206 }) as StyledEl).props.style?.boxShadow).toBe(IONOS_FLOAT_SHADOW);
  });
  it('draws no skeleton bar and no title row', () => {
    const nodes = walk(FocusCard({ ai: true, width: 300, height: 150 }) as StyledEl);
    expect(nodes.some((n) => n.type === SkeletonBar)).toBe(false);
  });
  // Task 9j fix (controller ruling on concern 4): inside MomentLayout the band's height reaches the card through the
  // `FocusLimit` context and replaces `height` as its maximum; without the context `maxHeight = height`, as before.
  it('its maximum: the FocusLimit context when one is provided (MomentLayout), else height', () => {
    const card = (limit?: number) => renderToStaticMarkup(limit === undefined
      ? createElement(FocusCard, { ai: true, width: 300, height: 150 })
      : createElement(FocusLimit.Provider, { value: limit }, createElement(FocusCard, { ai: true, width: 300, height: 150 })));
    expect(card()).toContain('max-height:150px');
    expect(card(233)).toContain('max-height:233px');
    expect(card(233)).not.toContain('max-height:150px');
    expect(card(233).replace('max-height:233px', 'max-height:150px')).toBe(card()); // nothing else changes
  });
  it('clips content taller than its height (the overflow guard)', () => {
    const children = Array.from({ length: 10 }, (_, i) => createElement('div', { key: i }, `row ${i}`));
    const el = FocusCard({ ai: true, width: 300, height: 150, children }) as StyledEl;
    expect(el.props.style).toMatchObject({ overflow: 'hidden', maxHeight: 150, width: 300, boxSizing: 'border-box' });
  });
});
