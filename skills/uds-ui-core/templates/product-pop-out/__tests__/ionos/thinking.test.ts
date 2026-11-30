import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

// R4 (user ruling 2026-11-30): "go with B, remove all dimmer effect (sweep) from the thinking process; for standalone
// card with ai-thinking process, the animation can be added into the purple shadow with subtle intensity change for
// breathing effect; The inline ai-thinking process can add the subtle background transparent changes."
// One template clock (`aiThinkingAt`) drives the write-on lines, the card's glow breath and the inline block's fill
// breath. The remotion hooks are stubbed so the helpers and the pieces run outside a composition; `clock` is the frame
// and video config they see.
const clock = vi.hoisted(() => ({ frame: 0, durationInFrames: 150, fps: 30 }));
vi.mock('remotion', async (importOriginal) => ({
  ...(await importOriginal<typeof import('remotion')>()),
  useCurrentFrame: () => clock.frame,
  useVideoConfig: () => ({
    width: 432, height: 432, fps: clock.fps, durationInFrames: clock.durationInFrames, id: 'test',
    defaultProps: {}, props: {}, defaultCodec: null, defaultOutName: null, defaultVideoImageFormat: null,
    defaultPixelFormat: null, defaultProResProfile: null,
  }),
}));

import { AI_GLOW_BREATH, AiGlowBreath, AiThinkingCard } from '../../ionos/AiThinkingCard';
import { AI_FILL_BREATH, AiFillBreath, InlineAiThinking } from '../../ionos/InlineAiThinking';
import {
  AI_THINKING_FROM, AI_THINKING_REST, AiTextLines, AnimatedAiTextLines, aiBreathCycles, aiThinkingAt, aiThinkingFrozen,
  aiThinkingWindow, aiWriteOnTiming, useAiThinking,
} from '../../ionos/parts';
import { AI_LINE_GRADIENT, AI_PALE_FILL, IONOS_AI_GLOW, RADIUS_CARD, RADIUS_INLINE } from '../../ionos/tokens';
import { kids, walk, type StyledEl } from './helpers';

const ofType = (root: unknown, type: unknown) => walk(root).filter((n) => n.type === type);
const style = (el: StyledEl) => el.props.style as Record<string, unknown>;
/** The written width of every bar in rendered markup: the outer (clipping) div of each bar. */
const barWidths = (html: string) =>
  [...html.matchAll(/width:([\d.]+)(?:px)?;height:8px;border-radius:4px;overflow:hidden/g)].map((m) => Number(m[1]));
const FPS = [24, 25, 30, 50, 60];
const DURATIONS = [1, 30, 45, 60, 72, 80, 90, 120, 140, 150, 180, 240, 300, 450, 600, 900];

beforeEach(() => Object.assign(clock, { frame: 0, durationInFrames: 150, fps: 30 }));

describe('aiThinkingWindow: the thinking beat of the motion rule (§5)', () => {
  it('the card thinks 15 % → 45 % of the clip, InlineAiThinking 25 % → 45 %, the rule\'s Math.round(D * share)', () => {
    expect(AI_THINKING_FROM).toEqual({ card: 0.15, inline: 0.25 });
    expect(aiThinkingWindow(150, 30)).toEqual([23, 68]);
    expect(aiThinkingWindow(150, 30, AI_THINKING_FROM.inline)).toEqual([38, 68]);
    expect(aiThinkingWindow(300, 30)).toEqual([45, 135]);
    expect(aiThinkingWindow(120, 30)).toEqual([18, 54]);
  });

  it('a clip whose Hold would be under 1 s compresses the beats into D − 1 s', () => {
    // D = 140 at 60 fps: 40 % is 56 < 60, so the beats (0–60 %) end at 80 = D − 1 s.
    expect(aiThinkingWindow(140, 60)).toEqual([20, 60]);
  });
});

