import { describe, expect, test } from 'vitest';
import {
  CURSOR, CURSOR_SIZE, cursorCarry, cursorPhases, cursorPose, cursorTimeline, type CursorPoint,
} from '../../ionos/momentCursorMotion';

// Round 2 §3.1 (spec 2026-12-08): IONOS large draws ONE natural cursor from a few points in the focused card's board px.
// It enters from outside the card on a curve (the move curve, `Easing.bezier(0.45, 0, 0.55, 1)`, controller ruling
// 2026-12-08), overshoots ≤ 2 px and settles, hovers, presses, drags, then drifts off the control and rests. The motion
// is pure frame math; the composition never animates the cursor itself.
const D = 240;
const ctx = { focus: { x: 100, y: 80 }, board: { w: 540, h: 405 } };
const CLICK: CursorPoint[] = [{ x: 50, y: 60, at: 0.35, act: 'click' }];
const A = Math.round(0.35 * D); // 84
const pose = (pts: readonly CursorPoint[], f: number, c: Parameters<typeof cursorPose>[3] = ctx) => cursorPose(pts, f, D, c);
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
/** Signed distance of `p` past `to` along the straight line from → to. */
const past = (p: { x: number; y: number }, from: { x: number; y: number }, to: { x: number; y: number }) => {
  const d = dist(from, to);
  return ((p.x - to.x) * (to.x - from.x) + (p.y - to.y) * (to.y - from.y)) / d;
};
/** Distance of `p` from the infinite line through a and b. */
const offLine = (p: { x: number; y: number }, a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.abs((b.x - a.x) * (a.y - p.y) - (a.x - p.x) * (b.y - a.y)) / dist(a, b);

describe('the contract', () => {
  test('CURSOR holds the brief\'s values verbatim; the default sprite is 24 board px', () => {
    expect(CURSOR).toEqual({
      entry: { x: 140, y: 110 }, bow: 0.12, overshoot: 2, hoverFrames: 6, pressDown: 4, pressUp: 7, pressScale: 0.86,
      heldScale: 0.9, travelFrames: 20, minTravelFrames: 8, fadeIn: 6, rest: { x: 26, y: 18 }, restFrames: 10, carryFade: 4,
    });
    expect(CURSOR_SIZE).toBe(24);
  });
});

describe('cursorPose', () => {
  test('enters from the lower right, invisible before its travel', () => {
    expect(pose(CLICK, 0).opacity).toBe(0);
    const start = A - CURSOR.travelFrames; // 64
    const p = pose(CLICK, start);
    expect(p.x).toBeCloseTo(50 + CURSOR.entry.x, 6);
    expect(p.y).toBeCloseTo(60 + CURSOR.entry.y, 6);
    expect(p.opacity).toBe(0);
    expect(pose(CLICK, start + CURSOR.fadeIn).opacity).toBe(1);
    // fading in, never back
    let last = 0;
    for (let f = 0; f <= start + CURSOR.fadeIn; f += 0.5) {
      const o = pose(CLICK, f).opacity;
      expect(o).toBeGreaterThanOrEqual(last);
      last = o;
    }
  });

  test('arrives at the point on its frame and overshoots ≤ 2 px', () => {
    const at = pose(CLICK, A);
    expect(dist(at, { x: 50, y: 60 })).toBeLessThanOrEqual(2);
    const entry = { x: 50 + CURSOR.entry.x, y: 60 + CURSOR.entry.y };
    let most = -Infinity;
    for (let f = A - CURSOR.travelFrames; f <= A + CURSOR.hoverFrames; f += 0.05) most = Math.max(most, past(pose(CLICK, f), entry, { x: 50, y: 60 }));
    expect(most).toBeLessThanOrEqual(CURSOR.overshoot + 0.01);
    expect(most, 'the tip passes the point before it settles').toBeGreaterThan(0.5);
    // settled: on the point through the hover
    for (let f = A; f <= A + CURSOR.hoverFrames; f++) expect(dist(pose(CLICK, f), { x: 50, y: 60 }), `@${f}`).toBeLessThan(1e-9);
  });

  test('travels on a curve', () => {
    const entry = { x: 50 + CURSOR.entry.x, y: 60 + CURSOR.entry.y };
    const mid = pose(CLICK, A - CURSOR.travelFrames / 2); // the travel's time midpoint
    expect(offLine(mid, entry, { x: 50, y: 60 })).toBeGreaterThanOrEqual(0.05 * dist(entry, { x: 50, y: 60 }));
    // the bow is toward the entry side (below the chord): the path first moves left, then rises into the point
    const chordY = entry.y + ((mid.x - entry.x) * (60 - entry.y)) / (50 - entry.x);
    expect(mid.y).toBeGreaterThan(chordY);
  });

  test('presses after a hover', () => {
    const press = A + CURSOR.hoverFrames; // the press's first frame
    const ph = (f: number) => cursorPhases(CLICK, f, D)[0]!;
    for (let f = 0; f <= press; f++) expect(ph(f).press, `@${f}`).toBe(0);
    expect(ph(press + CURSOR.pressDown).press).toBe(1);
    expect(ph(press + CURSOR.pressDown + CURSOR.pressUp).press).toBe(0);
    for (let f = press; f <= press + CURSOR.pressDown; f++) expect(ph(f).press).toBeGreaterThanOrEqual(ph(f - 1).press);
    expect(pose(CLICK, press + CURSOR.pressDown).scale).toBeCloseTo(CURSOR.pressScale, 9);
    for (let f = 0; f < 240; f += 0.25) expect(pose(CLICK, f).scale).toBeGreaterThanOrEqual(CURSOR.pressScale - 1e-9);
    expect(pose(CLICK, press + CURSOR.pressDown + CURSOR.pressUp).scale).toBe(1);
    expect(ph(press - 1).done).toBe(false);
    expect(ph(press).done).toBe(true);
    // hover: 0 far away, 1 while the tip rests on the point
    expect(ph(A - CURSOR.travelFrames).hover).toBe(0);
    for (let f = A; f <= press + CURSOR.pressDown + CURSOR.pressUp; f++) expect(ph(f).hover, `@${f}`).toBe(1);
  });

  test('drag holds the pressed scale', () => {
    const DRAG: CursorPoint[] = [{ x: 40, y: 60, at: 0.3, act: 'down' }, { x: 200, y: 70, at: 0.45, act: 'up' }];
    const [down, up] = cursorTimeline(DRAG, D);
    const downEnd = down!.press! + CURSOR.pressDown + CURSOR.pressUp;
    expect(up!.start).toBe(downEnd);
    for (let f = up!.start; f <= up!.arrive; f++) expect(pose(DRAG, f).scale, `@${f}`).toBe(CURSOR.heldScale);
    // into the drag: 1 → pressScale → heldScale; out of it: heldScale → pressScale → 1
    expect(pose(DRAG, down!.press! - 1).scale).toBe(1);
    expect(pose(DRAG, down!.press! + CURSOR.pressDown).scale).toBeCloseTo(CURSOR.pressScale, 9);
    expect(pose(DRAG, up!.press!).scale).toBe(CURSOR.heldScale);
    expect(pose(DRAG, up!.press! + CURSOR.pressDown).scale).toBeCloseTo(CURSOR.pressScale, 9);
    expect(pose(DRAG, up!.press! + CURSOR.pressDown + CURSOR.pressUp).scale).toBe(1);
    const ph = (f: number) => cursorPhases(DRAG, f, D);
    expect(ph(up!.press! - 1)[1]!.done).toBe(false);
    for (let f = up!.press!; f < D; f++) expect(ph(f)[1]!.done).toBe(true);
    expect(ph(down!.press!)[0]!.done).toBe(true);
  });

  test('rests off the control', () => {
    const end = A + CURSOR.hoverFrames + CURSOR.pressDown + CURSOR.pressUp; // the last press ends
    const rest = { x: 50 + CURSOR.rest.x, y: 60 + CURSOR.rest.y };
    for (const f of [end + CURSOR.restFrames, end + CURSOR.restFrames + 1, 200, 239]) {
      const p = pose(CLICK, f);
      expect(Math.abs(p.x - rest.x), `@${f}`).toBeLessThanOrEqual(0.5);
      expect(Math.abs(p.y - rest.y), `@${f}`).toBeLessThanOrEqual(0.5);
      expect(p).toMatchObject({ opacity: 1, scale: 1 });
      expect(cursorPhases(CLICK, f, D)[0]).toEqual({ hover: 0, press: 0, done: true });
    }
    // still on the control until the press ends, then drifting
    expect(dist(pose(CLICK, end), { x: 50, y: 60 })).toBeLessThan(1e-9);
    expect(dist(pose(CLICK, end + CURSOR.restFrames / 2), { x: 50, y: 60 })).toBeGreaterThan(1);
  });

  test('sorted and never teleports', () => {
    const cases: CursorPoint[][] = [
      [{ x: 200, y: 60, at: 0.41, act: 'click' }, { x: 50, y: 60, at: 0.40 }], // out of order, one frame apart
      [{ x: 40, y: 40, at: 0.4, act: 'click' }, { x: 160, y: 90, at: 0.401, act: 'click' }, { x: 60, y: 110, at: 0.402 }],
      [{ x: 30, y: 50, at: 0.3, act: 'down' }, { x: 250, y: 100, at: 0.3, act: 'up' }],
      [{ x: 40, y: 40, at: 0.4 }, { x: 52, y: 40, at: 0.4, act: 'click' }], // a short hop
      [{ x: 60, y: 60, at: 0, act: 'click' }], // arrives at frame 0
    ];
    for (const pts of cases) {
      const stops = cursorTimeline(pts, D);
      const sorted = [...pts].sort((a, b) => a.at - b.at);
      expect(stops.map((s) => [s.x, s.y])).toEqual(sorted.map((p) => [p.x, p.y]));
      for (let k = 0; k < stops.length; k++) {
        const s = stops[k]!;
        expect(s.arrive - s.start, JSON.stringify(pts)).toBeGreaterThanOrEqual(CURSOR.minTravelFrames);
        expect(s.start).toBeGreaterThanOrEqual(k === 0 ? 0 : stops[k - 1]!.free);
        // the pose is on its point when the travel ends, and on the previous one when it starts
        expect(dist(pose(pts, s.arrive), s)).toBeLessThan(1e-9);
        if (k > 0) expect(dist(pose(pts, s.start), stops[k - 1]!)).toBeLessThan(1e-9);
      }
      for (let f = 1; f < D; f++) {
        const k = stops.findIndex((s) => f > s.start && f - 1 < s.arrive);
        const step = dist(pose(pts, f), pose(pts, f - 1));
        if (k < 0) continue;
        const from = k === 0 ? { x: stops[0]!.x + CURSOR.entry.x, y: stops[0]!.y + CURSOR.entry.y } : stops[k - 1]!;
        expect(step, `${JSON.stringify(pts)} @${f}`).toBeLessThanOrEqual(dist(from, stops[k]!) / 4);
      }
    }
  });

  test('near the right edge enters from the lower left', () => {
    const tip = (p: { x: number; y: number }, c: typeof ctx) => ({ x: c.focus.x + p.x, y: c.focus.y + p.y });
    const pt: CursorPoint[] = [{ x: 300, y: 60, at: 0.35, act: 'click' }];
    expect(ctx.focus.x + 300 + CURSOR.entry.x).toBeGreaterThan(ctx.board.w - 20);
    const start = pose(pt, A - CURSOR.travelFrames);
    expect(start.x).toBeCloseTo(300 - CURSOR.entry.x, 6);
    expect(start.y).toBeCloseTo(60 + CURSOR.entry.y, 6);
    // the sprite box (tip + size) stays inside the board at every frame, for points up to the edge
    const edge: [CursorPoint[], typeof ctx][] = [
      [pt, ctx],
      [[{ x: 410, y: 290, at: 0.35, act: 'click' }], ctx], // the board's lower-right corner
      [[{ x: 380, y: 40, at: 0.2 }, { x: 412, y: 280, at: 0.5, act: 'click' }], ctx],
      [[{ x: 250, y: 150, at: 0.3, act: 'click' }], { focus: { x: 247, y: 64 }, board: { w: 618, h: 285 } }], // frame/board
    ];
    for (const [pts, c] of edge) {
      for (let f = 0; f < D; f += 0.5) {
        const t = tip(cursorPose(pts, f, D, c), c);
        expect(t.x, `${JSON.stringify(pts)} @${f}`).toBeGreaterThanOrEqual(0);
        expect(t.y).toBeGreaterThanOrEqual(0);
        expect(t.x + CURSOR_SIZE).toBeLessThanOrEqual(c.board.w + 1e-9);
        expect(t.y + CURSOR_SIZE).toBeLessThanOrEqual(c.board.h + 1e-9);
      }
    }
    // it rests off the control on the inner side
    const corner = cursorPose([{ x: 410, y: 290, at: 0.35, act: 'click' }], 239, D, ctx);
    expect(corner.x).toBeCloseTo(410 - CURSOR.rest.x, 6);
    expect(corner.y).toBeCloseTo(290 - CURSOR.rest.y, 6);
  });

  test('still = rest pose, all done', () => {
    const DRAG: CursorPoint[] = [{ x: 40, y: 60, at: 0.3, act: 'down' }, { x: 200, y: 70, at: 0.45, act: 'up' }];
    for (const pts of [CLICK, DRAG, [{ x: 20, y: 30, at: 0.2 }, ...CLICK]]) {
      const last = [...pts].sort((a, b) => a.at - b.at).at(-1)!;
      for (const f of [0, 50, 239]) {
        expect(cursorPose(pts, f, D, { ...ctx, still: true }), `@${f}`).toEqual({
          x: last.x + CURSOR.rest.x, y: last.y + CURSOR.rest.y, scale: 1, opacity: 1,
        });
        expect(cursorPhases(pts, f, D, true)).toEqual(pts.map(() => ({ hover: 0, press: 0, done: true })));
      }
      // the still is the animated render's end frame
      expect(cursorPose(pts, 239, D, ctx)).toEqual(cursorPose(pts, 0, D, { ...ctx, still: true }));
      expect(cursorPhases(pts, 239, D)).toEqual(cursorPhases(pts, 0, D, true));
    }
  });

  test('no points: nothing to draw', () => {
    expect(cursorPose([], 100, D, ctx).opacity).toBe(0);
    expect(cursorPhases([], 100, D)).toEqual([]);
  });
});

describe('cursorPhases', () => {
  test('phases follow the caller\'s order, not the sorted one', () => {
    const pts: CursorPoint[] = [{ x: 200, y: 60, at: 0.5, act: 'click' }, { x: 50, y: 60, at: 0.2 }];
    const [first, second] = cursorTimeline(pts, D);
    const at = (f: number) => cursorPhases(pts, f, D);
    expect(at(first!.arrive)[1]!.hover).toBe(1); // the earlier point is the caller's second
    expect(at(first!.arrive)[0]!.hover).toBe(0);
    expect(at(second!.press!)[0]!.done).toBe(true);
  });

  test('a point without an action: hovered while the tip passes, done once reached, never pressed', () => {
    const pts: CursorPoint[] = [{ x: 50, y: 60, at: 0.2 }, { x: 200, y: 60, at: 0.5, act: 'click' }];
    const [over, click] = cursorTimeline(pts, D);
    expect(over!.press).toBeNull();
    const ph = (f: number) => cursorPhases(pts, f, D)[0]!;
    expect(ph(over!.arrive).hover).toBe(1);
    expect(ph(over!.arrive - 1).done).toBe(false);
    expect(ph(over!.arrive).done).toBe(true);
    expect(ph(click!.arrive).hover).toBe(0);
    for (let f = 0; f < D; f++) expect(ph(f).press).toBe(0);
  });

  test('every value stays in range', () => {
    const pts: CursorPoint[] = [{ x: 40, y: 60, at: 0.3, act: 'down' }, { x: 120, y: 30, at: 0.35 }, { x: 200, y: 70, at: 0.45, act: 'up' }];
    for (let f = -5; f < D + 5; f += 0.25) {
      for (const p of cursorPhases(pts, f, D)) {
        expect(p.hover).toBeGreaterThanOrEqual(0); expect(p.hover).toBeLessThanOrEqual(1);
        expect(p.press).toBeGreaterThanOrEqual(0); expect(p.press).toBeLessThanOrEqual(1);
      }
      const o = pose(pts, f).opacity;
      expect(o).toBeGreaterThanOrEqual(0); expect(o).toBeLessThanOrEqual(1);
    }
  });
});

describe('cursorCarry', () => {
  const DRAG: CursorPoint[] = [{ x: 40, y: 60, at: 0.3, act: 'down' }, { x: 200, y: 70, at: 0.45, act: 'up' }];
  const [down, up] = cursorTimeline(DRAG, D);

  test('waits at the down point, follows the tip while held, fades after the drop', () => {
    for (const f of [0, 30, down!.press! - 1]) expect(cursorCarry(DRAG, f, D, ctx), `@${f}`).toEqual({ x: 32, y: 54, opacity: 1 });
    for (let f = down!.press!; f < up!.press!; f++) {
      const p = pose(DRAG, f);
      expect(cursorCarry(DRAG, f, D, ctx), `@${f}`).toEqual({ x: p.x - 8, y: p.y - 6, opacity: 1 });
    }
    const drop = { x: 192, y: 64 };
    expect(cursorCarry(DRAG, up!.press!, D, ctx)).toEqual({ ...drop, opacity: 1 });
    let last = 1;
    for (let f = up!.press!; f <= up!.press! + CURSOR.carryFade; f++) {
      const c = cursorCarry(DRAG, f, D, ctx)!;
      expect(c).toMatchObject(drop);
      expect(c.opacity).toBeLessThanOrEqual(last);
      last = c.opacity;
    }
    expect(cursorCarry(DRAG, up!.press! + CURSOR.carryFade, D, ctx)!.opacity).toBe(0);
    expect(cursorCarry(DRAG, 239, D, ctx)!.opacity).toBe(0);
    expect(cursorCarry(DRAG, 10, D, { ...ctx, still: true })).toEqual({ ...drop, opacity: 0 });
  });

  test('nothing to carry without a down point', () => {
    expect(cursorCarry(CLICK, 100, D, ctx)).toBeNull();
  });
});
