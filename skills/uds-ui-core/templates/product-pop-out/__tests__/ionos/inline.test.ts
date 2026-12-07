import { describe, it, expect } from 'vitest';
import { AiFillBreath, InlineAiThinking } from '../../ionos/InlineAiThinking';
import { AiTextLines, BadgeSlot, DashedAiFrame } from '../../ionos/parts';
import { AI_PALE_FILL, RADIUS_INLINE } from '../../ionos/tokens';
import { kids, walk, type StyledEl } from './helpers';

const style = (el: StyledEl) => el.props.style as Record<string, unknown>;
const ofType = (root: unknown, type: unknown) => walk(root).filter((n) => n.type === type);

describe('InlineAiThinking', () => {
  it('plain block has the dashed AI border and no badge', () => {
    const el = InlineAiThinking({ focused: false }) as StyledEl;
    const s = style(el);
    expect(s.width).toBe(260);
    expect(s.height).toBe(71);
    expect(s.borderRadius).toBe(RADIUS_INLINE);
    // the solid #FAE7FE fill is the first layer (it breathes while thinking: thinking.test.ts), not the root's
    expect(s.backgroundColor).toBeUndefined();
    expect(kids(el)[0].type).toBe(AiFillBreath);
    expect(style(kids(InlineAiThinking({ focused: false, shimmer: 0 }) as StyledEl)[0]).backgroundColor).toBe(AI_PALE_FILL);
    expect(s.position).toBe('relative');
    expect(s.overflow).not.toBe('hidden');
    expect(s.boxShadow).toBeUndefined();
    const frame = ofType(el, DashedAiFrame);
    expect(frame).toHaveLength(1);
    expect(frame[0].props).toMatchObject({ width: 260, height: 71, radius: 8 });
    const lines = ofType(el, AiTextLines);
    expect(lines).toHaveLength(1);
    expect(lines[0].props.width).toBe(225);
    expect(ofType(el, BadgeSlot)).toHaveLength(0);
  });

  it('text lines sit at 17.5 / 15.5', () => {
    const el = InlineAiThinking({ focused: false }) as StyledEl;
    const line = ofType(el, AiTextLines)[0];
    const wrap = walk(el).find((n) => {
      const c = n.props.children;
      return c === line || (Array.isArray(c) && c.includes(line));
    })!;
    expect(style(wrap)).toMatchObject({ position: 'absolute', left: 17.5, top: 15.5 });
  });

  it('focused block carries the badge when badgeSrc is given', () => {
    const el = InlineAiThinking({ focused: true, badgeSrc: 'badge.png' }) as StyledEl;
    const badge = ofType(el, BadgeSlot);
    expect(badge).toHaveLength(1);
    expect(badge[0].props.size).toBe(40);
    expect(badge[0].props.src).toBe('badge.png');
    expect(style(el).boxShadow).toBeUndefined();
    expect(ofType(el, DashedAiFrame)).toHaveLength(1);
  });

  it('focused block without badgeSrc renders no img', () => {
    const el = InlineAiThinking({ focused: true }) as StyledEl;
    const badge = ofType(el, BadgeSlot);
    // BadgeSlot itself returns null for a missing src, so resolve it
    for (const b of badge) expect(BadgeSlot(b.props as { src?: string; size: 24 | 40 | 64 })).toBeNull();
    expect(walk(el).some((n) => n.type === 'img')).toBe(false);
  });

  it('badgeSrc is ignored when not focused', () => {
    const el = InlineAiThinking({ focused: false, badgeSrc: 'badge.png' }) as StyledEl;
    expect(ofType(el, BadgeSlot)).toHaveLength(0);
  });

  it('default height stays 71 (small format unchanged)', () => {
    expect((InlineAiThinking({ focused: false }) as StyledEl).props.style?.height).toBe(71);
  });
  it('compact is the board KI-Bereich: 62 high, frame follows', () => {
    const el = InlineAiThinking({ focused: false, compact: true }) as StyledEl;
    expect(el.props.style?.height).toBe(62);
    expect(ofType(el, DashedAiFrame)[0].props.height).toBe(62);
  });
});