describe('aiWriteOnTiming: candidate B, the bars written one after another', () => {
  it('at 30 fps each bar grows ≤ 18 frames, the next starts ≤ 10 frames later (B\'s numbers)', () => {
    expect(aiWriteOnTiming(45, 30)).toEqual({ grow: 18, stagger: 10, end: 38 }); // the card at D = 150
    expect(aiWriteOnTiming(30, 30)).toEqual({ grow: 14, stagger: 8, end: 30 });  // the inline block at D = 150
    expect(aiWriteOnTiming(36, 30)).toEqual({ grow: 16, stagger: 10, end: 36 }); // the card at D = 120
    expect(aiWriteOnTiming(90, 30)).toEqual({ grow: 18, stagger: 10, end: 38 });
    expect(aiWriteOnTiming(12, 30)).toEqual({ grow: 6, stagger: 3, end: 12 });
    expect(aiWriteOnTiming(11, 30)).toBeNull(); // under 0.4 s: no write-on, the lines rest
  });

  it('finishes inside the thinking window at every duration, beat and frame rate', () => {
    for (const fps of FPS) {
      for (const d of DURATIONS) {
        for (const from of [AI_THINKING_FROM.card, AI_THINKING_FROM.inline]) {
          const [a, b] = aiThinkingWindow(d, fps, from);
          const t = aiWriteOnTiming(b - a, fps);
          if (!t) continue;
          expect(t.end, `${d}@${fps} from ${from}`).toBe(2 * t.stagger + t.grow);
          expect(a + t.end, `${d}@${fps} from ${from}`).toBeLessThanOrEqual(b);
          expect(t.grow).toBeLessThanOrEqual(Math.round(18 * fps / 30));
          expect(t.stagger).toBeLessThanOrEqual(Math.round(10 * fps / 30));
          expect(t.stagger).toBeGreaterThan(0);
        }
      }
    }
  });
});

describe('aiThinkingAt: the write-on', () => {
  it('nothing is written before the beat; the bars grow left → right one after another, then hold full', () => {
    const [a] = aiThinkingWindow(150, 30);                          // 23
    const { grow, stagger, end } = aiWriteOnTiming(45, 30)!;        // 18, 10, 38
    for (let f = 0; f <= a; f++) expect(aiThinkingAt(f, 150, 30).written).toEqual([0, 0, 0]);
    // bar i starts at a + i·stagger and is full at a + i·stagger + grow
    for (const i of [0, 1, 2]) {
      expect(aiThinkingAt(a + i * stagger, 150, 30).written[i]).toBe(0);
      expect(aiThinkingAt(a + i * stagger + 1, 150, 30).written[i]).toBeGreaterThan(0);
      expect(aiThinkingAt(a + i * stagger + grow, 150, 30).written[i]).toBe(1);
    }
    // one after another: while bar 0 grows, bar 1 has not started
    expect(aiThinkingAt(a + 5, 150, 30).written).toEqual([expect.any(Number), 0, 0]);
    // monotonic per bar, every value in 0..1
    let prev = [0, 0, 0];
    for (let f = 0; f < 150; f++) {
      const w = aiThinkingAt(f, 150, 30).written;
      w.forEach((v, i) => {
        expect(v).toBeGreaterThanOrEqual(prev[i]);
        expect(v).toBeLessThanOrEqual(1);
      });
      expect(w[0]).toBeGreaterThanOrEqual(w[1]);
      expect(w[1]).toBeGreaterThanOrEqual(w[2]);
      prev = [...w];
    }
    // from the end of the write-on on: exactly the sheet (full bars)
    for (let f = a + end; f < 150; f++) expect(aiThinkingAt(f, 150, 30).written).toEqual([1, 1, 1]);
  });

  it('the rest state is exactly the sheet: the end frame, the Hold and a still show full bars', () => {
    for (const fps of FPS) {
      for (const d of DURATIONS) {
        for (const from of [AI_THINKING_FROM.card, AI_THINKING_FROM.inline]) {
          const rest = aiThinkingAt(d - 1, d, fps, from);
          expect(rest, `${d}@${fps}`).toEqual(AI_THINKING_REST);
          const hold = Math.round((0.4 * d < fps ? (d - fps) / 0.6 : d) * 0.6);
          for (let f = Math.max(0, hold); f < d; f++) expect(aiThinkingAt(f, d, fps, from)).toEqual(AI_THINKING_REST);
        }
      }
    }
    expect(AI_THINKING_REST).toEqual({ written: [1, 1, 1], breath: 0 });
    // a 1-frame still
    expect(aiThinkingAt(0, 1, 30)).toEqual(AI_THINKING_REST);
  });

  it('the inline block writes on in its own beat (from 25 %)', () => {
    expect(aiThinkingAt(30, 150, 30).written[0]).toBeGreaterThan(0);                       // the card is writing
    expect(aiThinkingAt(30, 150, 30, AI_THINKING_FROM.inline).written).toEqual([0, 0, 0]); // the inline block not yet
    expect(aiThinkingAt(68, 150, 30, AI_THINKING_FROM.inline).written).toEqual([1, 1, 1]); // done at 45 %
  });
});

