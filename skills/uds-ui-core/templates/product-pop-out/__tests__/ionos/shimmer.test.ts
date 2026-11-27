import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

// R2 T3: one in-progress animation for both AI-thinking pieces, owned by the template. The remotion hooks are
// stubbed so the helper and the pieces run outside a composition; `clock` is the frame and video config they see.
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

import { AiThinkingCard } from '../../ionos/AiThinkingCard';
import { InlineAiThinking } from '../../ionos/InlineAiThinking';
import {
  AI_SHIMMER_MIN_CYCLE, AI_THINKING_FROM, AiTextLines, AnimatedAiTextLines, aiShimmerAt, useAiShimmer,
} from '../../ionos/parts';
import { walk, type StyledEl } from './helpers';

const ofType = (root: unknown, type: unknown) => walk(root).filter((n) => n.type === type);
/** The thinking window of a clip without compression: 15 % → 45 % of D (small-format-motion §5). */
const window = (d: number) => [Math.round(d * 0.15), Math.round(d * 0.45)] as const;
/** Every bar's backgroundPosition in rendered markup. */
const positions = (html: string) => [...html.matchAll(/background-position:([^;"]+)/g)].map((m) => m[1]);

beforeEach(() => Object.assign(clock, { frame: 0, durationInFrames: 150, fps: 30 }));

describe('aiShimmerAt: the template clock of the thinking lines', () => {
  it('returns 0 at frame 0 and at every whole-cycle end', () => {
    expect(aiShimmerAt(0, 150, 30)).toBe(0);
    // D = 300 at 30 fps: window 45 → 135 (90 frames) holds 3 whole cycles of 30 frames.
    const [a, b] = window(300);
    expect([a, b]).toEqual([45, 135]);
    for (const end of [a, a + 30, a + 60, b]) expect(aiShimmerAt(end, 300, 30)).toBeCloseTo(0, 12);
    // mid-cycle it peaks at exactly 1 (the mirrored ramp), a quarter in it is 0.5
    for (const mid of [a + 15, a + 45, a + 75]) expect(aiShimmerAt(mid, 300, 30)).toBeCloseTo(1, 12);
    expect(aiShimmerAt(a + 7.5, 300, 30)).toBeCloseTo(0.5, 12);
  });

  it('is a cosine ping-pong in 0..1 inside the thinking beat and exactly 0 outside it and in the Hold', () => {
    for (const d of [90, 150, 240, 300, 600]) {
      const [a, b] = window(d);
      for (let f = 0; f < d; f++) {
        const v = aiShimmerAt(f, d, 30);
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(1);
        if (f <= a || f >= b) expect(v).toBe(0);
      }
      // the Hold (60 % → end) and the still (the last frame) show the sheet gradient
      expect(aiShimmerAt(d - 1, d, 30)).toBe(0);
    }
  });

  it('runs whole cycles of at least AI_SHIMMER_MIN_CYCLE (24) frames', () => {
    expect(AI_SHIMMER_MIN_CYCLE).toBe(24);
    for (const d of [90, 150, 240, 300, 600]) {
      const [a, b] = window(d);
      // each cycle peaks once: count the local maxima over the window's frames
      let peaks = 0;
      for (let f = a + 1; f < b; f++) {
        const [p, c, n] = [f - 1, f, f + 1].map((x) => aiShimmerAt(x, d, 30));
        if (c > p && c >= n) peaks++;
      }
      const cycles = Math.floor((b - a) / 24);
      expect(peaks).toBe(cycles);
      if (cycles) expect((b - a) / cycles).toBeGreaterThanOrEqual(24);
    }
  });

  it('a clip whose Hold would be under 1 s compresses the beats into D − 1 s; too short for one cycle stays still', () => {
    // D = 140 at 60 fps: 40 % is 56 < 60, so the beats (0–60 %) end at 80 = D − 1 s and every share scales by
    // 80 / 0.6: the window is 20 → 60 (one 40-frame cycle) instead of 21 → 63, and the Hold from 80 is still.
    expect(aiShimmerAt(20, 140, 60)).toBe(0);
    expect(aiShimmerAt(40, 140, 60)).toBeCloseTo(1, 12);
    for (let f = 60; f < 140; f++) expect(aiShimmerAt(f, 140, 60)).toBe(0);
    // D = 72 at 30 fps: compressed to a 21-frame window, under one 24-frame cycle: no shimmer at all.
    for (let f = 0; f < 72; f++) expect(aiShimmerAt(f, 72, 30)).toBe(0);
    // D = 80 at 30 fps (not compressed: 40 % is 32 frames): window 12 → 36, exactly one 24-frame cycle.
    expect(aiShimmerAt(24, 80, 30)).toBeCloseTo(1, 12);
    for (let f = 36; f < 80; f++) expect(aiShimmerAt(f, 80, 30)).toBe(0);
    // a 1-frame still never shimmers
    expect(aiShimmerAt(0, 1, 30)).toBe(0);
  });

  it('the beat starts where the motion rule starts it: the card at 15 %, InlineAiThinking at 25 %; both end at 45 %', () => {
    expect(AI_THINKING_FROM).toEqual({ card: 0.15, inline: 0.25 });
    // D = 150: the card's window is 23 → 68 (one 45-frame cycle), the inline block's 38 → 68 (one 30-frame cycle).
    expect(aiShimmerAt(30, 150, 30)).toBeGreaterThan(0);
    expect(aiShimmerAt(30, 150, 30, 0.25)).toBe(0);
    expect(aiShimmerAt(38, 150, 30, 0.25)).toBe(0);
    expect(aiShimmerAt(53, 150, 30, 0.25)).toBeCloseTo(1, 12);
    for (let f = 68; f < 150; f++) {
      expect(aiShimmerAt(f, 150, 30)).toBe(0);
      expect(aiShimmerAt(f, 150, 30, 0.25)).toBe(0);
    }
    // the default is the card's start
    for (let f = 0; f < 150; f++) expect(aiShimmerAt(f, 150, 30)).toBe(aiShimmerAt(f, 150, 30, AI_THINKING_FROM.card));
  });

  it('useAiShimmer reads the frame and the video config', () => {
    Object.assign(clock, { frame: 30, durationInFrames: 150, fps: 30 });
    expect(useAiShimmer()).toBe(aiShimmerAt(30, 150, 30));
    expect(useAiShimmer()).toBeGreaterThan(0);
    clock.frame = 0;
    expect(useAiShimmer()).toBe(0);
    clock.frame = 53;
    expect(useAiShimmer(0.25)).toBe(aiShimmerAt(53, 150, 30, 0.25));
  });
});

describe('the thinking lines animate themselves; a number overrides', () => {
  it('AiTextLines without shimmer is the animated lines; with a number it draws that phase', () => {
    const live = AiTextLines({ width: 240 }) as StyledEl;
    expect(live.type).toBe(AnimatedAiTextLines);
    expect(live.props.width).toBe(240);
    const frozen = AiTextLines({ width: 240, shimmer: 0 }) as StyledEl;
    expect(frozen.type).toBe('div');
  });

  it('AnimatedAiTextLines passes the template clock to AiTextLines', () => {
    clock.frame = 30;
    const el = AnimatedAiTextLines({ width: 225 }) as StyledEl;
    expect(el.type).toBe(AiTextLines);
    expect(el.props).toEqual({ width: 225, shimmer: aiShimmerAt(30, 150, 30) });
    clock.frame = 53;
    const inline = AnimatedAiTextLines({ width: 225, from: 0.25 }) as StyledEl;
    expect(inline.props).toEqual({ width: 225, shimmer: aiShimmerAt(53, 150, 30, 0.25) });
    // AiTextLines hands its beat start to the animated lines
    expect((AiTextLines({ width: 225, from: 0.25 }) as StyledEl).props).toEqual({ width: 225, from: 0.25 });
  });

  it('AiThinkingCard (process) and InlineAiThinking use the same helper', () => {
    const card = ofType(AiThinkingCard({ state: 'process', title: 't' }), AiTextLines);
    const inline = ofType(InlineAiThinking({ focused: false }), AiTextLines);
    expect(card).toHaveLength(1);
    expect(inline).toHaveLength(1);
    expect(card[0].props.from).toBeUndefined(); // the card's beat (15 %) is the default
    expect(inline[0].props.from).toBe(AI_THINKING_FROM.inline);
    for (const lines of [card[0], inline[0]]) {
      expect(lines.props.shimmer).toBeUndefined();
      expect((AiTextLines(lines.props as { width: number }) as StyledEl).type).toBe(AnimatedAiTextLines);
    }
    // rendered: each draws the helper's phase for its beat, it moves with the frame, and both rest from 45 %
    const seen = new Set<string>();
    const phase = (v: number) => `${Math.round(v * 100)}% 0%`;
    for (const frame of [0, 23, 30, 38, 45, 53, 60, 68, 100, 149]) {
      clock.frame = frame;
      const c = positions(renderToStaticMarkup(createElement(AiThinkingCard, { state: 'process', title: 't' })));
      const i = positions(renderToStaticMarkup(createElement(InlineAiThinking, { focused: false })));
      const wc = phase(aiShimmerAt(frame, 150, 30)), wi = phase(aiShimmerAt(frame, 150, 30, 0.25));
      expect(c).toEqual([wc, wc, wc]);
      expect(i).toEqual([wi, wi, wi]);
      if (frame >= 68) expect([wc, wi]).toEqual(['0% 0%', '0% 0%']);
      seen.add(wc).add(wi);
    }
    expect(seen.size).toBeGreaterThan(3);
  });

  it('a number freezes both pieces at that phase (0 = the sheet gradient)', () => {
    clock.frame = 45; // mid-cycle on the clock
    expect(aiShimmerAt(45, 150, 30)).toBeGreaterThan(0.5);
    for (const [shimmer, want] of [[0, '0% 0%'], [0.5, '50% 0%'], [2, '100% 0%']] as const) {
      const c = positions(renderToStaticMarkup(createElement(AiThinkingCard, { state: 'process', title: 't', shimmer })));
      const i = positions(renderToStaticMarkup(createElement(InlineAiThinking, { focused: true, shimmer })));
      expect(c).toEqual([want, want, want]);
      expect(i).toEqual([want, want, want]);
    }
  });

  it('frame-driven only: no CSS animation or transition in the rendered pieces', () => {
    clock.frame = 30;
    for (const el of [
      createElement(AiThinkingCard, { state: 'process', title: 't' }),
      createElement(InlineAiThinking, { focused: false }),
      createElement(AiTextLines, { width: 200 }),
    ]) {
      const html = renderToStaticMarkup(el);
      expect(html).not.toMatch(/animation|transition|@keyframes/);
    }
  });

  it('the result card has no thinking lines, so nothing animates there', () => {
    expect(ofType(AiThinkingCard({ state: 'result', title: 't' }), AiTextLines)).toHaveLength(0);
  });
});
