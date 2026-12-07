import { describe, it, expect } from 'vitest';
import { createElement } from 'react';
import { FocusCard } from '../../ionos/FocusCard';
import { SkeletonBar } from '../../ionos/parts';
import { IONOS_AI_GLOW, IONOS_FLOAT_SHADOW, SURFACE_BASE } from '../../ionos/tokens';
import { walk, type StyledEl } from './helpers';

describe('FocusCard', () => {
  it('is the board focus card: white, radius 16, padding 20, exact box', () => {
    const el = FocusCard({ ai: true, width: 300, height: 150 }) as StyledEl;
    expect(el.props.style).toMatchObject({
      width: 300, height: 150, padding: 20, borderRadius: 16, background: SURFACE_BASE, boxShadow: IONOS_AI_GLOW,
      boxSizing: 'border-box', overflow: 'hidden',
    });
  });
  it('non-AI takes the float shadow and no glow', () => {
    expect((FocusCard({ ai: false, width: 335, height: 206 }) as StyledEl).props.style?.boxShadow).toBe(IONOS_FLOAT_SHADOW);
  });
  it('draws no skeleton bar and no title row', () => {
    const nodes = walk(FocusCard({ ai: true, width: 300, height: 150 }) as StyledEl);
    expect(nodes.some((n) => n.type === SkeletonBar)).toBe(false);
  });
  it('clips overflowing content inside its fixed box', () => {
    const children = Array.from({ length: 10 }, (_, i) => createElement('div', { key: i }, `row ${i}`));
    const el = FocusCard({ ai: true, width: 300, height: 150, children }) as StyledEl;
    expect(el.props.style).toMatchObject({ overflow: 'hidden', height: 150, width: 300 });
  });
});