describe('aiThinkingAt: the breath', () => {
  it('a raised cosine 0 → 1 → 0 over whole cycles in the beat, exactly 0 outside it', () => {
    for (const fps of FPS) {
      for (const d of DURATIONS) {
        for (const from of [AI_THINKING_FROM.card, AI_THINKING_FROM.inline]) {
          const [a, b] = aiThinkingWindow(d, fps, from);
          const cycles = aiBreathCycles(b - a, fps);
          let peaks = 0;
          for (let f = 0; f < d; f++) {
            const v = aiThinkingAt(f, d, fps, from).breath;
            expect(v).toBeGreaterThanOrEqual(0);
            expect(v).toBeLessThanOrEqual(1);
            if (f <= a || f >= b) expect(v).toBe(0);
            const [p, n] = [aiThinkingAt(f - 1, d, fps, from).breath, aiThinkingAt(f + 1, d, fps, from).breath];
            if (v > p && v >= n) peaks++;
          }
          expect(peaks, `${d}@${fps} from ${from}`).toBe(cycles);
        }
      }
    }
  });

  it('slow: whole cycles of ≥ 40 frames at 30 fps, one cycle down to 24 frames, none in a shorter beat', () => {
    expect(aiBreathCycles(45, 30)).toBe(1);   // the card at D = 150: one 1.5 s breath
    expect(aiBreathCycles(30, 30)).toBe(1);   // the inline block at D = 150: one 1 s breath
    expect(aiBreathCycles(90, 30)).toBe(2);   // the card at D = 300: two 1.5 s breaths
    expect(aiBreathCycles(24, 30)).toBe(1);
    expect(aiBreathCycles(23, 30)).toBe(0);
    expect(aiBreathCycles(90, 60)).toBe(1);   // seconds, not frames: 1.5 s at 60 fps
    // the card at D = 150: peak mid-beat, smooth (no jump) at both ends
    const at = (f: number) => aiThinkingAt(f, 150, 30).breath;
    expect(at(23 + 22.5)).toBeCloseTo(1, 12);
    expect(at(24)).toBeLessThan(0.01);
    expect(at(67)).toBeLessThan(0.01);
  });
});

describe('aiThinkingFrozen: a number freezes the pieces (0 = rest)', () => {
  it('0 is the sheet, 1 is nothing written yet, a share in between; frozen pieces never breathe', () => {
    expect(aiThinkingFrozen(0)).toEqual(AI_THINKING_REST);
    expect(aiThinkingFrozen(-1)).toEqual(AI_THINKING_REST);
    expect(aiThinkingFrozen(1)).toEqual({ written: [0, 0, 0], breath: 0 });
    expect(aiThinkingFrozen(2)).toEqual({ written: [0, 0, 0], breath: 0 });
    const half = aiThinkingFrozen(0.5);
    expect(half.breath).toBe(0);
    expect(half.written[0]).toBeGreaterThan(half.written[2]);
    expect(half.written[0]).toBeLessThanOrEqual(1);
    expect(half.written[2]).toBeGreaterThanOrEqual(0);
  });
});

