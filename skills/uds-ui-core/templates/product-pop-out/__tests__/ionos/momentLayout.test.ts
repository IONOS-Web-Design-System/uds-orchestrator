import { describe, it, expect, test, vi, beforeEach } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

// Spec 2026-12-07 §5.3/5.4: the large-format layout owns the canvas, the arrangement, the z-order and the entrances;
// codegen only fills the slots. The remotion hooks are stubbed (as in thinking.test.ts) so the layout runs outside a
// composition; `clock` is the frame and video config it sees.
const clock = vi.hoisted(() => ({ frame: 0, durationInFrames: 150, fps: 30, width: 1280, height: 960 }));
vi.mock('remotion', async (importOriginal) => ({
  ...(await importOriginal<typeof import('remotion')>()),
  useCurrentFrame: () => clock.frame,
  useVideoConfig: () => ({
    width: clock.width, height: clock.height, fps: clock.fps, durationInFrames: clock.durationInFrames, id: 'test',
    defaultProps: {}, props: {}, defaultCodec: null, defaultOutName: null, defaultVideoImageFormat: null,
    defaultPixelFormat: null, defaultProResProfile: null,
  }),
}));

import { Img } from 'remotion';
import {
  MOMENT_CANVAS, MOMENT_LOOP_EXIT_FROM, MOMENT_REST_FROM, MomentLayout, momentEntrance, type MomentBox,
} from '../../ionos/MomentLayout';
import { MOMENT_ARRANGEMENTS, PHONE_ASPECT, momentPlacement, type MomentKind, type Rect } from '../../ionos/momentGeometry';
import { AI_THINKING_FROM, aiResultWindow } from '../../ionos/parts';
import { PromptWindow } from '../../PromptWindow';
import { WindowInset } from '../../ionos/windowInset';
import { FOCUS_PADDING, FocusCard } from '../../ionos/FocusCard';
import { MomentCursor } from '../../ionos/MomentCursor';
import { kids, walk, type StyledEl } from './helpers';

type Props = Parameters<typeof MomentLayout>[0];
const KINDS: MomentKind[] = ['floating', 'frame', 'phone', 'prompt'];
const TEXT = 'Erstelle eine Website für mein Café';
const style = (el: StyledEl) => (el.props.style ?? {}) as Record<string, unknown>;
const tag = (id: string) => () => createElement('i', { id });
const full = (layout: MomentKind, extra: Partial<Props> = {}): Props => ({
  layout, context: tag('context'), focus: tag('focus'), result: tag('result'), prompt: { text: TEXT },
  marker: 'badge', badgeSrc: 'badge.png', ...extra,
});
const tree = (p: Props) => MomentLayout(p) as StyledEl;
/** Markup of a badge-less tree: remotion's `<Img>` wraps itself in a `<Sequence>`, which needs a composition (the badge
 *  is covered on the element tree). */
const html = (p: Props) => renderToStaticMarkup(createElement(MomentLayout, { ...p, badgeSrc: undefined }));
/** The board div: the root's only child. */
const board = (root: StyledEl) => kids(root)[0]!;
/** The slot wrapper holding the element `<i id>` (the context slot's content sits inside the window-inset provider). */
const holds = (n: StyledEl, id: string): boolean =>
  kids(n).some((k) => (k.type === 'i' && k.props.id === id) || (k.type === WindowInset.Provider && holds(k, id)));
const wrapperOf = (root: StyledEl, id: string) =>
  walk(root).find((n) => n.type !== WindowInset.Provider && holds(n, id));
const at = (r: Rect) => ({ position: 'absolute', left: r.x, top: r.y, width: r.w, height: r.h });
/** Task 9h H1: the focus slot (the board's second child) and the one box inside it that hugs the card. */
const slotOf = (root: StyledEl) => kids(board(root))[1]!;
const hugOf = (root: StyledEl) => { const k = kids(slotOf(root)); expect(k).toHaveLength(1); return k[0]!; };
/** Where a piece attached to the card sits in the hugging box (card px): the arrangement's offset from the card. */
const fromCard = (f: Rect, r: Rect) => ({ left: r.x - f.x, top: r.y - f.y });
/** Task 9h fix (controller ruling on concern 1): the result card's CSS `bottom` in the hugging box. Its top sits the
 *  table's distance from the card's bottom, but never higher than the card's bottom minus FOCUS_PADDING (20): it may
 *  overlap the card's padding, never its content. */
const resultBottom = (f: Rect, r: Rect) => -(r.h + Math.max(r.y - (f.y + f.h), -FOCUS_PADDING));

beforeEach(() => Object.assign(clock, { frame: 0, durationInFrames: 150, fps: 30, width: 1280, height: 960 }));

