import { describe, expect, test, vi, beforeEach } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// Round 2 §3.1: MomentLayout draws the natural cursor (`cursor` prop) above every card at the pose; `carry` is the
// dragged element. Task 9h H1: the focused card hugs its content, so the cursor is the last child of the box that hugs
// the card (the pose is in the card's own px there) and its clamp takes the slot as a maximum (`slack`). Without the
// prop the markup is the round-1 layout (`fixtures/momentLayout-pre-cursor.json`, rendered at 6db3880) with the focus
// slot hugging (H1), and nothing else. Remotion's hooks are stubbed as in momentLayout.test.ts; `clock` is what they see.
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
import { FOCUS_PADDING } from '../../ionos/FocusCard';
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
/** Task 9h H1 / 9j J1: the box that hugs the focused card (the focus band's middle child, between its two spacers). */
const hug = (root: StyledEl) => kids(kids(board(root))[1]!)[1]!;
/** Task 9j J1: the band the focused card may fill (board px): the board less its 16 px margin, the badge's 20 px overhang
 *  and the result card's hang (its height less its overlap of the card, capped at the padding) when they are drawn. */
const bandOf = (a: ReturnType<typeof momentPlacement>['arrangement'], badge: boolean, result: boolean) => {
  const f = a.focus!;
  const top = 16 + (badge ? 20 : 0);
  const bottom = a.board.h - 16 - (result && a.result ? a.result.h + Math.max(a.result.y - (f.y + f.h), -FOCUS_PADDING) : 0);
  return { top, bottom, h: bottom - top };
};
/** The hugging box's last child, expanded: MomentCursor's fragment → [carry wrapper?, sprite], in the card's px. */
const drawn = (root: StyledEl) => {
  const last = kids(hug(root)).at(-1)!;
  expect(last.type).toBe(MomentCursor);
  return kids(MomentCursor(last.props as Parameters<typeof MomentCursor>[0]) as StyledEl);
};
/** The motion's context as MomentLayout passes it (Task 9j J1): the card's highest top is the band's top and its maximum
 *  height the band's, its lowest top the slot's middle (an empty card centred on its slot), so `y` = the band's top, `h`
 *  = the band's height, `slack` = the slot's middle − the band's top; and (9h fix round 1) the result card's horizontal
 *  extent in card px when it draws one (`full()` passes a result and no badge src: floating draws the result). */
const ctxOf = (layout: MomentKind, badge = false) => {
  const a = momentPlacement(layout, clock.width, clock.height).arrangement;
  const f = a.focus!;
  const band = bandOf(a, badge, !!a.result);
  return {
    focus: { x: f.x, y: band.top, w: f.w, h: band.h, slack: f.y + f.h / 2 - band.top }, board: a.board,
    ...(a.result ? { result: { x: a.result.x - f.x, w: a.result.w } } : {}),
  };
};

beforeEach(() => Object.assign(clock, { frame: 0, durationInFrames: 240, fps: 30, width: 1280, height: 960 }));

/** React's px for a number (0 stays bare). */
const px = (n: number) => (n === 0 ? '0' : `${n}px`);
/** The direct child elements of the `<div` at `start`'s inner HTML (every element of these cases is a div). */
function childDivs(markup: string, start: number): string[] {
  const open = markup.indexOf('>', start) + 1;
  const out: string[] = [];
  let depth = 0;
  let from = -1;
  const tags = /<div\b|<\/div>/g;
  tags.lastIndex = open;
  for (let m = tags.exec(markup); m; m = tags.exec(markup)) {
    if (m[0] === '</div>') {
      if (depth === 0) return out; // the element's own close
      if (--depth === 0) out.push(markup.slice(from, m.index + 6));
    } else if (depth++ === 0) from = m.index;
  }
  throw new Error('unbalanced');
}
/** A round-1 slot `<div style="position:absolute;left:…;top:…;width:…;height:…;z-index:…;opacity:…;transform:…">inner</div>`. */
const slotParts = (html: string) => {
  const m = /^<div style="position:absolute;left:([^;]+);top:([^;]+);width:([^;]+)px;height:([^;]+)px;z-index:(\d+);(opacity:[^;]+;transform:[^"]+)">([\s\S]*)<\/div>$/.exec(html)!;
  const n = (v: string) => (v === '0' ? 0 : Number(v.replace(/px$/, '')));
  return { x: n(m[1]!), y: n(m[2]!), w: Number(m[3]), h: Number(m[4]), z: Number(m[5]), entrance: m[6]!, inner: m[7]! };
};

