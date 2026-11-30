import { describe, it, expect } from 'vitest';
import { createElement } from 'react';
import { AiThinkingCard } from '../../ionos/AiThinkingCard';
import { SubContentCard } from '../../ionos/SubContentCard';
import { AiTextLines, BadgeSlot, SkeletonBar } from '../../ionos/parts';
import {
  FONT_FAMILY, INK, IONOS_AI_GLOW, IONOS_FLOAT_SHADOW, RADIUS_CARD, SUB_DARK, SUB_DARK_BAR, SUB_LIGHT_BAR,
  SURFACE_BASE, SURFACE_SUBTLE, SKELETON,
} from '../../ionos/tokens';
import { kids, visible, walk, type StyledEl } from './helpers';

const style = (el: StyledEl) => el.props.style as Record<string, unknown>;
const text = (el: unknown): string =>
  walk(el).flatMap((n) => (typeof n.props.children === 'string' ? [visible(n.props.children)] : [])).join('|');
const ofType = (root: unknown, type: unknown) => walk(root).filter((n) => n.type === type);

describe('AiThinkingCard', () => {
  const process = AiThinkingCard({ state: 'process', title: 'Titel der Karte', badgeSrc: 'badge.png' }) as StyledEl;
  const result = AiThinkingCard({ state: 'result', title: 'Titel der Karte', badgeSrc: 'badge.png' }) as StyledEl;

  it('process card glows and carries the badge at the top-right', () => {
    const s = style(process);
    expect(s.boxShadow).toBe(IONOS_AI_GLOW);
    expect(s.width).toBe(280);
    expect(s.borderRadius).toBe(RADIUS_CARD);
    expect(s.backgroundColor).toBe(SURFACE_BASE);
    expect(s.position).toBe('relative');
    expect(s.overflow).not.toBe('hidden');
    expect(s.padding).toBe(20);
    expect(s.gap).toBe(12);
    expect(s.flexDirection).toBe('column');
    expect(s.height).toBeUndefined();
    const badge = ofType(process, BadgeSlot);
    expect(badge).toHaveLength(1);
    expect(badge[0].props.size).toBe(40);
    expect(badge[0].props.src).toBe('badge.png');
  });

  it('process card has the 110px top skeleton and AI text lines sized to the content width', () => {
    const [bar] = kids(process);
    expect(bar.type).toBe(SkeletonBar);
    expect(bar.props.width).toBe(110);
    expect(bar.props.tone).toBe('grey');
    const lines = ofType(process, AiTextLines);
    expect(lines).toHaveLength(1);
    expect(lines[0].props.width).toBe(240);
  });

  it('process card without badgeSrc renders no badge element', () => {
    const el = AiThinkingCard({ state: 'process', title: 't' }) as StyledEl;
    expect(ofType(el, BadgeSlot).every((b) => !b.props.src)).toBe(true);
  });

  it('result card has no glow and never a badge', () => {
    const s = style(result);
    expect(s.boxShadow).toBe(IONOS_FLOAT_SHADOW);
    expect(ofType(result, BadgeSlot)).toHaveLength(0);
    expect(ofType(result, AiTextLines)).toHaveLength(0);
    const bars = ofType(result, SkeletonBar).slice(1);
    expect(bars.map((b) => b.props.width)).toEqual([240, 240, 150]);
    for (const b of bars) expect(b.props.tone).toBe('grey');
  });

  it('width drives the content width', () => {
    const el = AiThinkingCard({ state: 'result', title: 't', width: 200 }) as StyledEl;
    expect(style(el).width).toBe(200);
    expect(ofType(el, SkeletonBar).slice(1).map((b) => b.props.width)).toEqual([160, 160, 150]);
  });

  it('children replace only the body, keeping the top bar and title', () => {
    const marker = createElement('span', { id: 'x' }, 'custom body');
    const el = AiThinkingCard({ state: 'process', title: 'Hallo', children: marker }) as StyledEl;
    expect(text(el)).toContain('custom body');
    expect(ofType(el, AiTextLines)).toHaveLength(0);
    expect(ofType(el, SkeletonBar)).toHaveLength(1);
    expect(text(el)).toContain('Hallo');
  });

  it('title text is the prop, verbatim, in the heading type', () => {
    const el = AiThinkingCard({ state: 'result', title: '  Ünïcode <b>& co ' }) as StyledEl;
    const title = walk(el).find((n) => typeof n.props.children === 'string' && visible(n.props.children) === '  Ünïcode <b>& co ')!;
    expect(title).toBeDefined();
    const s = style(title);
    expect(s.fontFamily).toBe(FONT_FAMILY);
    // R4 user ruling 2026-11-30: "no bold weight for Overpass font" (Figma's Bold 700 renders as SemiBold 600).
    expect(s.fontWeight).toBe(600);
    expect(s.fontSize).toBe(18);
    expect(s.color).toBe(INK);
  });
});