describe('MomentLayout: the canvas and the board', () => {
  test('paints the board navy, or nothing when transparent', () => {
    expect(MOMENT_CANVAS).toBe('#0B2A63');
    expect(style(tree(full('floating')))).toMatchObject({
      position: 'absolute', left: 0, top: 0, width: 1280, height: 960, background: '#0B2A63',
    });
    expect(style(tree(full('floating', { transparent: true }))).background).toBe('transparent');
  });

  test('the board sits at the placement, scaled from its top-left corner', () => {
    for (const [w, h] of [[1280, 960], [650, 632], [1600, 600], [720, 1080]] as const) {
      Object.assign(clock, { width: w, height: h });
      for (const k of KINDS) {
        const p = momentPlacement(k, w, h);
        expect(style(board(tree(full(k))))).toMatchObject({
          position: 'absolute', left: p.offsetX, top: p.offsetY, width: p.arrangement.board.w,
          height: p.arrangement.board.h, transform: `scale(${p.scale})`, transformOrigin: '0 0',
        });
      }
    }
  });

  test('geometry is closed: a style or className passed anyway never reaches the canvas', () => {
    const root = tree({ ...full('floating'), style: { background: 'red' }, className: 'x' } as never);
    expect(style(root).background).toBe(MOMENT_CANVAS);
    expect(root.props.className).toBeUndefined();
  });
});

describe('MomentLayout: slots', () => {
  test('slot callbacks receive the arrangement boxes', () => {
    const seen: Record<string, MomentBox> = {};
    const spy = (k: string) => (b: MomentBox) => { seen[k] = b; return null; };
    tree({ layout: 'floating', context: spy('context'), focus: spy('focus'), result: spy('result'), marker: 'none' });
    expect(seen).toEqual({ context: { w: 220, h: 92 }, focus: { w: 300, h: 150 }, result: { w: 272, h: 54 } });
  });

  test('each slot wrapper is absolutely placed at its arrangement rect, at the box size', () => {
    for (const k of ['floating', 'frame', 'phone'] as const) {
      const a = MOMENT_ARRANGEMENTS[k].fourThree;
      const root = tree(full(k, { still: true }));
      expect(style(wrapperOf(root, 'context')!)).toMatchObject(at(a.context));
      // Task 9h H1: the focus slot is the slot box; the result card hangs off the card's real lower-left edge
      expect(style(slotOf(root))).toMatchObject(at(a.focus!));
      if (a.result) {
        expect(style(wrapperOf(root, 'result')!)).toMatchObject({
          position: 'absolute', left: a.result.x - a.focus!.x, bottom: resultBottom(a.focus!, a.result),
          width: a.result.w, height: a.result.h,
        });
      } else expect(wrapperOf(root, 'result')).toBeUndefined(); // no result box on this layout
    }
  });

  test('phone slot box is portrait at PHONE_ASPECT', () => {
    const seen: Record<string, MomentBox> = {};
    tree({ layout: 'phone', context: (b) => { seen.context = b; return null; }, focus: (b) => { seen.focus = b; return null; }, marker: 'none' });
    expect(seen.context).toEqual({ w: 154, h: 315 });
    expect(seen.context!.w).toBe(Math.round(315 * PHONE_ASPECT));
    expect(seen.focus).toEqual({ w: 300, h: 150 });
  });

  test('the frame layout: frame 240×174 behind, focus 335×206', () => {
    const seen: Record<string, MomentBox> = {};
    tree({ layout: 'frame', context: (b) => { seen.context = b; return null; }, focus: (b) => { seen.focus = b; return null; }, marker: 'none' });
    expect(seen).toEqual({ context: { w: 240, h: 174 }, focus: { w: 335, h: 206 } });
  });

  test('z-order: context, focus, result, badge, in that order, each above the last', () => {
    const root = tree(full('floating', { still: true }));
    // Task 9h H1: the board holds the context and the focus slot; the card, the result and the badge live in the box
    // that hugs the card, in that order, each above the last
    const onBoard = kids(board(root));
    expect(onBoard).toHaveLength(2);
    expect(onBoard[0]).toBe(wrapperOf(root, 'context'));
    expect(onBoard[1]).toBe(slotOf(root));
    expect(style(onBoard[0]!).zIndex as number).toBeLessThan(style(onBoard[1]!).zIndex as number);
    const order = kids(hugOf(root));
    expect(order).toHaveLength(3);
    expect(order[0]).toBe(wrapperOf(root, 'focus'));
    expect(order[1]).toBe(wrapperOf(root, 'result'));
    expect(kids(order[2]!)[0]!.type).toBe(Img);
    const z = order.map((n) => style(n).zIndex as number);
    expect(z).toEqual([...z].sort((a, b) => a - b));
    expect(new Set(z).size).toBe(3);
  });
});