describe('the thinking lines write themselves on; a number freezes them', () => {
  it('AiTextLines without shimmer is the animated lines; with a number it draws the frozen bars', () => {
    const live = AiTextLines({ width: 240 }) as StyledEl;
    expect(live.type).toBe(AnimatedAiTextLines);
    expect(live.props.width).toBe(240);
    expect((AiTextLines({ width: 225, from: 0.25 }) as StyledEl).props).toEqual({ width: 225, from: 0.25 });
    const frozen = AiTextLines({ width: 240, shimmer: 0 }) as StyledEl;
    expect(frozen.type).toBe('div');
  });

  it('each bar is a clip whose width grows over the full-length Figma gradient: no sweep, no shifting gradient', () => {
    for (const shimmer of [0, 0.3, 0.6, 1]) {
      const bars = kids(AiTextLines({ width: 240, shimmer }) as StyledEl);
      const written = aiThinkingFrozen(shimmer).written;
      expect(bars.map((b) => style(b).width)).toEqual([240 * written[0], 240 * written[1], 130 * written[2]]);
      bars.forEach((bar, i) => {
        expect(style(bar)).toMatchObject({ height: 8, borderRadius: 4, overflow: 'hidden' });
        const [fill] = kids(bar);
        // the gradient spans the FULL bar whatever is written, so the tip shows the colour it will rest on
        expect(style(fill)).toEqual({ width: [240, 240, 130][i], height: 8, backgroundImage: AI_LINE_GRADIENT });
      });
    }
  });

  it('AiThinkingCard (process) and InlineAiThinking write on with the clock, each in its beat, and rest full', () => {
    const card = ofType(AiThinkingCard({ state: 'process', title: 't' }), AiTextLines);
    const inline = ofType(InlineAiThinking({ focused: false }), AiTextLines);
    expect(card).toHaveLength(1);
    expect(inline).toHaveLength(1);
    expect(card[0].props.from).toBeUndefined(); // the card's beat (15 %) is the default
    expect(inline[0].props.from).toBe(AI_THINKING_FROM.inline);
    const seen = new Set<string>();
    for (const frame of [0, 23, 28, 33, 38, 45, 50, 55, 61, 68, 100, 149]) {
      clock.frame = frame;
      const c = renderToStaticMarkup(createElement(AiThinkingCard, { state: 'process', title: 't' }));
      const i = renderToStaticMarkup(createElement(InlineAiThinking, { focused: false }));
      const wc = aiThinkingAt(frame, 150, 30).written, wi = aiThinkingAt(frame, 150, 30, 0.25).written;
      expect(barWidths(c)).toEqual([240 * wc[0], 240 * wc[1], 130 * wc[2]]);
      expect(barWidths(i)).toEqual([225 * wi[0], 225 * wi[1], 130 * wi[2]]);
      if (frame >= 68) expect([...barWidths(c), ...barWidths(i)]).toEqual([240, 240, 130, 225, 225, 130]);
      for (const html of [c, i]) {
        // never a shifting or sweeping gradient: one static ramp per bar, no background position or size
        expect(html).not.toMatch(/background-position|background-size/);
        expect(html.match(/linear-gradient\(90deg, #D746F5 0%, #FAE7FE 100%\)/g)).toHaveLength(3);
      }
      seen.add(`${barWidths(c)}|${barWidths(i)}`);
    }
    expect(seen.size).toBeGreaterThan(5);
  });

  it('a number freezes both pieces (0 = the sheet: full bars, no breath layer)', () => {
    clock.frame = 30; // mid-write on the clock
    for (const [shimmer, want] of [[0, [1, 1, 1]], [2, [0, 0, 0]]] as const) {
      const c = renderToStaticMarkup(createElement(AiThinkingCard, { state: 'process', title: 't', shimmer }));
      const i = renderToStaticMarkup(createElement(InlineAiThinking, { focused: true, shimmer }));
      expect(barWidths(c)).toEqual([240 * want[0], 240 * want[1], 130 * want[2]]);
      expect(barWidths(i)).toEqual([225 * want[0], 225 * want[1], 130 * want[2]]);
    }
    expect(ofType(AiThinkingCard({ state: 'process', title: 't', shimmer: 0 }), AiGlowBreath)).toHaveLength(0);
    expect(ofType(InlineAiThinking({ focused: false, shimmer: 0 }), AiFillBreath)).toHaveLength(0);
  });

  it('frame-driven only: no CSS animation or transition in the rendered pieces', () => {
    clock.frame = 30;
    for (const el of [
      createElement(AiThinkingCard, { state: 'process', title: 't' }),
      createElement(InlineAiThinking, { focused: false }),
      createElement(AiTextLines, { width: 200 }),
    ]) {
      expect(renderToStaticMarkup(el)).not.toMatch(/animation|transition|@keyframes/);
    }
  });

  it('useAiThinking reads the frame and the video config', () => {
    Object.assign(clock, { frame: 30, durationInFrames: 150, fps: 30 });
    expect(useAiThinking()).toEqual(aiThinkingAt(30, 150, 30));
    clock.frame = 53;
    expect(useAiThinking(0.25)).toEqual(aiThinkingAt(53, 150, 30, 0.25));
  });
});

describe('AiThinkingCard (process): the AI glow breathes', () => {
  it('a breath layer carries a second copy of the sheet glow; only its opacity moves', () => {
    const card = AiThinkingCard({ state: 'process', title: 't', badgeSrc: 'badge.png' }) as StyledEl;
    // the card's own glow is the sheet's, always
    expect(style(card).boxShadow).toBe(IONOS_AI_GLOW);
    const [breath] = ofType(card, AiGlowBreath);
    expect(breath).toBeDefined();
    expect(breath.props.from).toBeUndefined(); // the card's beat
    // painted below the badge: it comes before it among the card's children
    const order = kids(card).map((k) => k.type);
    expect(order.indexOf(AiGlowBreath)).toBeLessThan(order.length - 1);
    for (const frame of [0, 23, 30, 45, 46, 60, 68, 100, 149]) {
      clock.frame = frame;
      const layer = AiGlowBreath({}) as StyledEl;
      expect(style(layer)).toEqual({
        position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, borderRadius: RADIUS_CARD,
        boxShadow: IONOS_AI_GLOW, pointerEvents: 'none', opacity: AI_GLOW_BREATH * aiThinkingAt(frame, 150, 30).breath,
      });
    }
  });

  it('subtle: the extra glow peaks at AI_GLOW_BREATH mid-beat and is exactly 0 at rest', () => {
    expect(AI_GLOW_BREATH).toBeGreaterThanOrEqual(0.2);
    expect(AI_GLOW_BREATH).toBeLessThanOrEqual(0.4);
    clock.frame = 45; // 23 + 22.5: the peak of the one 45-frame breath
    expect(style(AiGlowBreath({}) as StyledEl).opacity as number).toBeCloseTo(AI_GLOW_BREATH, 2);
    for (const frame of [0, 10, 23, 68, 90, 149]) {
      clock.frame = frame;
      expect(style(AiGlowBreath({}) as StyledEl).opacity).toBe(0);
    }
  });

  it('only the live process card breathes: not frozen, not the result card', () => {
    expect(ofType(AiThinkingCard({ state: 'process', title: 't', shimmer: 0 }), AiGlowBreath)).toHaveLength(0);
    expect(ofType(AiThinkingCard({ state: 'result', title: 't' }), AiGlowBreath)).toHaveLength(0);
    expect(ofType(AiThinkingCard({ state: 'result', title: 't' }), AiTextLines)).toHaveLength(0);
  });

  // R5/R7 ruling: the glow breathes only while the card shows thinking lines (its own: no `children`; or AiTextLines
  // among its children). A card holding a control (an AI interaction, board 765:5805) never breathes: its glow is the sheet's.
  it('it breathes only while it shows its own thinking lines: a process card with no children', () => {
    const thinking = AiThinkingCard({ state: 'process', title: 't', badgeSrc: 'badge.png' }) as StyledEl;
    expect(ofType(thinking, AiTextLines)).toHaveLength(1);
    expect(ofType(thinking, AiGlowBreath)).toHaveLength(1);
    for (const child of [createElement('button', null, 'Verbinden'), createElement('i')]) {
      const control = AiThinkingCard({ state: 'process', title: 't', badgeSrc: 'badge.png', children: child }) as StyledEl;
      expect(ofType(control, AiGlowBreath)).toHaveLength(0);
      // still the AI card: the sheet glow on the card itself, no thinking lines of its own
      expect(style(control).boxShadow).toBe(IONOS_AI_GLOW);
      expect(ofType(control, AiTextLines)).toHaveLength(0);
    }
    // at the breath's peak the thinking card's markup carries the sheet glow twice (card + breath layer), the
    // control card's once (the card)
    clock.frame = 45;
    const glows = (html: string) => html.split('rgba(215,70,245,0.7)').length - 1;
    const t = renderToStaticMarkup(createElement(AiThinkingCard, { state: 'process', title: 't' }));
    const c = renderToStaticMarkup(
      createElement(AiThinkingCard, { state: 'process', title: 't' }, createElement('button', null, 'Verbinden')),
    );
    expect(glows(t)).toBe(2);
    expect(glows(c)).toBe(1);
  });

  it('it also breathes when AiTextLines sits among its children, however deep (the cross-fade wrapper shape)', () => {
    const lines = () => createElement(AiTextLines, { width: 240 });
    const breathes = (children: unknown) =>
      ofType(AiThinkingCard({ state: 'process', title: 't', children: children as never }), AiGlowBreath).length;
    expect(breathes(undefined)).toBe(1);
    expect(breathes(lines())).toBe(1);
    // r6 composition: grid div > layer div > AiTextLines, beside a sibling layer
    const nested = createElement('div', { style: { display: 'grid' } },
      createElement('div', { style: { gridArea: '1 / 1' } }, lines()),
      createElement('div', { style: { gridArea: '1 / 1' } }, createElement('span', null, 'summary')));
    expect(breathes(nested)).toBe(1);
    expect(breathes(createElement('button', null, 'Verbinden'))).toBe(0);
    expect(breathes(createElement('div', null, createElement('button', null, 'Verbinden')))).toBe(0);
    expect(ofType(AiThinkingCard({ state: 'result', title: 't', children: lines() }), AiGlowBreath)).toHaveLength(0);
    expect(ofType(AiThinkingCard({ state: 'result', title: 't' }), AiGlowBreath)).toHaveLength(0);
    expect(ofType(AiThinkingCard({ state: 'process', title: 't', shimmer: 0, children: lines() }), AiGlowBreath)).toHaveLength(0);
  });
});

describe('InlineAiThinking: the solid light purple fill breathes', () => {
  it('the fill is a layer under the frame and the lines: solid #FAE7FE at rest, opacity 1 → 1 − AI_FILL_BREATH → 1', () => {
    expect(AI_PALE_FILL).toBe('#FAE7FE');
    const el = InlineAiThinking({ focused: false }) as StyledEl;
    const [first] = kids(el);
    expect(first.type).toBe(AiFillBreath);
    expect(first.props.from).toBe(AI_THINKING_FROM.inline);
    expect(AI_FILL_BREATH).toBeGreaterThanOrEqual(0.1);
    expect(AI_FILL_BREATH).toBeLessThanOrEqual(0.2);
    for (const frame of [0, 38, 45, 53, 60, 68, 100, 149]) {
      clock.frame = frame;
      const layer = AiFillBreath({ from: AI_THINKING_FROM.inline }) as StyledEl;
      expect(style(layer)).toEqual({
        position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, borderRadius: RADIUS_INLINE,
        backgroundColor: AI_PALE_FILL, opacity: 1 - AI_FILL_BREATH * aiThinkingAt(frame, 150, 30, 0.25).breath,
      });
    }
    clock.frame = 53; // 38 + 15: the peak of the one 30-frame breath
    expect(style(AiFillBreath({ from: AI_THINKING_FROM.inline }) as StyledEl).opacity as number)
      .toBeCloseTo(1 - AI_FILL_BREATH, 6);
    for (const frame of [0, 38, 68, 149]) {
      clock.frame = frame;
      expect(style(AiFillBreath({ from: AI_THINKING_FROM.inline }) as StyledEl).opacity).toBe(1);
    }
  });

  it('frozen: the same solid fill, still; the dashed #D746F5 frame stays in both', () => {
    const frozen = InlineAiThinking({ focused: false, shimmer: 0 }) as StyledEl;
    const [fill] = kids(frozen);
    expect(fill.type).toBe('div');
    expect(style(fill)).toEqual({
      position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, borderRadius: RADIUS_INLINE,
      backgroundColor: AI_PALE_FILL, opacity: 1,
    });
    const html = renderToStaticMarkup(createElement(InlineAiThinking, { focused: false }));
    expect(html).toContain('stroke="#D746F5"');
    expect(html).toContain('stroke-dasharray="4 3"');
  });
});
