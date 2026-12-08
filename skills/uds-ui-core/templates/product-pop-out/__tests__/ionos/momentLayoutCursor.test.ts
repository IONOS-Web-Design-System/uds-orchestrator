import { describe, expect, test, vi, beforeEach } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// Round 2 §3.1: MomentLayout draws the natural cursor (`cursor` prop) as the board's last child, above every card, at
// the focused card's position plus the pose; `carry` is the dragged element. Without the prop the markup is byte for
// byte the round-1 layout (`fixtures/momentLayout-pre-cursor.json`, rendered at 6db3880). Remotion's hooks are stubbed
// as in momentLayout.test.ts; `clock` is what they see.
const clock = vi.hoisted(() => ({ frame: 0, durationInFrames: 240, fps: 30, width: 1280, height: 960 }));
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
import { MomentLayout, momentEntrance } from '../../ionos/MomentLayout';
import { MomentCursor, useMomentCursor } from '../../ionos/MomentCursor';
import {
  CURSOR, CURSOR_SIZE, cursorCarry, cursorPhases, cursorPose, cursorTimeline, type CursorPoint,
} from '../../ionos/momentCursorMotion';
import { momentPlacement, type MomentKind } from '../../ionos/momentGeometry';
import { MOMENT_LAYOUT_CASES } from './momentLayoutCases';
import { kids, walk, type StyledEl } from './helpers';

type Props = Parameters<typeof MomentLayout>[0];
const PRE = JSON.parse(readFileSync(join(__dirname, 'fixtures', 'momentLayout-pre-cursor.json'), 'utf8')) as Record<string, string>;
const style = (el: StyledEl) => (el.props.style ?? {}) as Record<string, unknown>;
const tag = (id: string) => () => createElement('i', { id });
const CLICK: CursorPoint[] = [{ x: 220, y: 120, at: 0.35, act: 'click' }];
const DRAG: CursorPoint[] = [{ x: 40, y: 60, at: 0.3, act: 'down' }, { x: 200, y: 70, at: 0.45, act: 'up' }];
const full = (layout: MomentKind, extra: Partial<Props> = {}): Props => ({
  layout, context: tag('context'), focus: tag('focus'), result: tag('result'), prompt: { text: 'Café' }, marker: 'none', ...extra,
});
const tree = (p: Props) => MomentLayout(p) as StyledEl;
const board = (root: StyledEl) => kids(root)[0]!;
/** The board's last child, expanded: MomentCursor's fragment → [carry wrapper?, sprite]. */
const drawn = (root: StyledEl) => {
  const last = kids(board(root)).at(-1)!;
  expect(last.type).toBe(MomentCursor);
  return kids(MomentCursor(last.props as Parameters<typeof MomentCursor>[0]) as StyledEl);
};
const ctxOf = (layout: MomentKind) => {
  const a = momentPlacement(layout, clock.width, clock.height).arrangement;
  return { focus: { x: a.focus!.x, y: a.focus!.y, w: a.focus!.w, h: a.focus!.h }, board: a.board };
};

beforeEach(() => Object.assign(clock, { frame: 0, durationInFrames: 240, fps: 30, width: 1280, height: 960 }));

describe('MomentLayout without a cursor', () => {
  test('the markup is byte for byte the round-1 layout (160 cases)', () => {
    const cases = MOMENT_LAYOUT_CASES();
    expect(cases).toHaveLength(Object.keys(PRE).length);
    for (const c of cases) {
      Object.assign(clock, { frame: c.frame, width: c.width, height: c.height, durationInFrames: c.durationInFrames });
      expect(renderToStaticMarkup(createElement(MomentLayout, c.props)), c.name).toBe(PRE[c.name]);
      expect(renderToStaticMarkup(createElement(MomentLayout, { ...c.props, cursor: undefined })), c.name).toBe(PRE[c.name]);
    }
  });
});