describe('MomentLayout: the marker', () => {
  const imgs = (root: StyledEl) => walk(root).filter((n) => n.type === Img);

  test('badge only with marker="badge" and a src, at the focus corner', () => {
    for (const k of ['floating', 'frame', 'phone'] as const) {
      const a = MOMENT_ARRANGEMENTS[k].fourThree;
      const root = tree(full(k, { still: true }));
      const [img, ...more] = imgs(root);
      expect(more).toHaveLength(0);
      expect(img!.props.src).toBe('badge.png');
      expect(style(img!)).toMatchObject({ width: 40, height: 40, maxWidth: 'none', maxHeight: 'none' });
      const wrap = walk(root).find((n) => kids(n).includes(img!))!;
      // Task 9h H1: in the box that hugs the card, on its real top-right corner (the same −20/−20 overhang)
      expect(kids(hugOf(root))).toContain(wrap);
      expect(style(wrap)).toMatchObject({ position: 'absolute', ...fromCard(a.focus!, a.badge!), width: 40, height: 40 });
      expect(fromCard(a.focus!, a.badge!)).toEqual({ left: a.focus!.w - 20, top: -20 });
      // centred on the focus card's top-right corner
      expect(a.badge!.x + 20).toBe(a.focus!.x + a.focus!.w);
      expect(a.badge!.y + 20).toBe(a.focus!.y);
      expect(imgs(tree(full(k, { badgeSrc: undefined })))).toHaveLength(0);
      expect(imgs(tree(full(k, { marker: 'none' })))).toHaveLength(0);
    }
  });

  test('the prompt layout never draws the badge: the send button is its marker', () => {
    expect(imgs(tree(full('prompt')))).toHaveLength(0);
  });
});

describe('MomentLayout: the prompt layout', () => {
  const pw = (root: StyledEl) => walk(root).filter((n) => n.type === PromptWindow);

  test('prompt layout renders the IONOS prompt-simple at the arrangement', () => { // bottom 81: centred on the mockup pill
    clock.frame = 149;
    const root = tree(full('prompt'));
    const [win, ...more] = pw(root);
    expect(more).toHaveLength(0);
    expect(win!.props).toMatchObject({ variant: 'prompt-simple', brand: 'ionos', left: 40, bottom: 81, width: 330, promptText: TEXT });
    // inside the scaled board, so its board-px geometry scales with the pieces
    expect(walk(board(root))).toContain(win);
    const markup = html(full('prompt'));
    expect(markup).toContain('left:40px;bottom:81px');
    expect(markup).toContain('max-width:330px');
  });

  test('the pill wrapper covers the board, so left/bottom resolve against the board', () => {
    const root = tree(full('prompt', { still: true }));
    const wrap = walk(root).find((n) => kids(n).some((k) => k.type === PromptWindow))!;
    const a = MOMENT_ARRANGEMENTS.prompt.fourThree;
    expect(style(wrap)).toMatchObject({ position: 'absolute', left: 0, top: 0, width: a.board.w, height: a.board.h });
  });

  test('the site takes the context box (335×230); focus and result are ignored', () => {
    const calls: string[] = [];
    const seen: Record<string, MomentBox> = {};
    tree({
      layout: 'prompt', context: (b) => { seen.context = b; return null; },
      focus: () => { calls.push('focus'); return null; }, result: () => { calls.push('result'); return null; },
      prompt: { text: TEXT }, marker: 'badge', badgeSrc: 'badge.png',
    });
    expect(seen.context).toEqual({ w: 335, h: 230 });
    expect(calls).toEqual([]);
  });

  test('the pill types the request: none at frame 0, part while typing, all of it at rest', () => {
    const text = (f: number) => { clock.frame = f; return pw(tree(full('prompt')))[0]!.props.promptText as string; };
    expect(text(0)).toBe('');
    const mid = text(30);
    expect(mid.length).toBeGreaterThan(0);
    expect(mid.length).toBeLessThan(TEXT.length);
    expect(TEXT.startsWith(mid)).toBe(true);
    expect(text(149)).toBe(TEXT);
    clock.frame = 0;
    expect(pw(tree(full('prompt', { still: true })))[0]!.props.promptText).toBe(TEXT);
  });

  test('typing never splits a character outside the BMP', () => {
    const emoji = 'Café ☕️ 🍰 und Kuchen';
    for (let f = 0; f <= 150; f++) {
      clock.frame = f;
      const t = pw(tree(full('prompt', { prompt: { text: emoji } })))[0]!.props.promptText as string;
      expect(t, `frame ${f}`).not.toMatch(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/);
    }
  });

  test('no prompt prop, no pill; the other layouts never draw one', () => {
    expect(pw(tree(full('prompt', { prompt: undefined })))).toHaveLength(0);
    for (const k of ['floating', 'frame', 'phone'] as const) expect(pw(tree(full(k)))).toHaveLength(0);
  });
});