describe('SubContentCard', () => {
  const dark = SubContentCard({ tone: 'dark' }) as StyledEl;
  const light = SubContentCard({ tone: 'light' }) as StyledEl;

  it('sub card dark and light use their own fill and bar tones', () => {
    expect(style(dark).backgroundColor).toBe(SUB_DARK);
    expect(style(light).backgroundColor).toBe(SURFACE_SUBTLE);
    for (const [el, tone] of [[dark, 'dark'], [light, 'light']] as const) {
      const bars = ofType(el, SkeletonBar);
      expect(bars).toHaveLength(4);
      expect(bars.every((b) => b.props.tone === tone)).toBe(true);
      expect(bars.map((b) => b.props.width)).toEqual([140, 220, 200, 170]);
      expect(bars.map((b) => b.props.height ?? 8)).toEqual([12, 8, 8, 8]);
    }
    expect(SUB_DARK_BAR).not.toBe(SUB_LIGHT_BAR);
    expect(SUB_LIGHT_BAR).toBe(SKELETON);
  });

  it('has radius 16, padding 20, gap 12 and no shadow on either tone', () => {
    for (const el of [dark, light]) {
      const s = style(el);
      expect(s.borderRadius).toBe(RADIUS_CARD);
      expect(s.padding).toBe(20);
      expect(s.gap).toBe(12);
      expect(s.boxShadow).toBeUndefined();
    }
  });

  it('sub card default height is 112 at width 260', () => {
    expect(style(dark).width).toBe(260);
    const bars = ofType(dark, SkeletonBar).map((b) => (b.props.height as number | undefined) ?? 8);
    const inner = bars.reduce((a, b) => a + b, 0) + 12 * (bars.length - 1) + 2 * 20;
    expect(inner).toBe(112);
    expect(style(dark).height).toBeUndefined();
  });

  it('children replace the default bars', () => {
    const el = SubContentCard({ tone: 'dark', children: createElement('i', null, 'mine') }) as StyledEl;
    expect(text(el)).toBe('mine');
    expect(ofType(el, SkeletonBar)).toHaveLength(0);
  });

  // R2 T1: generated content filled only the left side (children shrink-wrapped under flex-start).
  it('a child with no explicit width gets the full inner width (width − 40)', () => {
    for (const width of [260, 331]) {
      const el = SubContentCard({ tone: 'dark', width, children: createElement('div', null, 'row') }) as StyledEl;
      const s = style(el);
      // A column flex item with an auto width stretches to the content box: width − 2 × padding.
      expect(s.display).toBe('flex');
      expect(s.flexDirection).toBe('column');
      expect(s.alignItems).toBe('stretch');
      expect(s.boxSizing).toBe('border-box');
      expect(s.width).toBe(width);
      expect(s.padding).toBe(20);
    }
    // The default skeleton bars keep their explicit widths (stretch only fills an auto width).
    expect(ofType(SubContentCard({ tone: 'light' }), SkeletonBar).map((b) => b.props.width)).toEqual([140, 220, 200, 170]);
  });
});
