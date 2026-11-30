import { describe, it, expect } from 'vitest';
import { AiTextLines, BadgeSlot, DashedAiFrame, SkeletonBar } from '../../ionos/parts';
import {
  AI_END, AI_LINE_END, AI_LINE_GRADIENT, AI_LINE_START, AI_START, IONOS_AI_GRADIENT,
  SKELETON, SUB_DARK_BAR, SUB_LIGHT_BAR, aiGradient,
} from '../../ionos/tokens';
import { kids, walk, type StyledEl } from './helpers';

const style = (el: StyledEl) => el.props.style as Record<string, unknown>;

describe('ionos tokens', () => {
  it('builds the AI gradient from the two private/ai stops', () => {
    expect(aiGradient(51.32)).toBe(`linear-gradient(51.32deg, ${AI_START} 0%, ${AI_END} 100%)`);
    expect(IONOS_AI_GRADIENT).toBe(aiGradient(59.47));
    expect(AI_LINE_GRADIENT).toBe('linear-gradient(90deg, #D746F5 0%, #FAE7FE 100%)');
  });
});

describe('SkeletonBar', () => {
  it('is an 8px pill in its tone colour', () => {
    const tones = { grey: SKELETON, dark: SUB_DARK_BAR, light: SUB_LIGHT_BAR } as const;
    for (const tone of ['grey', 'dark', 'light'] as const) {
      const s = style(SkeletonBar({ width: 110, tone }) as StyledEl);
      expect(s.height).toBe(8);
      expect(s.width).toBe(110);
      expect(s.borderRadius).toBe(999);
      expect(s.backgroundColor).toBe(tones[tone]);
    }
  });
});

describe('SkeletonBar height', () => {
  it('defaults to 8 and accepts 12 for the card title bar', () => {
    expect(style(SkeletonBar({ width: 140, tone: 'dark' }) as StyledEl).height).toBe(8);
    const s = style(SkeletonBar({ width: 140, tone: 'dark', height: 12 }) as StyledEl);
    expect(s.height).toBe(12);
    expect(s.borderRadius).toBe(999);
  });
});

describe('AiTextLines', () => {
  // A number freezes the lines (0 = rest); with none they write themselves on (AnimatedAiTextLines, thinking.test.ts).
  const bars = (w: number, shimmer = 0) =>
    kids(AiTextLines({ width: w, shimmer }) as StyledEl);

  it('draws three bars from the AI line gradient, widths scaled to width', () => {
    const b = bars(240);
    expect(b).toHaveLength(3);
    expect(b.map((x) => style(x).width)).toEqual([240, 240, 130]);
    for (const x of b) {
      expect(style(kids(x)[0]).backgroundImage).toBe(AI_LINE_GRADIENT);
      expect(style(x).height).toBe(8);
      expect(style(x).borderRadius).toBe(4);
    }
    expect(bars(225).map((x) => style(x).width)).toEqual([225, 225, 130]);
    expect(bars(100).map((x) => style(x).width)).toEqual([100, 100, 100]);
  });

  it('at rest (shimmer 0) each bar shows the sheet gradient #D746F5 0% -> #FAE7FE 100% across its own width', () => {
    expect(AI_LINE_GRADIENT).toBe(`linear-gradient(90deg, ${AI_LINE_START} 0%, ${AI_LINE_END} 100%)`);
    const zero = bars(240, 0), clampedLow = bars(240, -1);
    expect(clampedLow.map((x) => style(x))).toEqual(zero.map((x) => style(x)));
    zero.forEach((x, i) => {
      // the clip is the whole bar, and the ramp spans exactly the bar: the sheet, no position or size games
      expect(style(x).width).toBe([240, 240, 130][i]);
      expect(style(kids(x)[0])).toEqual({ width: [240, 240, 130][i], height: 8, backgroundImage: AI_LINE_GRADIENT });
    });
  });
});

describe('BadgeSlot', () => {
  it('renders nothing without src', () => {
    expect(BadgeSlot({ size: 40 })).toBeNull();
  });

  it('centres a 40px image on the top-right corner', () => {
    const el = BadgeSlot({ src: 'badge.png', size: 40 }) as StyledEl;
    const s = style(el);
    expect(s.position).toBe('absolute');
    expect(s.top).toBe(-20);
    expect(s.right).toBe(-20);
    expect(s.width).toBe(40);
    expect(s.height).toBe(40);
    expect(el.props.src).toBe('badge.png');
  });

  it('casts no shadow of its own: Figma\'s KI-Badge has none (R4 user ruling 2026-11-30)', () => {
    for (const size of [24, 40, 64] as const) {
      const s = style(BadgeSlot({ src: 'badge.png', size }) as StyledEl);
      expect(s.filter).toBeUndefined();
      expect(s.boxShadow).toBeUndefined();
    }
  });

  it('opts out of the Tailwind preflight img max-width, so a 0-wide host cannot collapse it', () => {
    const s = style(BadgeSlot({ src: 'badge.png', size: 40 }) as StyledEl);
    expect(s.maxWidth).toBe('none');
    expect(s.maxHeight).toBe('none');
  });
});

describe('DashedAiFrame', () => {
  it('strokes 1.5px #D746F5 with a 4 3 dash inside the box', () => {
    const svg = DashedAiFrame({ width: 260, height: 71, radius: 8 }) as StyledEl;
    const rect = walk(svg).find((n) => n.props.strokeDasharray !== undefined)!;
    expect(rect.props.stroke).toBe('#D746F5');
    expect(rect.props.strokeWidth).toBe(1.5);
    expect(rect.props.strokeDasharray).toBe('4 3');
    expect(rect.props.fill).toBe('none');
    expect(rect.props.x).toBe(0.75);
    expect(rect.props.y).toBe(0.75);
    expect(rect.props.width).toBe(258.5);
    expect(rect.props.height).toBe(69.5);
    expect(rect.props.rx).toBe(7.25);
  });
});
