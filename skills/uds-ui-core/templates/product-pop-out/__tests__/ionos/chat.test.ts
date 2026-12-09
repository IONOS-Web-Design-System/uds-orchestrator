import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// R19 (user 2026-12-01): "the chat bubble for ai thinking process and reaction should be exclusive, reuse the same ai
// gradient background with animated three dots, and a smooth transition of typography trace streaming".
// The AI bubble thinks (three white dots waving on the AI gradient, compact), grows to the reply's box (anchored at the
// tail corner, on the entrance curve), then streams the reply with a soft trailing edge. From the Hold on, and on any
// still, it is exactly the R8 bubble: `fixtures/chatBubble-r8.json` is today's markup, rendered before R19.
// The remotion hooks are stubbed so the pieces run outside a composition; `clock` is what they see.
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

import {
  AnimatedChatBubble, CHAT_DOTS_BOX, CHAT_REPLY_REST, ChatBubble, chatDotsCycles, chatReplyAt, chatReplyFrozen,
  streamBars, streamLines, STREAM_EDGE, useChatReply,
} from '../../ionos/ChatBubble';
import { hyphenate, SHY } from '../../ionos/hyphenate';
import { AI_THINKING_FROM, aiResultWindow, aiThinkingWindow } from '../../ionos/parts';
import { AI_END, AI_START, TEXT_INVERT } from '../../ionos/tokens';
import { kids, visible, walk, type StyledEl } from './helpers';

const style = (el: StyledEl) => (el.props.style ?? {}) as Record<string, unknown>;
const html = (props: Record<string, unknown>) => renderToStaticMarkup(createElement(ChatBubble as never, props as never));
const LONG = 'Ihre Rechnungsstellung und Datenschutzgrundverordnung sind vollständig dokumentiert';
const SHORT = 'Ja, samstags 9–14 Uhr.';
const R8 = JSON.parse(readFileSync(join(__dirname, 'fixtures', 'chatBubble-r8.json'), 'utf8')) as Record<string, string>;
/** R19c: the rest is the R8 markup plus exactly one declaration on the root, the bubble's own alignment (Figma 765:6210
 *  / 834:19622: the reply on the right, the visitor's message on the left, by their tail corners), whatever wraps it. */