describe('momentEntrance', () => {
  test('entrances: context before focus before result; prompt pill before the site', () => {
    const e = (f: number) => momentEntrance('floating', f, 150);
    expect(e(10).context.opacity).toBeGreaterThan(e(10).focus.opacity);
    expect(e(60).result.opacity).toBe(0); expect(e(110).result.opacity).toBe(1);
    const p = (f: number) => momentEntrance('prompt', f, 150);
    expect(p(30).typed).toBeGreaterThan(0); expect(p(30).context.opacity).toBe(0);
  });

  test('still is the end frame', () => expect(momentEntrance('prompt', 0, 150, true)).toEqual(momentEntrance('prompt', 149, 150)));

  test('still, or any frame from 70 % of the clip, is every piece at rest and the whole prompt typed', () => {
    const REST = { opacity: 1, translateY: 0, scale: 1 };
    const rest = { context: REST, focus: REST, result: REST, badge: REST, prompt: REST, typed: 1 };
    for (const k of KINDS) {
      for (const D of [30, 90, 150, 300]) {
        expect(momentEntrance(k, 0, D, true)).toEqual(rest);
        for (let f = Math.ceil(0.7 * D); f < D; f++) expect(momentEntrance(k, f, D)).toEqual(rest);
      }
    }
  });

  test('floating/frame/phone windows: context 0–15 %, focus 10–25 %, badge 18–28 %, result 60–70 %', () => {
    for (const k of ['floating', 'frame', 'phone'] as const) {
      const e = (share: number) => momentEntrance(k, share * 300, 300);
      expect(e(0).context.opacity).toBe(0);
      expect(e(0.15).context.opacity).toBe(1);
      expect(e(0.1).focus).toEqual({ opacity: 0, translateY: 24, scale: 1 });
      expect(e(0.25).focus).toEqual({ opacity: 1, translateY: 0, scale: 1 });
      expect(e(0.18).badge).toEqual({ opacity: 0, translateY: 0, scale: 0.6 });
      expect(e(0.28).badge).toEqual({ opacity: 1, translateY: 0, scale: 1 });
      expect(e(0.6).result).toEqual({ opacity: 0, translateY: 12, scale: 1 });
      expect(e(0.69).result.opacity).toBeGreaterThan(0.9);
      expect(e(0.5).typed).toBe(1);
    }
  });

  test('prompt windows: pill rises 60 → 0 over 0–11 %, typing 10–34 %, the site fades and rises 14 → 0 over 40–52 %', () => {
    const p = (share: number) => momentEntrance('prompt', share * 300, 300);
    expect(p(0).prompt).toEqual({ opacity: 0, translateY: 60, scale: 1 });
    expect(p(0.11).prompt).toEqual({ opacity: 1, translateY: 0, scale: 1 });
    expect(p(0.1).typed).toBe(0);
    expect(p(0.22).typed).toBeCloseTo(0.5, 5);
    expect(p(0.34).typed).toBe(1);
    expect(p(0.4).context).toEqual({ opacity: 0, translateY: 14, scale: 1 });
    expect(p(0.52).context).toEqual({ opacity: 1, translateY: 0, scale: 1 });
  });

  test('the focus card is the only overshoot: it passes its rest once, by more than 0 and at most 4 px', () => {
    for (const D of [30, 90, 150, 300]) {
      for (const k of KINDS) {
        let focusPeak = 0;
        let crossings = 0;
        let prev = momentEntrance(k, 0, D).focus.translateY;
        const bad: string[] = [];
        for (let i = 0; i <= D * 20; i++) {
          const f = i / 20;
          const e = momentEntrance(k, f, D);
          focusPeak = Math.max(focusPeak, -e.focus.translateY);
          if (prev > 0 && e.focus.translateY < 0) crossings++;
          prev = e.focus.translateY;
          for (const piece of ['context', 'result', 'badge', 'prompt'] as const) {
            const x = e[piece];
            if (x.translateY < 0 || x.opacity < 0 || x.opacity > 1 || x.scale < 0.6 || x.scale > 1) bad.push(`${piece}@${f}`);
          }
          if (e.focus.opacity < 0 || e.focus.opacity > 1 || e.focus.scale !== 1) bad.push(`focus@${f}`);
          if (e.typed < 0 || e.typed > 1) bad.push(`typed@${f}`);
        }
        expect(bad, `${k} D=${D}`).toEqual([]);
        if (k === 'prompt') { expect(focusPeak).toBe(0); continue; }
        expect(focusPeak, `${k} D=${D}`).toBeGreaterThan(0);
        expect(focusPeak, `${k} D=${D}`).toBeLessThanOrEqual(4);
        expect(crossings, `${k} D=${D}`).toBe(1);
      }
    }
  });

  test('typing never goes back', () => {
    let last = 0;
    for (let f = 0; f <= 150; f += 0.5) {
      const t = momentEntrance('prompt', f, 150).typed;
      expect(t).toBeGreaterThanOrEqual(last);
      last = t;
    }
  });

  test('aligned with the template clocks: the card is in when its moment starts, the result card lands after the result beat', () => {
    for (const k of ['floating', 'frame', 'phone'] as const) {
      const D = 150;
      // the focused card's own moment (AiThinkingCard, ChatBubble) starts at 15 %: the card is already landing
      expect(momentEntrance(k, Math.round(D * AI_THINKING_FROM.card), D).focus.opacity).toBeGreaterThan(0.5);
      // the badge lands with the focus card: it starts while the card is still landing, ends after
      expect(momentEntrance(k, 0.18 * D, D).focus.opacity).toBeLessThan(1);
      // the moment's result beat (45–60 %) ends before the result card starts
      const [, resultEnd] = aiResultWindow(D, clock.fps);
      expect(momentEntrance(k, resultEnd, D).result.opacity).toBe(0);
      expect(momentEntrance(k, resultEnd + 3, D).result.opacity).toBeGreaterThan(0);
    }
  });
});