describe('MomentLayout without a cursor', () => {
  // Task 9h, the fixture updated DELIBERATELY: every one of the 160 round-1 renders is rebuilt from the fixture by the
  // H1 move alone, byte for byte: the prompt layout and the cases without a focus are unchanged; elsewhere the canvas,
  // the board and the context slot are unchanged, the focus slot loses its entrance, the box that hugs the card holds
  // the card with the old slot's entrance verbatim, and the result card moves into it with its old entrance verbatim, at
  // the arrangement table's horizontal offset from the card's left edge and overlapping its bottom edge by the table's
  // amount capped at the card's padding (20; the table's 23–24 px would cover content on a hugging card). No other byte
  // differs (H2's overlay is absent here).
  // Task 9j J1, updated DELIBERATELY: the focus slot becomes the focus band (the slot's x and width, the band's top and
  // height: the board less its 16 px margin and, with a result card, its 34 px hang; these cases draw no badge), a flex
  // column of a spacer (basis = the slot's distance to the band's top), the hugging box (max-height = the band's, never
  // shrunk) and a spacer (basis = the slot's distance to the band's bottom), the spacers' shrink factors each other's
  // bases; the focus callback's box is the band's height, so the `sized` card's own height is the band's. Nothing else.
  test('the markup is the round-1 layout with the focus band (9h H1 + 9j J1), and nothing else (160 cases)', () => {
    const cases = MOMENT_LAYOUT_CASES();
    expect(cases).toHaveLength(Object.keys(PRE).length);
    let unchanged = 0;
    let moved = 0;
    for (const c of cases) {
      Object.assign(clock, { frame: c.frame, width: c.width, height: c.height, durationInFrames: c.durationInFrames });
      const now = renderToStaticMarkup(createElement(MomentLayout, c.props));
      expect(renderToStaticMarkup(createElement(MomentLayout, { ...c.props, cursor: undefined, focusOverlay: undefined })), c.name).toBe(now);
      const old = PRE[c.name]!;
      if (c.props.layout === 'prompt' || !c.props.focus) { expect(now, c.name).toBe(old); unchanged++; continue; }
      const boardAt = old.indexOf('<div data-brand');
      const [context, focusSlot, resultSlot, ...more] = childDivs(old, boardAt);
      expect(more, c.name).toEqual([]);
      const f = slotParts(focusSlot!);
      expect(f.z).toBe(2);
      let attached = '';
      if (resultSlot) {
        const r = slotParts(resultSlot);
        // the table's horizontal offset; vertically its overlap of the card's bottom edge, capped at the card's padding
        // (Task 9h fix, concern 1: the table's 23–24 px became 20 in every floating family)
        const overlap = Math.max(r.y - (f.y + f.h), -FOCUS_PADDING);
        attached = `<div style="position:absolute;left:${px(r.x - f.x)};bottom:${px(-(r.h + overlap))};width:${r.w}px;height:${r.h}px;z-index:${r.z};${r.entrance}">${r.inner}</div>`;
      }
      const head = old.slice(0, old.indexOf('>', boardAt) + 1);
      const a = momentPlacement(c.props.layout, c.width, c.height).arrangement;
      const band = bandOf(a, false, !!resultSlot);
      const u = f.y - band.top, d = band.bottom - (f.y + f.h);
      const [su, sd] = u > 0 && d > 0 ? [d, u] : [1, 1];
      const sizedCard = `<div id="focus" style="width:${f.w}px;height:${f.h}px">focus</div>`;
      expect(f.inner, c.name).toBe(sizedCard);
      const expected = `${head}${context}`
        + `<div style="position:absolute;left:${px(f.x)};top:${px(band.top)};width:${f.w}px;height:${band.h}px;z-index:2;display:flex;flex-direction:column">`
        + `<div style="flex-grow:1;flex-shrink:${su};flex-basis:${px(u)};min-height:0"></div>`
        + `<div style="position:relative;width:${f.w}px;max-height:${band.h}px;flex-shrink:0">`
        + `<div style="position:relative;z-index:2;${f.entrance}">${sizedCard.replace(`height:${f.h}px`, `height:${band.h}px`)}</div>${attached}</div>`
        + `<div style="flex-grow:1;flex-shrink:${sd};flex-basis:${px(d)};min-height:0"></div></div></div></div>`;
      expect(now, c.name).toBe(expected);
      moved++;
    }
    expect([unchanged, moved]).toEqual([40 + 12, 108]);
  });
});

