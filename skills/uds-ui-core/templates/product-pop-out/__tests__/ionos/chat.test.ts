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
  streamOpacity, streamUnits, STREAM_EDGE, useChatReply,
} from '../../ionos/ChatBubble';
import { hyphenate, SHY } from '../../ionos/hyphenate';
import { AI_THINKING_FROM, aiResultWindow, aiThinkingWindow } from '../../ionos/parts';
import { AI_END, AI_START, TEXT_INVERT } from '../../ionos/tokens';
import { walk, type StyledEl } from './helpers';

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

  it('the dots fade out as it grows (opacity only), and are gone once it has grown', () => {
    for (const frame of [68, 70, 72, 74, 80]) {
      clock.frame = frame;
      const row = walk(liveTree(CASES.aiShort!)).find((n) => style(n).gap === 5)!;
      expect(style(row).opacity).toBe(chatReplyAt(frame, 150, 30).dots);
    }
    for (let f = 68; f < 90; f++) {
      const s = chatReplyAt(f, 150, 30);
      if (s.grow >= 1) expect(s.dots).toBe(0);
    }
  });
});

describe('the stream: the reply reveals left → right with a soft trailing edge; the text never moves', () => {
  it('units are graphemes; whitespace, soft hyphens and marks ride on the grapheme before them', () => {
    expect(streamUnits('Ja, ok')).toEqual(['J', 'a', ', ', 'o', 'k']);
    expect(streamUnits(`Rech${SHY}nung`)).toEqual(['R', 'e', 'c', `h${SHY}`, 'n', 'u', 'n', 'g']);
    expect(streamUnits('éx')).toEqual(['é', 'x']);
    expect(streamUnits(' Hallo')).toEqual([' ', 'H', 'a', 'l', 'l', 'o']);
    for (const s of [LONG, SHORT, hyphenate(LONG, 'de'), ' a  b ', '']) expect(streamUnits(s).join('')).toBe(s);
    for (const u of streamUnits(hyphenate(LONG, 'de'))) expect(u.startsWith(SHY)).toBe(false);
  });

  it('a soft edge: the head\'s newest units ramp 0 → 1 over STREAM_EDGE units; earlier ones are full, later ones none', () => {
    expect(STREAM_EDGE).toBeGreaterThanOrEqual(4);
    expect(STREAM_EDGE).toBeLessThanOrEqual(12);
    const n = 40;
    for (const s of [0, 0.1, 0.33, 0.5, 0.9, 1]) {
      const ops = Array.from({ length: n }, (_, i) => streamOpacity(i, n, s));
      for (let i = 1; i < n; i++) expect(ops[i]!).toBeLessThanOrEqual(ops[i - 1]!); // left → right
      const ramp = ops.filter((o) => o > 0 && o < 1).length;
      expect(ramp).toBeLessThanOrEqual(STREAM_EDGE);
    }
    expect(Array.from({ length: n }, (_, i) => streamOpacity(i, n, 0))).toEqual(new Array(n).fill(0));
    expect(Array.from({ length: n }, (_, i) => streamOpacity(i, n, 1))).toEqual(new Array(n).fill(1));
    // mid-stream there IS a soft edge (several partial units), not a hard cut
    expect(Array.from({ length: n }, (_, i) => streamOpacity(i, n, 0.5)).filter((o) => o > 0 && o < 1).length)
      .toBeGreaterThanOrEqual(STREAM_EDGE - 1);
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
      const clip = walk(t).find((n) => n.props.children === box)!;
      // the outer box, the clip and the text keep every layout property of the rest tree
      const { background: _bg, ...restOuter } = style(rest);
      expect(style(t)).toEqual({ ...restOuter, position: 'relative' });
      expect(style(clip)).toEqual({ ...style(restClip), position: 'relative' });
      // the text box: every property of the rest's, its own colour aside (only a clamp's ellipsis paints in it)
      const { color: boxInk, ...boxRest } = style(box);
      const { color: restInk, ...restTextRest } = style(restText);
      expect(boxRest).toEqual(restTextRest);
      expect(restInk).toBe(TEXT_INVERT);
      expect(box.props.lang).toBe(restText.props.lang);
      // every unit is a span styled only with paint (the white and its opacity); together they are the rest text, soft
      // hyphens and all
      const s = spans(t);
      expect(s.map((n) => n.props.children).join('')).toBe(restText.props.children);
      for (const n of s) {
        expect(Object.keys(style(n))).toEqual(['color', 'opacity']);
        expect(style(n).color).toBe(TEXT_INVERT);
      }
      // the clamp's ellipsis arrives with the stream's tail: the box's white at the last unit's opacity
      expect(boxInk).toBe(`rgba(255,255,255,${+(style(s.at(-1)!).opacity as number).toFixed(3)})`);
      seen.add(s.map((n) => style(n).opacity).join(','));
    }
    expect(seen.size).toBeGreaterThan(10);
  });

  it('streams in reading order inside the reply beat: nothing before it, all of it by its end', () => {
    for (let frame = 0; frame < 90; frame++) {
      clock.frame = frame;
      const ops = spans(liveTree(CASES.aiLong!)).map((n) => style(n).opacity as number);
      const s = chatReplyAt(frame, 150, 30);
      ops.forEach((o, i) => expect(o).toBe(streamOpacity(i, ops.length, s.stream)));
      if (frame <= 68) expect(ops.every((o) => o === 0)).toBe(true);
    }
    clock.frame = 89;
    expect(spans(liveTree(CASES.aiLong!)).filter((n) => style(n).opacity === 1).length).toBeGreaterThan(50);
  });

  it('soft hyphens are kept: the streamed text hyphenates exactly like the rest text', () => {
    clock.frame = 80;
    const t = liveTree(CASES.aiLong!);
    const joined = spans(t).map((n) => n.props.children).join('');
    expect(joined).toBe(hyphenate(LONG, 'de'));
    expect(joined).toContain(SHY);
    // an English reply is not hyphenated, streamed or not
    const en = liveTree(CASES.aiEn!);
    expect(spans(en).map((n) => n.props.children).join('')).toBe(CASES.aiEn!.text);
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
      expect(spans(t).every((n) => style(n).opacity === 0)).toBe(true);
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