const GOLDEN = Object.fromEntries(Object.entries(R8).map(([k, m]) => [k,
  m.replace(/^<div style="([^"]*)"/, (_, st) => `<div style="${st};${k.startsWith('ai') ? 'margin-left' : 'margin-right'}:auto"`)]));
/** The props of each golden markup (R8's ChatBubble, before R19). */
const CASES: Record<string, Record<string, unknown>> = {
  aiShort: { from: 'ai', text: SHORT },
  aiLong: { from: 'ai', text: LONG },
  aiLong200: { from: 'ai', text: LONG, maxWidth: 200 },
  aiEn: { from: 'ai', text: 'Yes, we are open on Saturdays from nine to two.', lang: 'en' },
  aiSkeleton: { from: 'ai' },
  aiSkeleton100: { from: 'ai', maxWidth: 100 },
  aiNarrow: { from: 'ai', maxWidth: 20 },
  aiNarrowText: { from: 'ai', text: LONG, maxWidth: 20 },
  selfShort: { from: 'self', text: 'Haben Sie samstags geöffnet?' },
  selfLong: { from: 'self', text: LONG },
  selfSkeleton: { from: 'self' },
};
const AI_CASES = Object.keys(CASES).filter((k) => k.startsWith('ai'));
const FPS = [24, 25, 30, 50, 60];
const DURATIONS = [1, 30, 45, 60, 72, 80, 90, 120, 140, 150, 180, 240, 300, 450, 600, 900];
const STARTS = [AI_THINKING_FROM.card, AI_THINKING_FROM.inline];

/** The rendered tree of the AI bubble at the clock's frame (the animated piece, expanded once). */
const liveTree = (props: Record<string, unknown>) => AnimatedChatBubble(props as never) as StyledEl;
/** The streamed units (spans) of a tree, in order. */
const spans = (root: StyledEl) => walk(root).filter((n) => n.type === 'span');
/** The text box: the element carrying `lang`. */
const textBox = (root: StyledEl) => walk(root).find((n) => n.props.lang !== undefined)!;

beforeEach(() => Object.assign(clock, { frame: 0, durationInFrames: 150, fps: 30 }));

describe('the API: the AI bubble animates on the template clock; a number freezes it; the self bubble never moves', () => {
  it('no shimmer: the AI bubble is the animated piece (its beat from `start`); a number draws it; self is drawn', () => {
    const live = ChatBubble({ from: 'ai', text: SHORT }) as StyledEl;
    expect(live.type).toBe(AnimatedChatBubble);
    expect(live.props).toMatchObject({ text: SHORT, maxWidth: 260 });
    expect((ChatBubble({ from: 'ai', text: SHORT, start: 0.25 }) as StyledEl).props.start).toBe(0.25);
    expect((ChatBubble({ from: 'ai', text: SHORT, shimmer: 0 }) as StyledEl).type).toBe('div');
    expect((ChatBubble({ from: 'ai', text: SHORT, shimmer: 1 }) as StyledEl).type).toBe('div');
    expect((ChatBubble({ from: 'self', text: SHORT }) as StyledEl).type).toBe('div');
    // a blank text is no message: the same element as none
    expect(ChatBubble({ from: 'ai', text: '  ' })).toEqual(ChatBubble({ from: 'ai' }));
  });

  it('the self bubble is today\'s at every frame, whatever shimmer or start say', () => {
    for (const frame of [0, 23, 45, 68, 80, 89, 90, 149]) {
      clock.frame = frame;
      for (const k of ['selfShort', 'selfLong', 'selfSkeleton']) {
        expect(html(CASES[k]!), `${k}@${frame}`).toBe(GOLDEN[k]);
        expect(html({ ...CASES[k], shimmer: 1, start: 0.25 })).toBe(GOLDEN[k]);
      }
    }
  });
});

describe('rest and still: exactly the R8 bubble (today\'s markup)', () => {
  it('shimmer 0 (and below) is today\'s render, prop for prop', () => {
    for (const k of AI_CASES) {
      expect(html({ ...CASES[k], shimmer: 0 }), k).toBe(GOLDEN[k]);
      expect(html({ ...CASES[k], shimmer: -2 }), k).toBe(GOLDEN[k]);
    }
  });

  it('on the clock, from the end of the reply beat (60 %) to the last frame, and on a 1-frame still', () => {
    for (const k of AI_CASES) {
      for (const frame of [90, 100, 149]) {
        clock.frame = frame;
        expect(html(CASES[k]!), `${k}@${frame}`).toBe(GOLDEN[k]);
      }
      Object.assign(clock, { frame: 0, durationInFrames: 1 });
      expect(html(CASES[k]!), `${k} still`).toBe(GOLDEN[k]);
      Object.assign(clock, { durationInFrames: 150 });
    }
  });

  it('the rest state from the Hold on, at every duration, frame rate and beat start', () => {
    for (const fps of FPS) for (const d of DURATIONS) for (const start of STARTS) {
      const [, h] = aiResultWindow(d, fps);
      for (let f = Math.max(0, h); f < d; f++) expect(chatReplyAt(f, d, fps, start), `${d}@${fps} f${f}`).toEqual(CHAT_REPLY_REST);
      expect(chatReplyAt(d - 1, d, fps, start)).toEqual(CHAT_REPLY_REST);
    }
    expect(CHAT_REPLY_REST).toEqual({ pulse: [0, 0, 0], dots: 0, grow: 1, stream: 1 });
  });
});

describe('the beats: thinking 15 % → 45 %, the reply 45 % → 60 %, the Hold after', () => {
  it('aiResultWindow is the rule\'s 45 % → 60 %, compressed into D − 1 s like the thinking beat', () => {
    expect(aiResultWindow(150, 30)).toEqual([68, 90]);
    expect(aiResultWindow(180, 30)).toEqual([81, 108]);
    expect(aiResultWindow(300, 30)).toEqual([135, 180]);
    expect(aiResultWindow(140, 60)).toEqual([60, 80]); // 40 % of 140 is under 1 s: the beats end at D − 1 s
    for (const fps of FPS) for (const d of DURATIONS) {
      const [a, b] = aiThinkingWindow(d, fps);
      const [b2, h] = aiResultWindow(d, fps);
      expect(b2).toBe(b);
      if (d < fps) continue; // a clip under 1 s has no beats: every frame is the rest (the next test)
      expect(h).toBeGreaterThanOrEqual(b);
      expect(a).toBeLessThanOrEqual(b);
    }
  });

  it('a bare <ChatBubble from="ai" text=…/> thinks from 15 %, grows and streams from 45 %, rests at 60 %', () => {
    // D = 150 at 30 fps: thinking 23 → 68, the reply 68 → 90
    for (const f of [0, 10, 23]) expect(chatReplyAt(f, 150, 30)).toEqual({ pulse: [0, 0, 0], dots: 1, grow: 0, stream: 0 });
    expect(chatReplyAt(40, 150, 30).pulse.some((p) => p > 0)).toBe(true);
    expect(chatReplyAt(68, 150, 30)).toEqual({ pulse: [0, 0, 0], dots: 1, grow: 0, stream: 0 });
    const mid = chatReplyAt(75, 150, 30);
    expect(mid.grow).toBeGreaterThan(0);
    expect(mid.dots).toBeLessThan(1);
    expect(chatReplyAt(89, 150, 30).stream).toBeLessThan(1);
    expect(chatReplyAt(89, 150, 30).grow).toBe(1);
    expect(chatReplyAt(90, 150, 30)).toEqual(CHAT_REPLY_REST);
    // `start` moves the thinking beat (moment in app: 25 %); the reply keeps its beat
    expect(chatReplyAt(30, 150, 30, AI_THINKING_FROM.inline).pulse).toEqual([0, 0, 0]);
    expect(chatReplyAt(45, 150, 30, AI_THINKING_FROM.inline).pulse.some((p) => p > 0)).toBe(true);
    expect(chatReplyAt(80, 150, 30, AI_THINKING_FROM.inline)).toEqual(chatReplyAt(80, 150, 30));
  });

  it('the sequence only moves forward: the dots fade as the gradient grows, then the reply streams to the end', () => {
    for (const fps of FPS) for (const d of DURATIONS) for (const start of STARTS) {
      let prev = chatReplyAt(0, d, fps, start);
      for (let f = 1; f < d; f++) {
        const s = chatReplyAt(f, d, fps, start);
        const m = `${d}@${fps} f${f}`;
        expect(s.grow, m).toBeGreaterThanOrEqual(prev.grow);
        expect(s.stream, m).toBeGreaterThanOrEqual(prev.stream);
        expect(s.dots, m).toBeLessThanOrEqual(prev.dots);
        for (const v of [s.grow, s.stream, s.dots, ...s.pulse]) {
          expect(v, m).toBeGreaterThanOrEqual(0);
          expect(v, m).toBeLessThanOrEqual(1);
        }
        // the text streams only into a grown bubble: its left edge is within 3 % of the way (≤ 6 px of a 260 px
        // bubble, inside the 16 px padding), so no letter shows outside the gradient (at 90 % the first "J" did)
        if (s.stream > 0) expect(s.grow, m).toBeGreaterThanOrEqual(0.97);
        // nothing jumps: in a clip of 5 s or more no 1/30 s grows the bubble by more than a quarter of the way (on the
        // entrance curve the first frame took 0.53 of it)
        if (d >= 5 * fps) expect(s.grow - prev.grow, m).toBeLessThanOrEqual((0.25 * 30) / fps);
        // the dots never wave while the bubble grows
        if (s.grow > 0) expect(s.pulse, m).toEqual([0, 0, 0]);
        prev = s;
      }
    }
  });
});

describe('the dots: a staggered wave in whole cycles inside the thinking beat, nothing outside it', () => {
  it('whole cycles of 2/3 s to 4/3 s (20 frames at 30 fps), none in a beat under 0.4 s', () => {
    expect(chatDotsCycles(45, 30)).toBe(2); // the card's beat at D = 150: two 0.75 s waves
    expect(chatDotsCycles(30, 30)).toBe(1); // the inline beat at D = 150
    expect(chatDotsCycles(54, 30)).toBe(2);
    expect(chatDotsCycles(90, 30)).toBe(4);
    expect(chatDotsCycles(12, 30)).toBe(1);
    expect(chatDotsCycles(11, 30)).toBe(0);
    expect(chatDotsCycles(90, 60)).toBe(2); // seconds, not frames
  });

  it('each dot crests once per cycle, one after another (0, 1, 2), and rests exactly outside the beat', () => {
    for (const fps of FPS) for (const d of DURATIONS) for (const start of STARTS) {
      const [a, b] = aiThinkingWindow(d, fps, start);
      const cycles = chatDotsCycles(b - a, fps);
      const crests: number[][] = [[], [], []];
      for (let f = 0; f < d; f++) {
        const p = chatReplyAt(f, d, fps, start).pulse;
        if (f <= a || f >= b) expect(p, `${d}@${fps} f${f}`).toEqual([0, 0, 0]);
        for (const j of [0, 1, 2]) {
          const [q, r] = [chatReplyAt(f - 1, d, fps, start).pulse[j]!, chatReplyAt(f + 1, d, fps, start).pulse[j]!];
          if (p[j]! > q && p[j]! >= r) crests[j]!.push(f);
        }
      }
      for (const j of [0, 1, 2]) expect(crests[j]!.length, `${d}@${fps} from ${start} dot ${j}`).toBe(cycles);
      // staggered: within a cycle, dot 0 crests first
      for (let c = 0; c < cycles; c++) {
        expect(crests[0]![c]!).toBeLessThanOrEqual(crests[1]![c]!);
        expect(crests[1]![c]!).toBeLessThanOrEqual(crests[2]![c]!);
      }
    }
  });

  it('three white 6 px dots, a 5 px gap, centred on the 19 px line of a compact 60 × 43 bubble at the tail corner', () => {
    expect(CHAT_DOTS_BOX).toEqual({ width: 60, height: 43 });
    clock.frame = 10; // before the beat: still dots
    const t = liveTree(CASES.aiShort!);
    const row = walk(t).find((n) => style(n).gap === 5)!;
    expect(style(row)).toMatchObject({ position: 'absolute', right: 16, bottom: 12, height: 19, display: 'flex', alignItems: 'center' });
    const dots = walk(row).filter((n) => style(n).width === 6);
    expect(dots).toHaveLength(3);
    for (const d of dots) expect(style(d)).toMatchObject({ width: 6, height: 6, borderRadius: 999, backgroundColor: TEXT_INVERT });
    // a still dot: level, at its resting opacity
    for (const d of dots) expect(style(d).transform).toBe('translateY(0px)');
    // mid-wave: the cresting dot is lifted and brighter; only opacity and translateY move
    clock.frame = 30;
    const wave = walk(liveTree(CASES.aiShort!)).filter((n) => style(n).width === 6 && style(n).height === 6);
    const ops = wave.map((d) => style(d).opacity as number);
    expect(Math.max(...ops)).toBeGreaterThan(Math.min(...ops));
    for (const d of wave) expect(Object.keys(style(d)).sort()).toEqual(
      ['backgroundColor', 'borderRadius', 'flexShrink', 'height', 'opacity', 'transform', 'width'],
    );
  });
});

describe('the transition: the gradient grows from the dots box to the reply\'s box, anchored at the tail corner', () => {
  it('a layer under the text, right 0 / bottom 0, the AI radius and the sheet gradient; width and height interpolate', () => {
    for (const frame of [10, 68, 70, 72, 75, 80, 89]) {
      clock.frame = frame;
      const t = liveTree(CASES.aiLong!);
      const s = chatReplyAt(frame, 150, 30);
      expect(style(t).background).toBeUndefined(); // the box itself carries no fill while it animates
      expect(style(t).position).toBe('relative');
      const [layer] = walk(t).filter((n) => style(n).background !== undefined);
      expect(style(layer!)).toMatchObject({
        position: 'absolute', right: 0, bottom: 0, borderRadius: '16px 16px 4px 16px',
        background: `linear-gradient(20.99deg, ${AI_START} 0%, ${AI_END} 100%)`,
      });
      const g = s.grow;
      const want = (c: number) => (g >= 1 ? '100%' : `calc(${c}px + (100% - ${c}px) * ${+g.toFixed(4)})`);
      expect(style(layer!).width).toBe(want(60));
      expect(style(layer!).height).toBe(want(43));
      // the layer comes first: the dots and the text paint over it
      expect(walk(t).indexOf(layer!)).toBe(1);
    }
  });

  it('the dots fade out as it grows (opacity only), into the reply\'s first frames, and are gone once it streams', () => {
    for (const frame of [68, 70, 72, 74, 80]) {
      clock.frame = frame;
      const row = walk(liveTree(CASES.aiShort!)).find((n) => style(n).gap === 5)!;
      expect(style(row).opacity).toBe(chatReplyAt(frame, 150, 30).dots);
    }
    for (let f = 68; f < 90; f++) {
      const s = chatReplyAt(f, 150, 30);
      if (s.stream >= 0.25) expect(s.dots).toBe(0); // R32: before, they were gone once it had grown (an empty gradient)
    }
  });
});

describe('the stream: the reply reveals left → right with a soft trailing edge; the text never moves', () => {
  /** The band windows (each holds one copy of the text) of a live tree, in order. */
  const bandsOf = (t: StyledEl) => kids(walk(t).find((n) => style(n).containerType !== undefined)!);
  /** A band's edge (0 .. 1 + STREAM_EDGE) from its window's `left` (`(edge − 1 − STREAM_EDGE) · 100cqw`). */
  const edgeOf = (b: StyledEl) => +(parseFloat(String(style(b).left)) / 100 + 1 + STREAM_EDGE).toFixed(6);

  it('a soft edge: each band window ramps to transparent over its right STREAM_EDGE; earlier text is full, later none', () => {
    clock.frame = 80;
    const [band] = bandsOf(liveTree(CASES.aiLong!));
    const pct = +((100 * STREAM_EDGE) / (1 + STREAM_EDGE)).toFixed(3);
    expect(style(band!).maskImage).toBe(`linear-gradient(to left, transparent 0%, #000 ${pct}%)`);
    expect(style(band!).WebkitMaskImage).toBe(style(band!).maskImage);
    expect(style(band!).width).toBe(`${+((1 + STREAM_EDGE) * 100).toFixed(4)}cqw`);
    // mid-stream a band's edge is inside its line: some of it full, its newest part ramping, the rest hidden
    const mid = streamLines(0.5);
    expect(mid.some((e) => e > STREAM_EDGE && e < 1)).toBe(true);
  });

  it('the text is laid out at its final wrap from the first frame: same boxes, same text, only paint moves', () => {
    const rest = ChatBubble({ ...CASES.aiLong, shimmer: 0 } as never) as StyledEl;
    const restText = textBox(rest);
    const restClip = walk(rest).find((n) => n.props.children === restText)!;
    const seen = new Set<string>();
    for (let frame = 0; frame < 90; frame++) {
      clock.frame = frame;
      const t = liveTree(CASES.aiLong!);
      const box = textBox(t);
      const clip = walk(t).find((n) => kids(n)[0] === box)!;
      // the outer box, the clip and the text keep every layout property of the rest tree
      const { background: _bg, ...restOuter } = style(rest);
      expect(style(t)).toEqual({ ...restOuter, position: 'relative' });
      expect(style(clip)).toEqual({ ...style(restClip), position: 'relative' });
      // the in-flow text box: every property of the rest's, transparent (the band copies paint the reply); the same text
      const { color: boxInk, ...boxRest } = style(box);
      const { color: restInk, ...restTextRest } = style(restText);
      expect(boxRest).toEqual(restTextRest);
      expect(restInk).toBe(TEXT_INVERT);
      expect(boxInk).toBe('transparent');
      expect(box.props.lang).toBe(restText.props.lang);
      expect(box.props.children).toBe(restText.props.children);
      seen.add(bandsOf(t).map(edgeOf).join(','));
    }
    expect(seen.size).toBeGreaterThan(10);
  });

  it('streams in reading order inside the reply beat: nothing before it, all of it by its end', () => {
    for (let frame = 0; frame < 90; frame++) {
      clock.frame = frame;
      const edges = bandsOf(liveTree(CASES.aiLong!)).map(edgeOf);
      const s = chatReplyAt(frame, 150, 30);
      expect(edges).toEqual(streamLines(s.stream).map((e) => +e.toFixed(6)));
      if (frame <= 68) expect(edges).toEqual([0, 0, 0]);
    }
    clock.frame = 89; // the last live frame: lines 1 and 2 whole, line 3 well under way
    const last = bandsOf(liveTree(CASES.aiLong!)).map(edgeOf);
    expect(last[0]).toBeCloseTo(1 + STREAM_EDGE, 6);
    expect(last[1]).toBeCloseTo(1 + STREAM_EDGE, 6);
    expect(last[2]!).toBeGreaterThan(0.5);
  });

  it('soft hyphens are kept: the streamed text hyphenates exactly like the rest text', () => {
    clock.frame = 80;
    const t = liveTree(CASES.aiLong!);
    const copies = walk(t).filter((n) => n.props.lang !== undefined);
    for (const c of copies) expect(c.props.children).toBe(hyphenate(LONG, 'de'));
    expect(copies[0]!.props.children).toContain(SHY);
    // an English reply is not hyphenated, streamed or not
    for (const c of walk(liveTree(CASES.aiEn!)).filter((n) => n.props.lang !== undefined)) expect(c.props.children).toBe(CASES.aiEn!.text);
  });
});

describe('no text: the skeleton reply writes its two white bars on', () => {
  const bars = (t: StyledEl) => walk(t).filter((n) => style(n).backgroundColor === 'rgba(255,255,255,0.6)');
  it('each bar sits in a fixed slot of its full width; its fill grows left → right, one after the other', () => {
    let prev = [0, 0];
    for (let frame = 0; frame < 90; frame++) {
      clock.frame = frame;
      const t = liveTree(CASES.aiSkeleton!);
      const fills = bars(t);
      expect(fills).toHaveLength(2);
      const slots = walk(t).filter((n) => fills.includes(n.props.children as StyledEl));
      expect(slots.map((n) => style(n).width)).toEqual([160, 110]);
      for (const slot of slots) expect(style(slot)).toMatchObject({ height: 8, flexShrink: 0, position: 'relative' });
      const w = fills.map((f) => style(f).width as number);
      const written = [w[0]! / 160, w[1]! / 110];
      expect(written[0]!).toBeGreaterThanOrEqual(prev[0]!);
      expect(written[1]!).toBeGreaterThanOrEqual(prev[1]!);
      expect(written[0]!).toBeGreaterThanOrEqual(written[1]!);
      for (const f of fills) expect(style(f)).toMatchObject({ height: 8, borderRadius: 999 });
      if (frame <= 68) expect(written).toEqual([0, 0]);
      prev = written;
    }
    expect(prev[0]).toBeGreaterThan(0.95);
    clock.frame = 90;
    expect(html(CASES.aiSkeleton!)).toBe(GOLDEN.aiSkeleton);
  });
});

describe('a number freezes the AI bubble: 0 = the reply at rest, 1 = the thinking dots, in between along the sequence', () => {
  it('chatReplyFrozen: 0 and below are the rest, 1 and above the still dots, never a wave', () => {
    expect(chatReplyFrozen(0)).toEqual(CHAT_REPLY_REST);
    expect(chatReplyFrozen(-1)).toEqual(CHAT_REPLY_REST);
    expect(chatReplyFrozen(1)).toEqual({ pulse: [0, 0, 0], dots: 1, grow: 0, stream: 0 });
    expect(chatReplyFrozen(3)).toEqual(chatReplyFrozen(1));
    let prev = chatReplyFrozen(1);
    for (let t = 0.95; t >= 0; t -= 0.05) {
      const s = chatReplyFrozen(t);
      expect(s.pulse).toEqual([0, 0, 0]);
      expect(s.grow).toBeGreaterThanOrEqual(prev.grow);
      expect(s.stream).toBeGreaterThanOrEqual(prev.stream);
      expect(s.dots).toBeLessThanOrEqual(prev.dots);
      prev = s;
    }
    // in between is a picture of its own: half-way the bubble has grown and the reply is part streamed
    const half = chatReplyFrozen(0.5);
    expect(half.grow).toBe(1);
    expect(half.stream).toBeGreaterThan(0);
    expect(half.stream).toBeLessThan(1);
  });

  it('shimmer 1 draws the compact dots bubble with the reply laid out but transparent; the clock does not move it', () => {
    for (const frame of [0, 40, 80, 149]) {
      clock.frame = frame;
      const t = ChatBubble({ from: 'ai', text: LONG, shimmer: 1 }) as StyledEl;
      const [layer] = walk(t).filter((n) => style(n).background !== undefined);
      expect(style(layer!).width).toBe('calc(60px + (100% - 60px) * 0)');
      expect(style(layer!).height).toBe('calc(43px + (100% - 43px) * 0)');
      expect(style(textBox(t)).color).toBe('transparent');
      const stage = walk(t).find((n) => style(n).containerType !== undefined)!;
      expect(kids(stage).map((b) => style(b).left)).toEqual(new Array(3).fill(`${-(1 + STREAM_EDGE) * 100}cqw`));
      expect(html({ from: 'ai', text: LONG, shimmer: 1 })).toBe(html({ from: 'ai', text: LONG, shimmer: 1 }));
    }
  });
});

describe('narrow widths clamp at 0', () => {
  it('a bubble narrower than the dots box shrinks the box to its width; nothing is negative', () => {
    for (const maxWidth of [0, 10, 20, 40, 59, 60, 100]) for (const text of [undefined, LONG]) {
      for (const shimmer of [1, 0.7, 0.4]) {
        const t = ChatBubble({ from: 'ai', text, maxWidth, shimmer }) as StyledEl;
        const [layer] = walk(t).filter((n) => style(n).background !== undefined);
        const base = Number(/calc\(([\d.]+)px/.exec(String(style(layer!).width))?.[1] ?? 0);
        expect(base).toBeGreaterThanOrEqual(0);
        expect(base).toBeLessThanOrEqual(Math.max(0, Math.min(60, maxWidth)));
        for (const n of walk(t)) {
          for (const k of ['width', 'height']) {
            const v = style(n)[k];
            if (typeof v === 'number') expect(v, `${maxWidth} ${k}`).toBeGreaterThanOrEqual(0);
          }
        }
      }
    }
  });
});

describe('frame-driven only', () => {
  it('no CSS animation or transition at any frame', () => {
    for (const frame of [0, 30, 50, 70, 80, 89, 90]) {
      clock.frame = frame;
      for (const k of AI_CASES) expect(html(CASES[k]!)).not.toMatch(/animation|transition|@keyframes/);
    }
  });

  it('useChatReply reads the frame and the video config', () => {
    Object.assign(clock, { frame: 75, durationInFrames: 150, fps: 30 });
    expect(useChatReply()).toEqual(chatReplyAt(75, 150, 30));
    Object.assign(clock, { frame: 50, durationInFrames: 180, fps: 30 });
    expect(useChatReply(0.25)).toEqual(chatReplyAt(50, 180, 30, 0.25));
  });
});

// R19b (user 2026-12-01): "the chat bubble template animation has a jumpy bug visually when the three dot turning to
// text skeleton". Measured frame by frame in r25 / r28 (agent-svc's capture, root space): the box, the gradient and
// the dots were continuous, but each skeleton bar appeared at half its width in one frame (0 → 81 of 160 px, 0 → 44
// of 110), the entrance curve squeezed into the stream. What a viewer sees of a frame, in the bubble's own units:
/** The gradient's growth (0..1), each dot's effective opacity (row × dot) and lift, each bar's drawn width, and the
 *  in-flow layout (every element a parent lays out, absolute layers left out, paint ignored). */
function seen(t: StyledEl) {
  const nodes = walk(t);
  const layer = nodes.find((n) => style(n).background !== undefined)!;
  const lw = String(style(layer).width);
  const grow = layer === t || lw === '100%' ? 1 : Number(/\* ([\d.]+)\)$/.exec(lw)![1]);
  const row = nodes.find((n) => style(n).gap === 5);
  const rowOp = row ? (style(row).opacity as number) : 0;
  const dots = row ? walk(row).filter((n) => style(n).width === 6 && style(n).height === 6) : [];
  const lift = (d: StyledEl) => Number(/translateY\((-?[\d.]+(?:e[-+]?\d+)?)px\)/.exec(String(style(d).transform))![1]);
  return {
    grow,
    dots: [0, 1, 2].map((i) => (dots[i] ? [rowOp * (style(dots[i]!).opacity as number), lift(dots[i]!)] : [0, 0])),
    bars: nodes.filter((n) => style(n).backgroundColor === 'rgba(255,255,255,0.6)').map((n) => style(n).width as number),
    flow: flow(t),
  };
}
const LAYOUT = ['width', 'maxWidth', 'minWidth', 'height', 'boxSizing', 'display', 'flexDirection', 'gap', 'padding', 'marginLeft', 'marginRight',
  'paddingTop', 'marginTop', 'marginBottom', 'flexShrink', 'overflow', 'fontFamily', 'fontWeight', 'fontSize',
  'lineHeight', 'letterSpacing', 'WebkitBoxOrient', 'WebkitLineClamp', 'hyphens', 'overflowWrap'];
const textOf = (c: unknown): string => (typeof c === 'string' ? c : Array.isArray(c) ? c.map(textOf).join('')
  : c && typeof c === 'object' ? textOf((c as StyledEl).props.children) : '');
/** The in-flow layout a parent (a chat column anchored at the bottom) sees: layout styles of every element that is not
 *  absolute; a box with a fixed width and height ends the walk (nothing inside it moves its parent); the text box is
 *  its text. */
function flow(el: unknown): unknown {
  if (!el || typeof el !== 'object') return null;
  const n = el as StyledEl;
  const s = style(n);
  if (s.position === 'absolute') return null;
  const own = Object.fromEntries(LAYOUT.filter((k) => s[k] !== undefined).map((k) => [k, s[k]]));
  if (n.props.lang !== undefined) return { ...own, text: textOf(n.props.children) };
  if (typeof s.width === 'number' && typeof s.height === 'number') return own;
  const c = n.props.children;
  const kids = (Array.isArray(c) ? c.flat(Infinity) : [c]).map(flow).filter((k) => k !== null);
  return { ...own, kids };
}

describe('R19b: every frame of the sequence is continuous (dots → grow → reply → Hold)', () => {
  const REPLIES: Record<string, unknown>[] = [
    { maxWidth: 260 }, { maxWidth: 200 }, { maxWidth: 100 }, { text: LONG }, { text: SHORT, maxWidth: 200 },
  ];

  it('nothing pops: per 1/30 s no bar grows by more than a quarter of its width, nor the gradient, nor a dot', () => {
    for (const fps of FPS) for (const d of [5 * fps, 150, 180, 300].filter((x) => x >= 5 * fps)) {
      for (const start of STARTS) for (const props of REPLIES) {
        Object.assign(clock, { durationInFrames: d, fps, frame: d - 1 });
        const full = seen(liveTree(props)).bars; // the Hold: every bar at its full width
        const k = 30 / fps;
        clock.frame = 0;
        let prev = seen(liveTree({ ...props, start }));
        for (let f = 1; f < d; f++) {
          clock.frame = f;
          const cur = seen(liveTree({ ...props, start }));
          const m = `${JSON.stringify(props).slice(0, 30)} ${d}@${fps} from ${start} f${f}`;
          expect(Math.abs(cur.grow - prev.grow), `${m} grow`).toBeLessThanOrEqual(0.25 * k);
          cur.bars.forEach((w, i) => expect(Math.abs(w - prev.bars[i]!), `${m} bar ${i}: ${prev.bars[i]} → ${w}`)
            .toBeLessThanOrEqual(0.25 * k * full[i]!));
          cur.dots.forEach(([o, y], i) => {
            expect(Math.abs(o! - prev.dots[i]![0]!), `${m} dot ${i} opacity`).toBeLessThanOrEqual(0.25 * k);
            expect(Math.abs(y! - prev.dots[i]![1]!), `${m} dot ${i} lift`).toBeLessThanOrEqual(1 * k);
          });
          prev = cur;
        }
      }
    }
  });

  it('the in-flow box never changes, the Hold switch included: a bottom-anchored chat column never re-anchors', () => {
    for (const props of REPLIES) {
      Object.assign(clock, { durationInFrames: 150, fps: 30, frame: 149 });
      const hold = seen(liveTree(props)).flow;
      expect(hold).toEqual(flow(ChatBubble({ from: 'ai', ...props, shimmer: 0 } as never)));
      for (let f = 0; f < 150; f++) {
        clock.frame = f;
        expect(seen(liveTree(props)).flow, `${JSON.stringify(props).slice(0, 30)} f${f}`).toEqual(hold);
      }
    }
  });
});

// R19c (coordinator 2026-12-01, the R19b concern): in r25 codegen wrapped `<ChatBubble from="ai">` in its own row div, so
// AppWindow's chat stack (which right-aligns only a direct `from="ai"` child) left it on the LEFT: the dots bubble sat
// mid-row and grew leftwards. In Figma (765:6210, 834:19622) the reply is on the right and the visitor's message on the
// left, as their tail corners say. The bubble aligns itself: an auto margin on its root, which a block, a flex row, a
// flex column and a grid parent all honour, so no wrapper and no parent detection can move it.
describe('R19c: the bubble aligns itself (ai right, self left), however it is wrapped', () => {
  const root = (el: unknown) => style(el as StyledEl);
  const STATES = [0, 0.3, 0.6, 1];

  it('the AI bubble root carries marginLeft auto and no right margin, in every state; self the mirror', () => {
    for (const text of [undefined, SHORT, LONG]) for (const maxWidth of [260, 120, 20]) {
      for (const shimmer of STATES) {
        expect(root(ChatBubble({ from: 'ai', text, maxWidth, shimmer })), `ai ${shimmer}`).toMatchObject({ marginLeft: 'auto', width: 'fit-content' });
        expect(root(ChatBubble({ from: 'ai', text, maxWidth, shimmer })).marginRight).toBeUndefined();
        expect(root(ChatBubble({ from: 'self', text, maxWidth, shimmer })), `self ${shimmer}`).toMatchObject({ marginRight: 'auto', width: 'fit-content' });
        expect(root(ChatBubble({ from: 'self', text, maxWidth, shimmer })).marginLeft).toBeUndefined();
      }
      for (let f = 0; f < 150; f += 7) {
        clock.frame = f;
        expect(root(liveTree({ text, maxWidth }))).toMatchObject({ marginLeft: 'auto', width: 'fit-content' });
      }
    }
  });

  it('the margin is the only change to the R8 markup, and the markup says it however a composition wraps the bubble', () => {
    for (const k of Object.keys(CASES)) {
      const m = html({ ...CASES[k], shimmer: 0 });
      expect(m.replace(/;margin-(left|right):auto"/, '"')).toBe(R8[k]);
    }
    const wrappers = [
      (c: unknown) => createElement('div', { style: { display: 'flex', flexDirection: 'column' } }, c as never), // r25's row
      (c: unknown) => createElement('div', null, c as never),                                                    // a block div
      (c: unknown) => createElement('div', { style: { display: 'flex', gap: 8 } }, c as never),                 // a flex row
    ];
    for (const wrap of wrappers) for (const shimmer of [0, 1]) {
      const ai = renderToStaticMarkup(wrap(createElement(ChatBubble, { from: 'ai', shimmer })) as never);
      const self = renderToStaticMarkup(wrap(createElement(ChatBubble, { from: 'self', shimmer })) as never);
      expect(ai).toMatch(/<div style="width:fit-content;[^"]*margin-left:auto"/);
      expect(self).toMatch(/<div style="width:fit-content;[^"]*margin-right:auto"/);
    }
  });
});

// R32 (user 2026-12-01): "checking the chat bubble ai animation, the transition still buggy". Every frame of dots → grow
// → reply → Hold rendered at 2× (gallery, r28's key-moment card, r30's phone chat, a text reply) and the delivered SVG
// rasterised mid-frame. Four defects, each pinned here at the level that would have caught it:
//  1. the SVG Hold switch: the rest tree reused the live tree's fiber ids (`div:0` was the gradient layer live and bar 1
//     / the reply's clip at rest), so agent-svc's capture, which keys elements by fiber path and interpolates each one
//     between frames, morphed the gradient into bar 1 and faded the invisible dots back in over the last 1/30 s;
//  2. per-grapheme spans are inline items: each rounds its advance, so lines ran long, the glyphs settled at the Hold
//     (median 0.2 px, up to 1.5 px; pixel deltas to 159/255), and in 28 of 2010 reply × width pairs a word moved (3
//     changed height);
//  3. a bar's first stream frame could be 2 px wide: an 8 px tall sliver ("|"), not a pill;
//  4. the dots were gone 2–3 frames before the reply's first unit: an empty gradient between them.

/** agent-svc's svg-capture identity (template-addons/svg-capture/identity.ts): an element's id is its fiber path, one
 *  `type:(key ?? index)` per level. A nested children array is a Fragment fiber (`#7:index`); null / false slots count. */
function fiberIds(el: unknown, path = 'root', out = new Map<string, StyledEl>()): Map<string, StyledEl> {
  const node = el as StyledEl;
  out.set(path, node);
  const level = (c: unknown, base: string) => {
    const items = Array.isArray(c) ? c : [c];
    items.forEach((k, i) => {
      if (Array.isArray(k)) level(k, `${base}/#7:${i}`);
      else if (k && typeof k === 'object' && (k as StyledEl).props) {
        const e = k as StyledEl;
        const name = typeof e.type === 'string' ? e.type : (e.type as { name?: string }).name;
        fiberIds(e, `${base}/${name}:${e.key ?? i}`, out);
      }
    });
  };
  const c = node.props.children;
  if (c !== undefined && c !== null && typeof c !== 'string') level(c, path);
  return out;
}

describe('R32: the transition is continuous in the PNG and in the delivered SVG', () => {
  const REPLIES: Record<string, unknown>[] = [{}, { maxWidth: 200 }, { maxWidth: 100 }, { text: LONG }, { text: SHORT, maxWidth: 200 }];

  it('1. the Hold switch is a clean cut in the SVG: below the root the live tree and the rest tree share no id', () => {
    // agent-svc interpolates an id's box and opacity from its last live frame into its first rest frame, and draws the
    // id in the paint phase (in flow or positioned) of its LAST frame; so a shared id either morphs one piece into
    // another (before R32: the gradient layer into bar 1, the dots row into bar 2) or paints a live piece in the rest's
    // phase (a positioned live bar drawn in flow, under the gradient layer). Disjoint ids: one set ends, the other begins.
    for (const props of REPLIES) {
      const rest = fiberIds(ChatBubble({ from: 'ai', ...props, shimmer: 0 } as never));
      for (const frame of [0, 30, 68, 70, 75, 80, 89]) {
        clock.frame = frame;
        const live = fiberIds(liveTree(props));
        const shared = [...rest.keys()].filter((id) => live.has(id));
        expect(shared, `${JSON.stringify(props)} f${frame}`).toEqual(['root']);
        // the live tree's content paints over its gradient layer: it is positioned, after the layer in DOM order
        const content = kids(liveTree(props)).filter((n) => style(n).background === undefined && style(n).gap !== 5);
        for (const n of content) expect(style(n).position, `${JSON.stringify(props)} f${frame}`).toBe('relative');
      }
    }
  });

  it('2. the reply is never split: the text box and every band copy hold the whole reply as ONE text node', () => {
    const rest = ChatBubble({ ...CASES.aiLong, shimmer: 0 } as never) as StyledEl;
    const restText = textBox(rest);
    const { color: _ink, ...typo } = style(restText);
    for (const k of ['aiLong', 'aiShort', 'aiEn', 'aiLong200']) {
      for (let frame = 0; frame < 90; frame += 3) {
        clock.frame = frame;
        const t = liveTree(CASES[k]!);
        const boxes = walk(t).filter((n) => n.props.lang !== undefined);
        expect(spans(t), `${k} f${frame}`).toHaveLength(0);
        const want = hyphenate(CASES[k]!.text as string, (CASES[k]!.lang as string) ?? 'de');
        expect(boxes.length, `${k} f${frame}`).toBe(4); // the in-flow text box and three band copies
        for (const b of boxes) expect(b.props.children, `${k} f${frame}`).toBe(want);
        // the in-flow box is the rest's, but transparent; each copy has every typographic style, at the box's own width
        const [base, ...copies] = boxes;
        if (k === 'aiLong') expect(style(base!)).toEqual({ ...typo, color: 'transparent' });
        for (const c of copies) {
          const { position, left, top, width, ...ctypo } = style(c);
          if (k === 'aiLong') expect(ctypo).toEqual({ ...typo, color: TEXT_INVERT });
          expect({ position, width }).toEqual({ position: 'absolute', width: '100cqw' });
          expect(typeof top).toBe('number');
          expect(String(left)).toMatch(/cqw$/);
        }
      }
    }
  });

  it('2. the bands: one head sweeps line 1, 2, 3 in reading order, a soft edge, nothing at 0 and all of it at 1', () => {
    expect(STREAM_EDGE).toBeGreaterThan(0.1);
    expect(STREAM_EDGE).toBeLessThanOrEqual(0.3);
    expect(streamLines(0)).toEqual([0, 0, 0]);
    expect(streamLines(1)).toEqual([1 + STREAM_EDGE, 1 + STREAM_EDGE, 1 + STREAM_EDGE]);
    let prev = streamLines(0);
    for (let s = 0.01; s <= 1.0001; s += 0.01) {
      const e = streamLines(s);
      for (const i of [0, 1, 2]) expect(e[i]!).toBeGreaterThanOrEqual(prev[i]!);
      // line i + 1 starts only once line i's edge has reached its end (its last letters may still be fading in)
      for (const i of [1, 2]) if (e[i]! > 0) expect(e[i - 1]!).toBeGreaterThanOrEqual(1);
      prev = e;
    }
  });

  it('2. each band is a constant-size masked window (export-safe) that slides; its copy stays put', () => {
    const sizes = [new Set<string>(), new Set<string>(), new Set<string>()];
    for (let frame = 0; frame < 90; frame++) {
      clock.frame = frame;
      const t = liveTree(CASES.aiLong!);
      const stage = walk(t).find((n) => style(n).containerType !== undefined)!;
      expect(style(stage)).toMatchObject({ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, containerType: 'inline-size' });
      const bands = kids(stage);
      expect(bands).toHaveLength(3);
      const edges = streamLines(chatReplyAt(frame, 150, 30).stream);
      let bottom = 0;
      bands.forEach((b, i) => {
        const s = style(b);
        expect(s.top, `band ${i} top`).toBe(bottom); // contiguous: the headroom, line 1, 2, 3 and below
        bottom = (s.top as number) + (s.height as number);
        sizes[i]!.add(JSON.stringify([s.width, s.height, s.maskImage, s.WebkitMaskImage]));
        expect(s.left).toBe(`${+((edges[i]! - 1 - STREAM_EDGE) * 100).toFixed(4)}cqw`);
        const copy = kids(b)[0]!;
        expect(style(copy).left).toBe(`${+((1 + STREAM_EDGE - edges[i]!) * 100).toFixed(4)}cqw`);
        expect(style(copy).top).toBe(2 - (s.top as number));
      });
      expect(bottom).toBeGreaterThanOrEqual(2 + 3 * 19);
    }
    for (const z of sizes) expect(z.size).toBe(1); // per band one size and one mask on every frame (agent-svc: one mask)
  });

  it('3. a drawn bar is never narrower than it is tall: under 8 px it is an 8 px dot fading in', () => {
    const fills = (t: StyledEl) => walk(t).filter((n) => style(n).backgroundColor === 'rgba(255,255,255,0.6)');
    let dots = 0;
    for (const fps of FPS) for (const d of [150, 180, 300, 5 * fps, 10 * fps]) for (const maxWidth of [260, 200, 100]) {
      Object.assign(clock, { durationInFrames: d, fps });
      const slots = [160, 110].map((w) => Math.max(0, Math.min(w, maxWidth - 32)));
      const [, h] = aiResultWindow(d, fps);
      for (let f = 0; f < h; f++) { // the live frames (from the Hold on it is the R8 pills)
        clock.frame = f;
        const drawn = streamBars(slots, chatReplyAt(f, d, fps).stream);
        fills(liveTree({ maxWidth })).forEach((n, i) => {
          const m = `${maxWidth} ${d}@${fps} f${f} bar ${i}: drawn ${drawn[i]}`;
          const w = style(n).width as number;
          const op = (style(n).opacity as number | undefined) ?? 1;
          // the head's length, but never a pill narrower than its height; that dot fades in over the head's first 8 px
          expect(w, m).toBe(drawn[i]! > 0 ? Math.min(slots[i]!, Math.max(8, drawn[i]!)) : 0);
          expect(op, m).toBeCloseTo(Math.min(1, drawn[i]! / 8), 6);
          if (drawn[i]! > 0 && drawn[i]! < 8) dots++;
        });
      }
    }
    expect(dots).toBeGreaterThan(0); // the case occurs
    // the first frame of bar 2 in a 5 s clip (the head 2 px into it): a faint 8 px dot, not a 2 px stroke
    Object.assign(clock, { durationInFrames: 150, fps: 30, frame: 84 });
    const [, second] = fills(liveTree({}));
    expect(style(second!).width).toBe(8);
    expect(style(second!).opacity).toBeCloseTo(2 / 8, 5);
  });

  it('4. no empty frame between the dots and the reply: until the reply shows, the dots do', () => {
    for (const fps of FPS) for (const d of DURATIONS.filter((x) => x >= 5 * fps).concat([5 * fps, 8 * fps])) {
      for (const start of STARTS) {
        const [, b] = aiThinkingWindow(d, fps, start);
        const [, h] = aiResultWindow(d, fps);
        for (let f = b; f < h; f++) {
          const s = chatReplyAt(f, d, fps, start);
          // the dots read at ≥ 0.1 (row × their resting 0.5) on every frame the reply has not begun
          expect(s.stream > 0 || 0.5 * s.dots >= 0.1, `${d}@${fps} from ${start} f${f}: dots ${s.dots} stream ${s.stream}`).toBe(true);
          // and they are gone soon after it has
          if (s.stream >= 0.25) expect(s.dots, `${d}@${fps} f${f}`).toBe(0);
        }
      }
    }
  });
});

// Task 9i R9 (prod replay e29aa418 / a36e3855: head row + a 2-line person's bubble + the AI reply in the 300 × 150 card, the
// reply cut at the card's edge 2/2, and the generator shortened the copy's quoted request to make it fit): `lines` clamps a
// bubble to that many lines with an ellipsis, so the person's bubble carries the request verbatim and the clamp is the
// only cut. Absent, every bubble is today's markup, byte for byte (`fixtures/chatBubble-pre-9i.json`: rendered at the
// 9h head 1d4ab14, before `lines`, at 12 frames of the 5 s clock and 4 frozen shimmers): IONOS small and every other user
// are unchanged.
describe('lines: the bubble clamps to `lines` with an ellipsis (Task 9i R9)', () => {
  const PRE9I = JSON.parse(readFileSync(join(__dirname, 'fixtures', 'chatBubble-pre-9i.json'), 'utf8')) as Record<string, string>;
  const PRE_CASES: Record<string, Record<string, unknown>> = {
    aiShort: CASES.aiShort!, aiLong: CASES.aiLong!, aiLong200: CASES.aiLong200!, aiEn: CASES.aiEn!, aiSkeleton: CASES.aiSkeleton!,
    aiNarrowText: CASES.aiNarrowText!, selfShort: CASES.selfShort!, selfLong: CASES.selfLong!, selfSkeleton: CASES.selfSkeleton!,
  };
  const REQUEST = 'Welche .de-Domains mit dem Wort Bäckerei sind noch frei?';
  const clampOf = (t: StyledEl) => walk(t).filter((n) => n.props.lang !== undefined).map((n) => style(n).WebkitLineClamp);

  it('absent (and lines={3}) is the pre-9i markup at every frame and frozen shimmer, byte for byte', () => {
    let n = 0;
    for (const [key, markup] of Object.entries(PRE9I)) {
      const [, k, sep, v] = /^(\w+)([@~])([\d.]+)$/.exec(key)!;
      const props = sep === '~' ? { ...PRE_CASES[k!], shimmer: Number(v) } : PRE_CASES[k!]!;
      if (sep === '@') clock.frame = Number(v);
      expect(html(props), key).toBe(markup);
      expect(html({ ...props, lines: undefined }), `${key} lines undefined`).toBe(markup);
      expect(html({ ...props, lines: 3 }), `${key} lines 3`).toBe(markup);
      n++;
    }
    expect(n).toBe(9 * 16);
  });

  it('lines 1 and 2: every text box (the rest, the live copies) clamps to that many lines', () => {
    for (const lines of [1, 2]) {
      expect(clampOf(ChatBubble({ from: 'self', text: REQUEST, maxWidth: 260, lines }) as StyledEl)).toEqual([lines]);
      expect(clampOf(ChatBubble({ from: 'ai', text: LONG, maxWidth: 260, lines, shimmer: 0 }) as StyledEl)).toEqual([lines]);
      clock.frame = 80;
      const live = liveTree({ text: LONG, maxWidth: 260, lines });
      const c = clampOf(live);
      expect(c.length).toBeGreaterThan(1);
      for (const v of c) expect(v).toBe(lines);
      expect(html({ from: 'self', text: REQUEST, lines })).toContain(`-webkit-line-clamp:${lines}`);
    }
  });

  it('the copy is never shortened: the text node is the whole request; the clamp\'s ellipsis is the only cut', () => {
    for (const lines of [1, 2]) {
      const t = ChatBubble({ from: 'self', text: REQUEST, lines }) as StyledEl;
      expect(visible(textBox(t).props.children)).toBe(REQUEST);
      expect(style(textBox(t)).textOverflow).toBe('ellipsis');
    }
  });

  it('a clamped AI reply streams over its own lines: one band per line, swept across the whole beat', () => {
    const bandsOf = (t: StyledEl) => kids(walk(t).find((n) => style(n).containerType !== undefined)!);
    for (const lines of [1, 2]) {
      clock.frame = 80;
      expect(bandsOf(liveTree({ text: LONG, maxWidth: 260, lines })), `lines ${lines}`).toHaveLength(lines);
      expect(streamLines(1, lines)).toEqual(Array.from({ length: lines }, () => 1 + STREAM_EDGE));
      expect(streamLines(0, lines)).toEqual(Array.from({ length: lines }, () => 0));
      // half the beat: a one-line reply is half streamed (its one line takes the whole beat), not done at a third
      if (lines === 1) expect(streamLines(0.5, 1)[0]).toBeCloseTo(0.5 * (1 + STREAM_EDGE), 9);
    }
    expect(streamLines(0.5)).toEqual(streamLines(0.5, 3));
  });

  it('a value outside 1..3 is held to it (a number of lines, never 0 or more than the clamp)', () => {
    expect(clampOf(ChatBubble({ from: 'self', text: LONG, lines: 0 }) as StyledEl)).toEqual([1]);
    expect(clampOf(ChatBubble({ from: 'self', text: LONG, lines: 7 }) as StyledEl)).toEqual([3]);
  });
});