describe('MomentLayout: entrances reach the slot wrappers', () => {
  test('at frame 0 every piece is hidden; at the end frame every piece is at rest', () => {
    clock.frame = 0;
    let root = tree(full('floating'));
    for (const id of ['context', 'focus', 'result']) expect(style(wrapperOf(root, id)!).opacity).toBe(0);
    expect(style(wrapperOf(root, 'focus')!).transform).toBe('translateY(24px) scale(1)');
    clock.frame = 149;
    root = tree(full('floating'));
    for (const id of ['context', 'focus', 'result']) {
      expect(style(wrapperOf(root, id)!)).toMatchObject({ opacity: 1, transform: 'translateY(0px) scale(1)' });
    }
  });

  test('still renders the end frame at any frame', () => {
    for (const k of KINDS) {
      clock.frame = 149;
      const end = html(full(k));
      clock.frame = 7;
      expect(html(full(k, { still: true }))).toBe(end);
    }
  });

  test('the prompt layout: the pill is in and the site hidden at 20 %', () => {
    clock.frame = 30;
    const root = tree(full('prompt'));
    expect(style(wrapperOf(root, 'context')!).opacity).toBe(0);
    const pill = walk(root).find((n) => kids(n).some((k) => k.type === PromptWindow))!;
    expect(style(pill)).toMatchObject({ opacity: 1, transform: 'translateY(0px) scale(1)' });
  });
});

// Final review fix wave R-FW6: a looping render's last frame is frame 0's empty canvas. The whole board fades out over the
// clip's last ~12 % (the shared motion rule's exit curve, ease-in cubic); `still` ignores `loop`; without `loop` the
// board is exactly as before (no opacity key at all).
describe('MomentLayout: loop', () => {
  /** Each piece's effective opacity: the product of the opacities from the board (1 where none is set) down to the
   *  wrapper that holds it (Task 9h H1: the card, the result and the badge sit inside the focus slot's hugging box). */
  const visible = (root: StyledEl) => {
    const out: number[] = [];
    const down = (n: StyledEl, acc: number) => {
      const o = acc * ((style(n).opacity as number | undefined) ?? 1);
      if (kids(n).some((k) => k.type === 'i' || k.type === Img || k.type === WindowInset.Provider || k.type === PromptWindow)) out.push(o);
      else kids(n).forEach((k) => down(k, o));
    };
    down(board(root), 1);
    expect(out.length).toBeGreaterThan(0);
    return out;
  };

  test('without loop the board sets no opacity at any frame (the markup is unchanged)', () => {
    for (const k of KINDS) {
      for (const f of [0, 75, 140, 149]) {
        clock.frame = f;
        expect(style(board(tree(full(k)))), `${k}@${f}`).not.toHaveProperty('opacity');
      }
    }
  });

  test('the last frame is frame 0\'s empty canvas: every piece invisible, the canvas still painted', () => {
    for (const k of KINDS) {
      for (const D of [90, 150, 300]) {
        Object.assign(clock, { durationInFrames: D, frame: 0 });
        expect(visible(tree(full(k, { loop: true }))).every((o) => o === 0), `${k} D=${D} @0`).toBe(true);
        clock.frame = D - 1;
        const last = tree(full(k, { loop: true }));
        expect(visible(last).every((o) => o === 0), `${k} D=${D} @last`).toBe(true);
        expect(style(last).background).toBe(MOMENT_CANVAS);
        expect(style(tree(full(k, { loop: true, transparent: true }))).background).toBe('transparent');
      }
    }
  });

  test('the exit fade: the whole board at rest until ~88 %, then falling monotonically to 0 at the last frame', () => {
    const D = 150;
    clock.durationInFrames = D;
    const boardOpacity = (f: number) => { clock.frame = f; return style(board(tree(full('floating', { loop: true })))).opacity as number; };
    for (let f = Math.ceil(MOMENT_REST_FROM * D); f <= Math.floor(MOMENT_LOOP_EXIT_FROM * D); f++) expect(boardOpacity(f), `@${f}`).toBe(1);
    let last = 1;
    for (let f = Math.floor(MOMENT_LOOP_EXIT_FROM * D); f < D; f++) {
      const o = boardOpacity(f);
      expect(o, `@${f}`).toBeLessThanOrEqual(last);
      expect(o).toBeGreaterThanOrEqual(0);
      last = o;
    }
    expect(boardOpacity(D - 1)).toBe(0);
    expect(MOMENT_LOOP_EXIT_FROM).toBeCloseTo(0.88, 5);
    // the exit is the shared motion rule's ease-in: slow out of the Hold, quickest at the end
    const mid = boardOpacity(Math.round((MOMENT_LOOP_EXIT_FROM * D + D - 1) / 2));
    expect(mid).toBeGreaterThan(0.5);
  });

  test('the Hold before the exit equals the plain render; entrances are unchanged', () => {
    for (const k of KINDS) {
      for (const f of [0, 20, 60, 110]) {
        clock.frame = f;
        const plain = tree(full(k));
        const looped = tree(full(k, { loop: true }));
        expect(kids(board(looped)).map(style), `${k}@${f}`).toEqual(kids(board(plain)).map(style));
        expect(style(board(looped)).opacity).toBe(1);
      }
    }
  });

  test('still ignores loop: the end frame, byte for byte the still without loop', () => {
    for (const k of KINDS) {
      clock.frame = 149;
      const still = html(full(k, { still: true }));
      for (const f of [0, 80, 149]) {
        clock.frame = f;
        expect(html(full(k, { still: true, loop: true })), `${k}@${f}`).toBe(still);
      }
    }
  });

  test('frame-driven only: no CSS animation or transition while looping', () => {
    for (const k of KINDS) {
      for (const f of [135, 140, 149]) {
        clock.frame = f;
        expect(html(full(k, { loop: true }))).not.toMatch(/animation|transition|@keyframes/);
      }
    }
  });
});