describe('MomentLayout with a cursor', () => {
  test('the sprite closes the box that hugs the card, at the pose in the card\'s px, scaled from its tip', () => {
    for (const layout of ['floating', 'frame', 'phone'] as const) {
      for (const f of [0, 70, 84, 94, 120, 239]) {
        clock.frame = f;
        const root = tree(full(layout, { cursor: { points: CLICK } }));
        const ctx = ctxOf(layout);
        const p = cursorPose(CLICK, f, 240, ctx);
        const parts = drawn(root);
        expect(parts, `${layout}@${f}`).toHaveLength(1); // no carry
        expect(style(parts[0]!)).toMatchObject({
          position: 'absolute', left: p.x, top: p.y, width: CURSOR_SIZE, height: CURSOR_SIZE,
          opacity: p.opacity, transform: `scale(${p.scale})`, transformOrigin: '0 0',
        });
        // MomentLayout hands it the slot as the card's maximum (slack = h / 2) and draws it in the card's px
        expect(kids(hug(root)).at(-1)!.props).toMatchObject({ focus: ctx.focus, board: ctx.board, origin: { x: 0, y: 0 } });
        // above every card: the card, the result and the badge in the box, and the board's own slots
        const z = [...kids(hug(root)).slice(0, -1), ...kids(board(root))].map((n) => style(n).zIndex as number);
        expect(style(parts[0]!).zIndex as number).toBeGreaterThan(Math.max(...z));
      }
    }
  });

  test('the real render draws it last in the hugging box, the markup frame-driven only', () => {
    for (const f of [70, 94, 239]) {
      clock.frame = f;
      const markup = renderToStaticMarkup(createElement(MomentLayout, full('frame', { cursor: { points: CLICK } })));
      const ctx = ctxOf('frame');
      const p = cursorPose(CLICK, f, 240, ctx);
      // the sprite (the arrow inside it) closes the hugging box; then (Task 9j J1) the band's bottom spacer, the focus
      // band, the board and the canvas
      expect(markup).toMatch(new RegExp(`<div style="position:absolute;left:${p.x}px;top:${p.y}px;[^"]*"><svg[^>]*>.*</svg></div></div><div style="flex-grow:1;[^"]*"></div></div></div></div>$`));
      expect(markup).not.toMatch(/animation|transition|@keyframes/);
    }
  });

  // Task 9j J1: the card grows within the band, so its top lies anywhere from the band's top (a card as tall as the band)
  // to its slot's middle (an empty card centred on the slot). MomentLayout hands the cursor that range (y = the band's
  // top, h = the band's height, slack = the slot's middle − the band's top), and the motion keeps entry, path and rest in
  // the board for every such top; the targets (points) stay trusted: the tip reaches each exactly.
  test('MomentCursor gets the card\'s whole range of tops; entry, path and rest stay in the board for every top', () => {
    const CANVASES = [[1280, 960], [650, 632], [1600, 600], [720, 1080], [1200, 700]] as const;
    for (const [w, h] of CANVASES) {
      Object.assign(clock, { width: w, height: h });
      for (const layout of ['floating', 'frame', 'phone'] as const) {
        const a = momentPlacement(layout, w, h).arrangement;
        const f = a.focus!;
        for (const badge of [false, true]) {
          const band = bandOf(a, badge, !!a.result);
          const sets: Record<string, CursorPoint[]> = {
            press: [{ x: Math.round(f.w / 2), y: 86, at: 0.4, act: 'click' }],
            select: [{ x: Math.round(f.w / 2), y: 86, at: 0.3, act: 'click' }, { x: 60, y: 148, at: 0.45, act: 'click' }],
            ticks: [{ x: 29, y: 78, at: 0.35, act: 'click' }, { x: 29, y: 108, at: 0.45, act: 'click' }],
          };
          for (const [set, pts] of Object.entries(sets)) {
            const name = `${layout} ${w}x${h} badge=${badge} ${set}`;
            clock.frame = 0;
            const props = (p: Props) => kids(hug(tree(p))).at(-1)!.props as Parameters<typeof MomentCursor>[0];
            const extra: Partial<Props> = badge ? { marker: 'badge', badgeSrc: 'b.png' } : {};
            const given = props(full(layout, { ...extra, cursor: { points: pts } }));
            expect(given.focus, name).toEqual({ x: f.x, y: band.top, w: f.w, h: band.h, slack: f.y + f.h / 2 - band.top });
            const ctx = { focus: given.focus, board: given.board, ...(given.result ? { result: given.result } : {}) };
            const deepest = Math.max(...pts.map((q) => q.y));
            const tops = Array.from({ length: 9 }, (_, i) => band.top + (i / 8) * (f.y + f.h / 2 - band.top));
            const inside = (q: { x: number; y: number }, at: string) => {
              for (const top of tops) {
                expect(f.x + q.x, `${name} ${at}`).toBeGreaterThanOrEqual(-1e-9);
                expect(f.x + q.x + CURSOR_SIZE, `${name} ${at}`).toBeLessThanOrEqual(a.board.w + 1e-9);
                expect(top + q.y, `${name} ${at} top ${top}`).toBeGreaterThanOrEqual(-1e-9);
                // the bottom edge holds at every top, except down to the deepest point (drawn content: trusted)
                if (q.y > deepest + 1e-9) expect(top + q.y + CURSOR_SIZE, `${name} ${at} top ${top}`).toBeLessThanOrEqual(a.board.h + 1e-9);
              }
            };
            for (let fr = 0; fr < 240; fr += 2) inside(cursorPose(pts, fr, 240, ctx), `@${fr}`);
            inside(cursorPose(pts, 0, 240, { ...ctx, still: true }), 'still');
            for (const st of cursorTimeline(pts, 240)) expect(cursorPose(pts, st.arrive, 240, ctx), `${name} arrive`).toMatchObject({ x: st.x, y: st.y });
            // the entry is outside the card's real box for every height the card can have (up to the band's)
            const [first] = cursorTimeline(pts, 240);
            const e = cursorPose(pts, first!.start, 240, ctx);
            expect(e.y >= band.h || e.x >= f.w || e.x <= -CURSOR_SIZE || e.y <= -CURSOR_SIZE, `${name} entry ${JSON.stringify(e)}`).toBe(true);
          }
        }
      }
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

  test('size: the sprite takes it, and stays inside the board at every frame, wherever the card holding the point sits', () => {
    for (const size of [16, 32, 40]) {
      for (let f = 0; f < 240; f += 3) {
        clock.frame = f;
        const pts: CursorPoint[] = [{ x: 330, y: 200, at: 0.35, act: 'click' }]; // the frame layout's lower-right corner
        const sprite = drawn(tree(full('frame', { cursor: { points: pts, src: 'cursor.png', size } })))[0]!;
        const s = style(sprite);
        const { focus: fr, board: b } = ctxOf('frame');
        expect(s).toMatchObject({ width: size, height: size });
        expect(style(kids(sprite)[0]!)).toMatchObject({ width: size, height: size });
        // a card holding a point at y 200 is ≥ 200 high (Task 9j J1: it may grow to the band): its top lies between the
        // band's top (a card as tall as the band) and where a 200 px card sits about its slot
        const slot = momentPlacement('frame', clock.width, clock.height).arrangement.focus!;
        for (const top of [fr.y, Math.min(slot.y + (slot.h - 200) / 2, fr.y + fr.h - 200)]) {
          expect(fr.x + (s.left as number), `size ${size} @${f}`).toBeGreaterThanOrEqual(0);
          expect(top + (s.top as number)).toBeGreaterThanOrEqual(0);
          expect(fr.x + (s.left as number) + size).toBeLessThanOrEqual(b.w + 1e-9);
          expect(top + (s.top as number) + size, `size ${size} @${f} top ${top}`).toBeLessThanOrEqual(b.h + 1e-9);
        }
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
        position: 'absolute', left: 40 - 8, top: 60 - 6 + e.translateY, opacity: e.opacity,
      });
    }
    expect(carried(0).s).toMatchObject({ opacity: 0, top: 60 - 6 + 24 });
    expect(carried(60).s).toMatchObject({ opacity: 1, top: 60 - 6 });
    for (const f of [down!.press!, up!.start + 5, up!.arrive, up!.press! - 1]) {
      const { s, sprite } = carried(f);
      expect(s, `@${f}`).toMatchObject({ left: (sprite.left as number) - 8, top: (sprite.top as number) - 6, opacity: 1 });
    }
    const drop = { left: 200 - 8, top: 70 - 6 };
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
    expect(carried(up!.arrive).s).toMatchObject({ left: c.x, top: c.y });
  });

  // Fix round 1 (review Important 1): the cursor learns the result card's extent only when MomentLayout draws one.
  test('the result card\'s horizontal extent reaches the cursor only when a result card is drawn', () => {
    clock.frame = 100;
    const props = (p: Props) => kids(hug(tree(p))).at(-1)!.props as Record<string, unknown>;
    const a = momentPlacement('floating', clock.width, clock.height).arrangement;
    expect(props(full('floating', { cursor: { points: CLICK } })).result).toEqual({ x: a.result!.x - a.focus!.x, w: a.result!.w });
    expect(props(full('floating', { result: undefined, cursor: { points: CLICK } }))).not.toHaveProperty('result');
    for (const layout of ['frame', 'phone'] as const) expect(props(full(layout, { cursor: { points: CLICK } })), layout).not.toHaveProperty('result');
  });

  // Task 9i R2: `cursor.rest` (card px) reaches MomentCursor as given; the sprite rests there on the last frame and on a
  // still; without it MomentCursor gets no `rest` prop at all.
  test('cursor.rest reaches the cursor; the sprite rests there (last frame and still); absent: no rest prop', () => {
    const props = (p: Props) => kids(hug(tree(p))).at(-1)!.props as Record<string, unknown>;
    const rest = { x: 199, y: 108 };
    for (const layout of ['floating', 'frame', 'phone'] as const) {
      clock.frame = 239;
      expect(props(full(layout, { cursor: { points: CLICK, rest } })).rest, layout).toEqual(rest);
      expect(props(full(layout, { cursor: { points: CLICK } })), layout).not.toHaveProperty('rest');
      const a = momentPlacement(layout, clock.width, clock.height).arrangement;
      // the rule's spot (w − 36, a row's centre + 10), clear of the floating result's span
      const spot = { x: a.focus!.w - 36, y: 108 };
      for (const still of [false, true]) {
        const [sprite] = drawn(tree(full(layout, { still, cursor: { points: CLICK, rest: spot } })));
        expect(style(sprite!), `${layout} still=${still}`).toMatchObject({ left: spot.x, top: spot.y });
      }
    }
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
      expect(ctx.focus.y + ctx.focus.slack + 70 + CURSOR.rest.y + CURSOR_SIZE).toBeLessThanOrEqual(ctx.board.h); // no mirror
      expect(style(sprite!)).toMatchObject({
        left: 200 + CURSOR.rest.x, top: 70 + CURSOR.rest.y, opacity: 1, transform: 'scale(1)',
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

  // Fix round 1 (spec §3.1 "enters from outside the card"): MomentLayout hands MomentCursor the focused card's size; Task
  // 9h: the slot's, the card's maximum, so it is outside the card's real box whatever its height.
  test('a control near the card\'s top-left: the cursor appears outside the card', () => {
    const pts: CursorPoint[] = [{ x: 40, y: 30, at: 0.35, act: 'click' }];
    const ctx = ctxOf('floating');
    let seen = false;
    for (let f = 0; f < 240 && !seen; f++) {
      clock.frame = f;
      const sprite = style(drawn(tree(full('floating', { cursor: { points: pts } })))[0]!);
      if ((sprite.opacity as number) === 0) continue;
      seen = true;
      const x = sprite.left as number, y = sprite.top as number;
      expect(x > ctx.focus.w || y > ctx.focus.h || x < 0 || y < 0, `@${f} (${x}, ${y})`).toBe(true);
    }
    expect(seen).toBe(true);
  });

  test('loop: the cursor fades out with the board', () => {
    clock.frame = 239;
    const root = tree(full('floating', { loop: true, cursor: { points: CLICK } }));
    expect(style(board(root)).opacity).toBe(0);
    expect(kids(hug(root)).at(-1)!.type).toBe(MomentCursor);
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