describe('MomentLayout with a cursor', () => {
  test('the sprite is the board\'s last child, at the focus card plus the pose, scaled from its tip', () => {
    for (const layout of ['floating', 'frame', 'phone'] as const) {
      for (const f of [0, 70, 84, 94, 120, 239]) {
        clock.frame = f;
        const root = tree(full(layout, { cursor: { points: CLICK } }));
        const ctx = ctxOf(layout);
        const p = cursorPose(CLICK, f, 240, ctx);
        const parts = drawn(root);
        expect(parts, `${layout}@${f}`).toHaveLength(1); // no carry
        expect(style(parts[0]!)).toMatchObject({
          position: 'absolute', left: ctx.focus.x + p.x, top: ctx.focus.y + p.y, width: CURSOR_SIZE, height: CURSOR_SIZE,
          opacity: p.opacity, transform: `scale(${p.scale})`, transformOrigin: '0 0',
        });
        // above every slot
        const slotZ = kids(board(root)).slice(0, -1).map((n) => style(n).zIndex as number);
        expect(style(parts[0]!).zIndex as number).toBeGreaterThan(Math.max(...slotZ));
      }
    }
  });

  test('the real render draws it last on the board, the markup frame-driven only', () => {
    for (const f of [70, 94, 239]) {
      clock.frame = f;
      const markup = renderToStaticMarkup(createElement(MomentLayout, full('frame', { cursor: { points: CLICK } })));
      const ctx = ctxOf('frame');
      const p = cursorPose(CLICK, f, 240, ctx);
      // the sprite (the arrow inside it) closes the board, then the canvas
      expect(markup).toMatch(new RegExp(`<div style="position:absolute;left:${ctx.focus.x + p.x}px;top:${ctx.focus.y + p.y}px;[^"]*"><svg[^>]*>.*</svg></div></div></div>$`));
      expect(markup).not.toMatch(/animation|transition|@keyframes/);
    }
  });

  test('src → the catalog cursor as <Img> at its size; no src → the template\'s plain arrow', () => {
    clock.frame = 100;
    const img = drawn(tree(full('floating', { cursor: { points: CLICK, src: 'cursor.png' } })))[0]!;
    const [pic, ...more] = kids(img);
    expect(more).toHaveLength(0);
    expect(pic!.type).toBe(Img);
    expect(pic!.props.src).toBe('cursor.png');
    expect(style(pic!)).toMatchObject({ position: 'absolute', left: 0, top: 0, width: 24, height: 24, maxWidth: 'none', maxHeight: 'none' });
    const arrow = drawn(tree(full('floating', { cursor: { points: CLICK } })))[0]!;
    const [svg] = kids(arrow);
    expect(svg!.type).toBe('svg');
    expect(walk(svg).some((n) => n.type === 'path')).toBe(true);
    expect(walk(arrow).some((n) => n.type === Img)).toBe(false);
  });

  test('size: the sprite takes it, and stays inside the board at every frame', () => {
    for (const size of [16, 32, 40]) {
      for (let f = 0; f < 240; f += 3) {
        clock.frame = f;
        const pts: CursorPoint[] = [{ x: 330, y: 200, at: 0.35, act: 'click' }]; // the frame layout's lower-right corner
        const sprite = drawn(tree(full('frame', { cursor: { points: pts, src: 'cursor.png', size } })))[0]!;
        const s = style(sprite);
        const { board: b } = ctxOf('frame');
        expect(s).toMatchObject({ width: size, height: size });
        expect(style(kids(sprite)[0]!)).toMatchObject({ width: size, height: size });
        expect(s.left as number, `size ${size} @${f}`).toBeGreaterThanOrEqual(0);
        expect(s.top as number).toBeGreaterThanOrEqual(0);
        expect((s.left as number) + size).toBeLessThanOrEqual(b.w + 1e-9);
        expect((s.top as number) + size).toBeLessThanOrEqual(b.h + 1e-9);
      }
    }
  });

  test('carry: waits at the down point, follows the tip while held, fades after the up', () => {
    const chip = createElement('b', { id: 'chip' });
    const ctx = ctxOf('floating');
    const [down, up] = cursorTimeline(DRAG, 240);
    const carried = (f: number) => {
      clock.frame = f;
      const parts = drawn(tree(full('floating', { cursor: { points: DRAG, carry: chip } })));
      expect(parts, `@${f}`).toHaveLength(2);
      expect(kids(parts[0]!)[0]).toBe(chip); // under the sprite
      return { s: style(parts[0]!), sprite: style(parts[1]!) };
    };
    // Fix round 1 (I1): before pickup it enters with the focused card (hidden on frame 0, rising with it), then waits
    for (const f of [0, 20, 30, 45, 60, down!.press! - 1]) {
      const e = momentEntrance('floating', f, 240).focus;
      expect(carried(f).s, `@${f}`).toMatchObject({
        position: 'absolute', left: ctx.focus.x + 40 - 8, top: ctx.focus.y + 60 - 6 + e.translateY, opacity: e.opacity,
      });
    }
    expect(carried(0).s).toMatchObject({ opacity: 0, top: ctx.focus.y + 60 - 6 + 24 });
    expect(carried(60).s).toMatchObject({ opacity: 1, top: ctx.focus.y + 60 - 6 });
    for (const f of [down!.press!, up!.start + 5, up!.arrive, up!.press! - 1]) {
      const { s, sprite } = carried(f);
      expect(s, `@${f}`).toMatchObject({ left: (sprite.left as number) - 8, top: (sprite.top as number) - 6, opacity: 1 });
    }
    const drop = { left: ctx.focus.x + 200 - 8, top: ctx.focus.y + 70 - 6 };
    expect(carried(up!.press!).s).toMatchObject({ ...drop, opacity: 1 });
    const mid = carried(up!.press! + CURSOR.carryFade / 2).s;
    expect(mid).toMatchObject(drop);
    expect(mid.opacity as number).toBeGreaterThan(0);
    expect(mid.opacity as number).toBeLessThan(1);
    expect(carried(up!.press! + CURSOR.carryFade).s).toMatchObject({ ...drop, opacity: 0 });
    expect(carried(up!.press! + CURSOR.carryFade).s.zIndex as number).toBeLessThan(carried(0).sprite.zIndex as number);
    // the template's own math: the same numbers
    clock.frame = up!.arrive;
    const c = cursorCarry(DRAG, up!.arrive, 240, ctx)!;
    expect(carried(up!.arrive).s).toMatchObject({ left: ctx.focus.x + c.x, top: ctx.focus.y + c.y });
  });

  test('a carry without a down point is not drawn', () => {
    clock.frame = 100;
    expect(drawn(tree(full('floating', { cursor: { points: CLICK, carry: createElement('b') } })))).toHaveLength(1);
  });

  test('still: the cursor rests at its rest point, the carry dropped', () => {
    for (const f of [0, 90]) {
      clock.frame = f;
      const ctx = ctxOf('phone');
      const [carry, sprite] = drawn(tree(full('phone', { still: true, cursor: { points: DRAG, carry: createElement('b') } })));
      expect(style(sprite!)).toMatchObject({
        left: ctx.focus.x + 200 + CURSOR.rest.x, top: ctx.focus.y + 70 + CURSOR.rest.y, opacity: 1, transform: 'scale(1)',
      });
      expect(style(carry!).opacity).toBe(0);
    }
  });

  test('ignored on the prompt layout and without a focus card; nothing for an empty point list', () => {
    clock.frame = 100;
    const has = (p: Props) => walk(tree(p)).some((n) => n.type === MomentCursor);
    expect(has(full('prompt', { cursor: { points: CLICK } }))).toBe(false);
    for (const layout of ['floating', 'frame', 'phone'] as const) {
      expect(has(full(layout, { focus: undefined, cursor: { points: CLICK } })), layout).toBe(false);
      expect(has(full(layout, { cursor: { points: CLICK } })), layout).toBe(true);
    }
    const ctx = ctxOf('floating');
    expect(MomentCursor({ points: [], focus: ctx.focus, board: ctx.board })).toBeNull();
  });

  test('loop: the carry is hidden on frame 0 and fades out with the board on the last frame', () => {
    const HELD: CursorPoint[] = [{ x: 40, y: 60, at: 0.3, act: 'down' }]; // never dropped: carried to the end
    const chip = createElement('b', { id: 'chip' });
    for (const f of [0, 239]) {
      clock.frame = f;
      const root = tree(full('floating', { loop: true, cursor: { points: HELD, carry: chip } }));
      const [carry] = drawn(root);
      expect(kids(carry!)[0]).toBe(chip);
      // every piece's effective opacity is the board's times its own: 0 on both frames of the loop's seam
      expect((style(board(root)).opacity as number) * (style(carry!).opacity as number), `@${f}`).toBe(0);
    }
  });

  // Fix round 1 (spec §3.1 "enters from outside the card"): MomentLayout hands MomentCursor the focused card's size.
  test('a control near the card\'s top-left: the cursor appears outside the card', () => {
    const pts: CursorPoint[] = [{ x: 40, y: 30, at: 0.35, act: 'click' }];
    const ctx = ctxOf('floating');
    let seen = false;
    for (let f = 0; f < 240 && !seen; f++) {
      clock.frame = f;
      const sprite = style(drawn(tree(full('floating', { cursor: { points: pts } })))[0]!);
      if ((sprite.opacity as number) === 0) continue;
      seen = true;
      const x = (sprite.left as number) - ctx.focus.x, y = (sprite.top as number) - ctx.focus.y;
      expect(x > ctx.focus.w || y > ctx.focus.h || x < 0 || y < 0, `@${f} (${x}, ${y})`).toBe(true);
    }
    expect(seen).toBe(true);
  });

  test('loop: the cursor fades out with the board', () => {
    clock.frame = 239;
    const root = tree(full('floating', { loop: true, cursor: { points: CLICK } }));
    expect(style(board(root)).opacity).toBe(0);
    expect(kids(board(root)).at(-1)!.type).toBe(MomentCursor);
  });
});

describe('useMomentCursor', () => {
  test('the phases at the current frame, with the still the composition passes to MomentLayout', () => {
    for (const f of [0, 84, 90, 94, 120]) {
      clock.frame = f;
      expect(useMomentCursor(DRAG), `@${f}`).toEqual(cursorPhases(DRAG, f, 240));
      expect(useMomentCursor(DRAG, true)).toEqual(cursorPhases(DRAG, f, 240, true));
    }
    clock.durationInFrames = 150;
    clock.frame = 60;
    expect(useMomentCursor(CLICK)).toEqual(cursorPhases(CLICK, 60, 150));
  });

  test('a control flips on the same frame the cursor presses', () => {
    const [click] = cursorTimeline(CLICK, 240);
    clock.frame = click!.press!;
    expect(useMomentCursor(CLICK)[0]!.done).toBe(true);
    const sprite = drawn(tree(full('floating', { cursor: { points: CLICK } })))[0]!;
    clock.frame = click!.press! + CURSOR.pressDown;
    const pressed = drawn(tree(full('floating', { cursor: { points: CLICK } })))[0]!;
    expect(style(sprite).transform).toBe('scale(1)');
    expect(style(pressed).transform).toBe(`scale(${CURSOR.pressScale})`);
  });
});