// Final review fix wave R-FW7 (Task 3 (1)): the badge sits on the focused card's corner and the result card on its lower
// edge, so neither renders without the card.
describe('MomentLayout: no focus, no badge or result', () => {
  test('floating, frame, phone without focus: no badge and no result card', () => {
    for (const k of ['floating', 'frame', 'phone'] as const) {
      const root = tree(full(k, { focus: undefined, still: true }));
      expect(walk(root).filter((n) => n.type === Img), k).toHaveLength(0);
      expect(wrapperOf(root, 'result'), k).toBeUndefined();
      expect(wrapperOf(root, 'context'), k).toBeDefined();
      expect(kids(board(root)), k).toHaveLength(1);
    }
  });
});

// Final review fix wave R-FW8 m2: the pieces are light-scheme pieces (white cards with token ink); a dark request keeps
// them legible because the board renders under the IONOS light scheme (a scheme attribute without data-brand resolves
// nothing). The canvas itself is a literal colour, so it needs no scheme.
describe('MomentLayout: the board renders in the IONOS light scheme', () => {
  test('the board carries data-brand="ionos" and data-color-scheme="light"', () => {
    for (const k of KINDS) {
      const b = board(tree(full(k)));
      expect(b.props['data-brand'], k).toBe('ionos');
      expect(b.props['data-color-scheme'], k).toBe('light');
      expect(html(full(k))).toContain('data-brand="ionos" data-color-scheme="light"');
    }
  });
});

describe('MomentLayout: render class guards', () => {
  test('transparent paints nothing', () => {
    for (const k of KINDS) {
      for (const [w, h] of [[1280, 960], [650, 632], [1280, 720], [720, 1080]] as const) {
        Object.assign(clock, { width: w, height: h, frame: 149 });
        const markup = html(full(k, { transparent: true }));
        expect(markup).not.toMatch(/#0B2A63|rgb\(11,\s*42,\s*99\)/i);
        expect(markup.startsWith('<div style="position:absolute;left:0;top:0;width:' + w + 'px;height:' + h + 'px;background:transparent')).toBe(true);
      }
    }
  });

  test('frame-driven only: no CSS animation or transition at any frame', () => {
    for (const k of KINDS) {
      for (const f of [0, 15, 30, 60, 90, 120, 149]) {
        clock.frame = f;
        expect(html(full(k))).not.toMatch(/animation|transition|@keyframes/);
      }
    }
  });
});

// Task 9h H1 (user, 2026-12-09, on the lg3 e2e: a 335 × 206 card holding a head row and one control is half empty): the
// focused card's height hugs its content, its slot height a maximum, its width the slot's; the card is centred
// vertically on its slot. The focus slot is the slot box, flex-centred, holding ONE box that hugs the card; the badge,
// the result card, the overlay and the cursor live in that box, so their coordinates are the card's and they follow its
// real box without measuring the DOM. The entrances stay as they were: the card's on the card, the badge's and the
// result's on theirs.
describe('MomentLayout: the focused card hugs its content (Task 9h H1)', () => {
  const CANVASES = [[1280, 960], [650, 632], [1600, 600], [720, 1080], [1200, 700], [1000, 1000]] as const;
  const eachArrangement = (fn: (k: 'floating' | 'frame' | 'phone', a: ReturnType<typeof momentPlacement>['arrangement']) => void) => {
    for (const [w, h] of CANVASES) {
      Object.assign(clock, { width: w, height: h });
      for (const k of ['floating', 'frame', 'phone'] as const) fn(k, momentPlacement(k, w, h).arrangement);
    }
  };

  test('the focus slot is the slot box, flex-centred, with no entrance; it holds one box that hugs the card', () => {
    eachArrangement((k, a) => {
      for (const f of [0, 20, 149]) {
        clock.frame = f;
        const root = tree(full(k));
        const fr = a.focus!;
        expect(style(slotOf(root)), k).toEqual({
          position: 'absolute', left: fr.x, top: fr.y, width: fr.w, height: fr.h, zIndex: 2,
          display: 'flex', flexDirection: 'column', justifyContent: 'center',
        });
        // the hugging box: the slot's width, its height the card's (never more than the slot's), the card's px
        expect(style(hugOf(root)), k).toEqual({ position: 'relative', width: fr.w, maxHeight: fr.h });
        // its first child is the card, with the card's entrance (exactly the round-1 slot's opacity and transform)
        const card = kids(hugOf(root))[0]!;
        const e = momentEntrance(k, f, 150).focus;
        expect(style(card), k).toEqual({
          position: 'relative', zIndex: 2, opacity: e.opacity, transform: `translateY(${e.translateY}px) scale(${e.scale})`,
        });
        expect(kids(card)[0]!.props.id).toBe('focus');
      }
    });
  });

  test('the focus callback still gets the slot box: the width, and the height as the maximum', () => {
    eachArrangement((k, a) => {
      let seen: MomentBox | undefined;
      tree({ layout: k, context: tag('context'), focus: (b) => { seen = b; return null; }, marker: 'none' });
      expect(seen, k).toEqual({ w: a.focus!.w, h: a.focus!.h });
    });
  });

  test('the badge sits on the card\'s real top-right corner, the result card off its real lower-left edge', () => {
    eachArrangement((k, a) => {
      clock.frame = 149;
      const root = tree(full(k));
      const f = a.focus!;
      const inBox = kids(hugOf(root));
      const badge = inBox.find((n) => kids(n).some((c) => c.type === Img))!;
      expect(style(badge), k).toEqual({
        position: 'absolute', left: f.w - 20, top: -20, width: 40, height: 40, zIndex: 4,
        opacity: 1, transform: 'translateY(0px) scale(1)',
      });
      expect(a.badge, k).toEqual({ x: f.x + f.w - 20, y: f.y - 20, w: 40, h: 40 }); // the same overhang as the table
      if (!a.result) { expect(wrapperOf(root, 'result'), k).toBeUndefined(); return; }
      const r = a.result;
      const result = wrapperOf(root, 'result')!;
      expect(inBox).toContain(result);
      // the table's horizontal offset from the card's left edge; vertically it overlaps the card's real bottom edge by
      // the table's amount, at most the card's padding (20)
      expect(style(result), k).toEqual({
        position: 'absolute', left: r.x - f.x, bottom: resultBottom(f, r), width: r.w, height: r.h, zIndex: 3,
        opacity: 1, transform: 'translateY(0px) scale(1)',
      });
    });
  });

  // Task 9h fix (controller ruling on concern 1; t-hug.png showed the result card over the press button and the second
  // tick row): the table overlaps the card by 23–24 px, the card's bottom padding is 20, so on a hugging card the table's
  // offset reached 3–4 px into the content. The overlap is capped at the padding: the result's top is never higher
  // than the card's real bottom minus 20, whatever the card's height.
  test('the result card overlaps the card\'s padding at most, never its content', () => {
    let capped = 0;
    eachArrangement((k, a) => {
      if (!a.result) return;
      clock.frame = 149;
      const f = a.focus!, r = a.result;
      const s = style(wrapperOf(tree(full(k)), 'result')!);
      // in the hugging box of height H the result's top is H − bottom − r.h; the card's content ends at H − 20
      const topFromCardBottom = -(s.bottom as number) - r.h;
      expect(topFromCardBottom, k).toBeGreaterThanOrEqual(-FOCUS_PADDING);
      expect(topFromCardBottom, k).toBe(Math.max(r.y - (f.y + f.h), -FOCUS_PADDING));
      expect(s.left, k).toBe(r.x - f.x); // the table's horizontal offset
      if (r.y - (f.y + f.h) < -FOCUS_PADDING) capped++;
    });
    expect(capped).toBeGreaterThan(0); // the table does overlap by more than the padding: the cap is not vacuous
  });

  test('the badge and the result card keep their own entrances, the card its own', () => {
    for (const f of [0, 30, 40, 95, 100, 149]) {
      clock.frame = f;
      const root = tree(full('floating'));
      const e = momentEntrance('floating', f, 150);
      const inBox = kids(hugOf(root));
      const css = (x: { opacity: number; translateY: number; scale: number }) =>
        ({ opacity: x.opacity, transform: `translateY(${x.translateY}px) scale(${x.scale})` });
      expect(style(inBox[0]!), `card@${f}`).toMatchObject(css(e.focus));
      expect(style(wrapperOf(root, 'result')!), `result@${f}`).toMatchObject(css(e.result));
      expect(style(inBox.find((n) => kids(n).some((c) => c.type === Img))!), `badge@${f}`).toMatchObject(css(e.badge));
      // nothing above them adds an entrance: the slot and the hugging box set no opacity or transform
      for (const n of [slotOf(root), hugOf(root)]) {
        expect(style(n)).not.toHaveProperty('opacity');
        expect(style(n)).not.toHaveProperty('transform');
      }
    }
  });
});

// Task 9h H2 (user, 2026-12-09: "the new menu should able to outside the main window, don't crop inside the window"):
// `focusOverlay` draws over the focused card in the card's px (its box: the slot's width × the slot's max height), NOT
// inside the card's clip, above the card and below the cursor, with the card's entrance. Menus, option lists and
// suggestion lists go there and may pass the card's edge.
describe('MomentLayout: focusOverlay (Task 9h H2)', () => {
  const menu = () => createElement('b', { id: 'menu' });
  const overlayOf = (root: StyledEl) => kids(hugOf(root)).find((n) => kids(n).some((k) => k.type === 'b'));

  test('the callback gets the card slot\'s box (width × max height)', () => {
    for (const k of ['floating', 'frame', 'phone'] as const) {
      let seen: MomentBox | undefined;
      tree(full(k, { focusOverlay: (b) => { seen = b; return menu(); } }));
      const a = momentPlacement(k, clock.width, clock.height).arrangement;
      expect(seen, k).toEqual({ w: a.focus!.w, h: a.focus!.h });
    }
  });

  test('in the hugging box beside the card (never inside its clip), at the card\'s top-left, above the card, below the cursor', () => {
    const CLICK = [{ x: 60, y: 86, at: 0.35, act: 'click' as const }];
    for (const k of ['floating', 'frame', 'phone'] as const) {
      for (const f of [0, 20, 30, 149]) {
        clock.frame = f;
        const a = momentPlacement(k, clock.width, clock.height).arrangement;
        const root = tree(full(k, { focusOverlay: menu, cursor: { points: CLICK } }));
        const inBox = kids(hugOf(root));
        const overlay = overlayOf(root)!;
        expect(overlay, k).toBeDefined();
        const card = inBox[0]!;
        // not a descendant of the card (whose FocusCard clips): a sibling after it
        expect(walk(card).some((n) => n.type === 'b')).toBe(false);
        const e = momentEntrance(k, f, 150).focus;
        expect(style(overlay), `${k}@${f}`).toEqual({
          position: 'absolute', left: 0, top: 0, width: a.focus!.w, height: a.focus!.h, zIndex: 5,
          opacity: e.opacity, transform: `translateY(${e.translateY}px) scale(${e.scale})`,
        });
        // above the card, the result and the badge; below the cursor, which closes the box
        const i = inBox.indexOf(overlay);
        for (const n of inBox.slice(0, i)) expect(style(n).zIndex as number).toBeLessThan(5);
        expect(inBox.at(-1)!.type).toBe(MomentCursor);
        const sprite = kids(MomentCursor(inBox.at(-1)!.props as Parameters<typeof MomentCursor>[0]) as StyledEl).at(-1)!;
        expect(style(sprite).zIndex as number).toBeGreaterThan(5);
      }
    }
  });

  test('a real FocusCard: the menu is outside the overflow-hidden element in the markup', () => {
    clock.frame = 149;
    const markup = html(full('frame', {
      focus: (b) => createElement(FocusCard, { ai: false, width: b.w, height: b.h }, createElement('div', { id: 'row' }, 'row')),
      focusOverlay: () => createElement('div', { id: 'menu', style: { position: 'absolute', top: 108 } }, 'menu'),
    }));
    const clip = markup.indexOf('overflow:hidden');
    expect(clip).toBeGreaterThan(-1);
    const cardStart = markup.lastIndexOf('<div', clip);
    const card = outerDiv(markup, cardStart);
    expect(card).toContain('id="row"');
    expect(card).not.toContain('id="menu"');
    expect(markup.indexOf('id="menu"')).toBeGreaterThan(cardStart + card.length);
  });

  test('never drawn on the prompt layout or without a focus; nothing without the prop', () => {
    let calls = 0;
    const count = () => { calls++; return menu(); };
    expect(walk(tree(full('prompt', { focusOverlay: count }))).some((n) => n.type === 'b')).toBe(false);
    for (const k of ['floating', 'frame', 'phone'] as const) {
      expect(walk(tree(full(k, { focus: undefined, focusOverlay: count }))).some((n) => n.type === 'b'), k).toBe(false);
      clock.frame = 149;
      const plain = tree(full(k));
      expect(overlayOf(plain), k).toBeUndefined();
      expect(html(full(k, { focusOverlay: undefined })), k).toBe(html(full(k)));
    }
    expect(calls).toBe(0);
  });

  test('still: at rest at any frame; loop: it fades out with the board', () => {
    for (const k of ['floating', 'frame', 'phone'] as const) {
      clock.frame = 149;
      const end = html(full(k, { focusOverlay: menu }));
      clock.frame = 3;
      expect(html(full(k, { focusOverlay: menu, still: true })), k).toBe(end);
      clock.frame = 149;
      const root = tree(full(k, { focusOverlay: menu, loop: true }));
      expect(style(board(root)).opacity).toBe(0);
      expect(walk(board(root)).some((n) => n.type === 'b')).toBe(true);
    }
  });
});

/** The outer HTML of the `<div` element starting at `start` (renderToStaticMarkup output: every element here a div). */
function outerDiv(markup: string, start: number): string {
  let depth = 0;
  const tags = /<div\b|<\/div>/g;
  tags.lastIndex = start;
  for (let m = tags.exec(markup); m; m = tags.exec(markup)) {
    depth += m[0] === '</div>' ? -1 : 1;
    if (depth === 0) return markup.slice(start, m.index + m[0].length);
  }
  throw new Error('unbalanced markup');
}
