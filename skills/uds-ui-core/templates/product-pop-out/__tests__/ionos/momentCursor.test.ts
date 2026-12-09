import { describe, expect, test } from 'vitest';
import {
  CURSOR, CURSOR_SIZE, cursorCarry, cursorPhases, cursorPose, cursorTimeline, type CursorPhase, type CursorPoint,
  type CursorStop,
} from '../../ionos/momentCursorMotion';
import { MOMENT_REST_FROM, MOMENT_TIMING } from '../../ionos/MomentLayout';
import { MOMENT_ARRANGEMENTS, MOMENT_FAMILIES } from '../../ionos/momentGeometry';
import { INTERACTION_METRICS as M } from '../../ionos/interactions';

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
/** A phase without `since` (which counts clip frames, so the last frame and a still differ there by design). */
const settled = (phases: readonly CursorPhase[]) => phases.map(({ since: _since, ...rest }) => rest);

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

  // Fix wave W1: the knob (or a carried chip) follows `travel` along the straight chord, so the tip must too while a
  // `down` is held: no bow, no overshoot, the same easing. The frame-layout card's slider (fourThree board).
  test('a held drag travels straight: the tip stays on a 160 px track; a click keeps its bow and overshoot', () => {
    const frame = { focus: { x: 160, y: 144, w: 335, h: 206 }, board: { w: 540, h: 405 } };
    const DOWN = { x: 60, y: 82 }, UP = { x: 220, y: 82 };
    const SLIDER: CursorPoint[] = [{ ...DOWN, at: 0.3, act: 'down' }, { ...UP, at: 0.5, act: 'up' }];
    const [, up] = cursorTimeline(SLIDER, D);
    let moved = 0;
    for (let f = up!.start; f <= up!.arrive; f += 0.05) {
      const p = cursorPose(SLIDER, f, D, frame);
      expect(Math.abs(p.y - DOWN.y), `@${f}`).toBeLessThanOrEqual(0.5);
      // never past the up point (no overshoot), and exactly where the knob is: the chord at the up point's travel
      expect(p.x, `@${f}`).toBeLessThanOrEqual(UP.x + 1e-9);
      const travel = cursorPhases(SLIDER, f, D)[1]!.travel;
      expect(Math.abs(p.x - (DOWN.x + travel * (UP.x - DOWN.x))), `@${f}`).toBeLessThan(1e-9);
      moved = Math.max(moved, p.x - DOWN.x);
    }
    expect(moved).toBeCloseTo(UP.x - DOWN.x, 9);
    // a click after the drag (not held): bowed and overshooting as before
    const THEN: CursorPoint[] = [...SLIDER, { x: 120, y: 140, at: 0.62, act: 'click' }];
    const [, u, c] = cursorTimeline(THEN, D);
    const mid = cursorPose(THEN, (c!.start + c!.arrive) / 2, D, frame);
    expect(offLine(mid, u!, c!)).toBeGreaterThanOrEqual(0.05 * dist(u!, c!));
    let most = -Infinity;
    for (let f = c!.start; f <= c!.arrive; f += 0.05) most = Math.max(most, past(cursorPose(THEN, f, D, frame), u!, c!));
    expect(most).toBeGreaterThan(0.5);
  });

  test('rests off the control', () => {
    const end = A + CURSOR.hoverFrames + CURSOR.pressDown + CURSOR.pressUp; // the last press ends
    const rest = { x: 50 + CURSOR.rest.x, y: 60 + CURSOR.rest.y };
    for (const f of [end + CURSOR.restFrames, end + CURSOR.restFrames + 1, 200, 239]) {
      const p = pose(CLICK, f);
      expect(Math.abs(p.x - rest.x), `@${f}`).toBeLessThanOrEqual(0.5);
      expect(Math.abs(p.y - rest.y), `@${f}`).toBeLessThanOrEqual(0.5);
      expect(p).toMatchObject({ opacity: 1, scale: 1 });
      expect(cursorPhases(CLICK, f, D)[0]).toMatchObject({ hover: 0, press: 0, done: true, travel: 1 });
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
      [{ x: 60, y: 60, at: 0, act: 'click' }], // asks for frame 0 (arrives once the card has landed)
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
        expect(cursorPhases(pts, f, D, true)).toEqual(pts.map(() => ({ hover: 0, press: 0, done: true, travel: 1, since: D })));
      }
      // the still is the animated render's end frame
      expect(cursorPose(pts, 239, D, ctx)).toEqual(cursorPose(pts, 0, D, { ...ctx, still: true }));
      expect(settled(cursorPhases(pts, 239, D))).toEqual(settled(cursorPhases(pts, 0, D, true)));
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
        expect(p.travel).toBeGreaterThanOrEqual(0); expect(p.travel).toBeLessThanOrEqual(1);
        expect(p.since).toBeGreaterThanOrEqual(0);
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
    // before the card has landed MomentLayout multiplies the card's entrance in (momentLayoutCursor.test.ts)
    for (const f of [60, 70, down!.press! - 1]) expect(cursorCarry(DRAG, f, D, ctx), `@${f}`).toEqual({ x: 32, y: 54, opacity: 1 });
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

  // Fix round 1 (Minor 3): before pickup and after the drop the carry takes the tip's clamp, so it never jumps on the
  // press frame when the down or up point sits inside the clamp margin (the sprite's 24 px at the board's edge).
  test('the same clamp as the tip: no jump at pickup or drop near the board edge', () => {
    const EDGE: CursorPoint[] = [{ x: 430, y: 60, at: 0.3, act: 'down' }, { x: 200, y: 310, at: 0.45, act: 'up' }];
    expect(ctx.focus.x + 430 + CURSOR_SIZE).toBeGreaterThan(ctx.board.w); // the tip is clamped there
    expect(ctx.focus.y + 310 + CURSOR_SIZE).toBeGreaterThan(ctx.board.h);
    const [dn, u] = cursorTimeline(EDGE, D);
    const tipPlus = (f: number) => { const p = pose(EDGE, f); return { x: p.x - 8, y: p.y - 6 }; };
    for (const f of [dn!.press! - 1, dn!.press!, dn!.press! + 1]) {
      expect(cursorCarry(EDGE, f, D, ctx), `@${f}`).toEqual({ ...tipPlus(dn!.press!), opacity: 1 });
    }
    expect(cursorCarry(EDGE, u!.press! - 1, D, ctx)).toEqual({ ...tipPlus(u!.press! - 1), opacity: 1 });
    expect(cursorCarry(EDGE, u!.press!, D, ctx)).toMatchObject(tipPlus(u!.press! - 1));
    expect(cursorCarry(EDGE, 0, D, { ...ctx, still: true })).toMatchObject(tipPlus(u!.press! - 1));
  });
});

// Fix round 1 (controller ruling, spec §3.1 "enters from outside the card"): given the focused card's size, the entry
// is pushed along the entry direction until it is ≥ 24 board px past the card's edge (still mirrored near the board's
// right edge, still clamped to the board).
describe('enters from outside the card', () => {
  const card = { focus: { x: 100, y: 80, w: 300, h: 150 }, board: { w: 540, h: 405 } };
  const inCard = (p: { x: number; y: number }, c: typeof card) => p.x >= 0 && p.x <= c.focus.w && p.y >= 0 && p.y <= c.focus.h;
  const clear = (p: { x: number; y: number }, c: typeof card) =>
    p.x >= c.focus.w + 24 - 1e-9 || p.x <= -24 + 1e-9 || p.y >= c.focus.h + 24 - 1e-9 || p.y <= -24 + 1e-9;
  const firstVisible = (pts: readonly CursorPoint[], c: typeof card) => {
    for (let f = 0; f < D; f++) { const p = cursorPose(pts, f, D, c); if (p.opacity > 0) return p; }
    throw new Error('never visible');
  };

  test('a point at (40,30) on a 300×150 card enters from outside the card box at its first visible frame', () => {
    const pts: CursorPoint[] = [{ x: 40, y: 30, at: 0.35, act: 'click' }];
    expect(inCard({ x: 40 + CURSOR.entry.x, y: 30 + CURSOR.entry.y }, card)).toBe(true); // the plain entry would be inside
    const [s] = cursorTimeline(pts, D);
    const entry = cursorPose(pts, s!.start, D, card);
    expect(clear(entry, card), JSON.stringify(entry)).toBe(true);
    // along the entry direction: still to the lower right of the point, on its line
    expect((entry.x - 40) / (entry.y - 30)).toBeCloseTo(CURSOR.entry.x / CURSOR.entry.y, 9);
    expect(inCard(firstVisible(pts, card), card)).toBe(false);
  });

  test('mirrored near the right edge, clamped to the board, the sprite always inside it', () => {
    const cases: [CursorPoint[], typeof card][] = [
      [[{ x: 290, y: 30, at: 0.35, act: 'click' }], card], // lower left
      [[{ x: 30, y: 20, at: 0.35, act: 'click' }], { focus: { x: 247, y: 40, w: 335, h: 206 }, board: { w: 618, h: 285 } }], // little room below
    ];
    for (const [pts, c] of cases) {
      const [s] = cursorTimeline(pts, D);
      const entry = cursorPose(pts, s!.start, D, c);
      expect(inCard(entry, c), JSON.stringify(entry)).toBe(false);
      expect(inCard(firstVisible(pts, c), c)).toBe(false);
      for (let f = 0; f < D; f++) {
        const p = cursorPose(pts, f, D, c);
        expect(c.focus.x + p.x).toBeGreaterThanOrEqual(0);
        expect(c.focus.y + p.y).toBeGreaterThanOrEqual(0);
        expect(c.focus.x + p.x + CURSOR_SIZE).toBeLessThanOrEqual(c.board.w + 1e-9);
        expect(c.focus.y + p.y + CURSOR_SIZE).toBeLessThanOrEqual(c.board.h + 1e-9);
      }
    }
    const [left] = cursorTimeline(cases[0]![0], D);
    expect(cursorPose(cases[0]![0], left!.start, D, card).x).toBeLessThan(290); // from the lower left
  });

  test('a point already clear of the card keeps the plain entry', () => {
    const pts: CursorPoint[] = [{ x: 220, y: 120, at: 0.35, act: 'click' }];
    const [s] = cursorTimeline(pts, D);
    expect(cursorPose(pts, s!.start, D, card)).toMatchObject({ x: 220 + CURSOR.entry.x, y: 120 + CURSOR.entry.y });
  });
});

// Fix (controller ruling 2026-12-08, Task 1 concern 3): arrivals are fitted into the clip. When the rest drift would end
// after the Hold (MomentLayout's MOMENT_REST_FROM, 70 %), the arrivals compress proportionally so it ends by the Hold,
// every travel still ≥ minTravelFrames; else by the last frame; and when not even that fits, the whole cursor plays
// faster. No press, `done` or rest ever falls after the clip's last frame.
describe('fitted into the clip', () => {
  /** The frame the rest drift ends. */
  const endOf = (stops: readonly CursorStop[]) => {
    const l = stops.at(-1)!;
    return (l.press === null ? l.arrive + CURSOR.hoverFrames : l.free) + CURSOR.restFrames;
  };
  /** Each point's deepest press over the clip's frames, and the frame it happens on. */
  const deepest = (pts: readonly CursorPoint[], d: number) => pts.map((_, i) => {
    let best = { press: 0, frame: -1 };
    for (let f = 0; f < d; f++) {
      const press = cursorPhases(pts, f, d)[i]!.press;
      if (press > best.press) best = { press, frame: f };
    }
    return best;
  });
  /** The fewest frames one click needs: the shortest travel, the hover, the press, the rest drift (35). */
  const ONE = CURSOR.minTravelFrames + CURSOR.hoverFrames + CURSOR.pressDown + CURSOR.pressUp;
  /** The earliest first arrival that keeps the card's landing (fix round 1): the focus entrance's end, ≥ one travel. */
  const LANDED = (d: number) => Math.max(Math.ceil(MOMENT_TIMING.focus[1] * d), CURSOR.minTravelFrames);
  const still = (pts: readonly CursorPoint[], d: number) => cursorPose(pts, 0, d, { ...ctx, still: true });
  /** Every one-frame step inside a travel is at most a quarter of its distance. */
  const noTeleport = (pts: readonly CursorPoint[], d: number) => {
    const stops = cursorTimeline(pts, d);
    for (let k = 0; k < stops.length; k++) {
      const s = stops[k]!;
      const from = k === 0 ? cursorPose(pts, s.start, d, ctx) : stops[k - 1]!;
      for (let f = Math.ceil(s.start) + 1; f <= s.arrive; f++) {
        expect(dist(cursorPose(pts, f, d, ctx), cursorPose(pts, f - 1, d, ctx)), `D=${d} @${f}`).toBeLessThanOrEqual(dist(from, s) / 4 + 1e-9);
      }
    }
  };

  test('a single click at 0.95 presses and rests before the last frame, by the Hold when the travel fits', () => {
    const pts: CursorPoint[] = [{ x: 50, y: 60, at: 0.95, act: 'click' }];
    const earliest = ONE + CURSOR.restFrames;
    for (const d of [30, 45, 60, 90, 150, 240, 300, 450]) {
      const stops = cursorTimeline(pts, d);
      // in clip frames unless the clip is shorter than one click (D = 30: the cursor plays faster)
      if (earliest <= d - 1) expect(endOf(stops), `D=${d}`).toBeLessThanOrEqual(d - 1);
      const [press] = deepest(pts, d);
      expect(press!.press, `D=${d}: the press happens inside the clip`).toBeGreaterThan(0.5);
      if (earliest <= d - 1) expect(press!.press).toBe(1);
      expect(press!.frame).toBeLessThan(d - 1);
      expect(cursorPose(pts, d - 1, d, ctx), `D=${d}`).toEqual(still(pts, d));
      expect(settled(cursorPhases(pts, d - 1, d))).toEqual(settled(cursorPhases(pts, 0, d, true)));
      if (LANDED(d) + ONE - CURSOR.minTravelFrames + CURSOR.restFrames <= MOMENT_REST_FROM * d) {
        const hold = MOMENT_REST_FROM * d;
        expect(stops[0]!.arrive - stops[0]!.start, `D=${d}`).toBeGreaterThanOrEqual(CURSOR.minTravelFrames);
        expect(endOf(stops), `D=${d}: rests by the Hold`).toBeLessThanOrEqual(hold);
        expect(endOf(stops), `D=${d}: compressed no more than it needs`).toBeGreaterThan(hold - 1);
        expect(cursorPose(pts, hold, d, ctx)).toEqual(still(pts, d));
      }
    }
    // D = 240: arrives at 141 (0.5875), presses 147–158, rests at 168 = 0.7·D
    expect(cursorTimeline(pts, D)[0]).toMatchObject({ arrive: 141, press: 147, free: 158 });
  });

  test('three points at 0.6/0.8/0.95 all press inside the clip, each travel ≥ 8 frames', () => {
    const pts: CursorPoint[] = [0.6, 0.8, 0.95].map((at, k) => ({ x: 40 + 90 * k, y: 60 + 20 * k, at, act: 'click' as const }));
    for (const d of [90, 150, 240, 300]) {
      const stops = cursorTimeline(pts, d);
      for (const [k, s] of stops.entries()) {
        expect(s.arrive - s.start, `D=${d} #${k}`).toBeGreaterThanOrEqual(CURSOR.minTravelFrames);
        expect(s.free, `D=${d} #${k}`).toBeLessThan(d - 1);
        if (k > 0) expect(s.arrive).toBeGreaterThan(stops[k - 1]!.arrive);
      }
      const earliest = LANDED(d) - CURSOR.minTravelFrames + 3 * ONE + CURSOR.restFrames; // from the card's landing
      expect(endOf(stops), `D=${d}`).toBeLessThanOrEqual(earliest <= MOMENT_REST_FROM * d ? MOMENT_REST_FROM * d : d - 1);
      for (const [i, p] of deepest(pts, d).entries()) expect(p, `D=${d} point ${i}`).toMatchObject({ press: 1 });
      for (let i = 0; i < 3; i++) {
        const first = Array.from({ length: d }, (_, f) => f).find((f) => cursorPhases(pts, f, d)[i]!.done);
        expect(first, `D=${d} point ${i} done inside the clip`).toBeDefined();
      }
      expect(cursorPose(pts, d - 1, d, ctx)).toEqual(still(pts, d));
      noTeleport(pts, d);
    }
  });

  test('too many points for the clip: the whole cursor plays faster and still rests on the last frame', () => {
    const pts: CursorPoint[] = Array.from({ length: 6 }, (_, k) => ({ x: 30 + 50 * k, y: 40 + 15 * k, at: 0.3 + 0.1 * k, act: 'click' as const }));
    for (const d of [1, 30, 60, 90]) {
      const stops = cursorTimeline(pts, d);
      for (const s of stops) expect(s.free, `D=${d}`).toBeLessThanOrEqual(Math.max(0, d - 1) + 1e-9);
      for (const [i, p] of deepest(pts, d).entries()) if (d >= 30) expect(p.press, `D=${d} point ${i}`).toBeGreaterThan(0.5);
      expect(cursorPose(pts, d - 1, d, ctx), `D=${d}`).toEqual(still(pts, d));
      expect(settled(cursorPhases(pts, d - 1, d))).toEqual(settled(cursorPhases(pts, 0, d, true)));
      for (let f = 0; f < d; f += 0.5) {
        const p = cursorPose(pts, f, d, ctx);
        for (const v of [p.x, p.y, p.scale, p.opacity]) expect(Number.isFinite(v), `D=${d} @${f}`).toBe(true);
      }
    }
  });

  test('any clip: the last frame is the still', () => {
    const sets: CursorPoint[][] = [
      CLICK,
      [{ x: 50, y: 60, at: 1, act: 'click' }],
      [{ x: 40, y: 60, at: 0.6, act: 'down' }, { x: 200, y: 70, at: 0.9, act: 'up' }],
      [{ x: 40, y: 60, at: 0.9 }, { x: 120, y: 80, at: 0.2, act: 'click' }, { x: 200, y: 70, at: 0.99 }],
    ];
    for (const pts of sets) {
      for (const d of [1, 2, 30, 45, 60, 90, 120, 150, 240, 300, 450]) {
        expect(cursorPose(pts, d - 1, d, ctx), `${JSON.stringify(pts)} D=${d}`).toEqual(still(pts, d));
        expect(settled(cursorPhases(pts, d - 1, d)), `${JSON.stringify(pts)} D=${d}`).toEqual(settled(cursorPhases(pts, 0, d, true)));
        const c = cursorCarry(pts, d - 1, d, ctx);
        if (c) expect(c).toEqual(cursorCarry(pts, 0, d, { ...ctx, still: true }));
      }
    }
  });
});

// Fix round 1 (controller ruling, Minor 1): no arrival comes before the focused card has landed (MomentLayout's focus
// entrance ends at 25 % of the clip), whether the caller asked for it or the compression would pull it there.
describe('arrivals wait for the card to land', () => {
  test('a point at 0.2 plus a click at 0.95 keeps the first arrival ≥ 0.25·D (D = 240)', () => {
    const pts: CursorPoint[] = [{ x: 40, y: 40, at: 0.2 }, { x: 200, y: 80, at: 0.95, act: 'click' }];
    const [first, click] = cursorTimeline(pts, D);
    expect(first!.arrive).toBeGreaterThanOrEqual(MOMENT_TIMING.focus[1] * D);
    expect(first!.arrive).toBe(Math.ceil(MOMENT_TIMING.focus[1] * D)); // 60
    expect(click!.free + CURSOR.restFrames).toBeLessThanOrEqual(MOMENT_REST_FROM * D); // still rests by the Hold
    expect(click!.arrive - click!.start).toBeGreaterThanOrEqual(CURSOR.minTravelFrames);
  });

  test('every arrival, asked or compressed, is at or after the landing whenever the clip allows', () => {
    const sets: CursorPoint[][] = [
      [{ x: 40, y: 40, at: 0, act: 'click' }],
      [{ x: 40, y: 40, at: 0.1 }, { x: 120, y: 60, at: 0.12, act: 'click' }],
      [0.6, 0.8, 0.95].map((at, k) => ({ x: 40 + 90 * k, y: 60, at, act: 'click' as const })),
    ];
    for (const pts of sets) {
      for (const d of [150, 240, 300, 450]) {
        for (const s of cursorTimeline(pts, d)) expect(s.arrive, `${JSON.stringify(pts)} D=${d}`).toBeGreaterThanOrEqual(MOMENT_TIMING.focus[1] * d);
      }
    }
    // the floor never overrides the last frame: a short clip still rests on it
    const pts = sets[2]!;
    expect(cursorPose(pts, 89, 90, ctx)).toEqual(cursorPose(pts, 0, 90, { ...ctx, still: true }));
  });
});

// Follow-up (controller, for the rule): continuous values (a slider's value, a drop's progress, a menu opening) follow the
// cursor's REAL timeline, floored, shifted or compressed. `travel` = the eased progress of the travel INTO the point (the
// share of its chord the tip has covered), `since` = clip frames since the point's `done`; both read the pose's plan.
describe('travel and since', () => {
  const DOWN = { x: 40, y: 60 }, UP = { x: 200, y: 60 }; // a horizontal drag: the bow is vertical, so x is linear in travel
  const drag = (a: number, b: number): CursorPoint[] => [{ ...DOWN, at: a, act: 'down' }, { ...UP, at: b, act: 'up' }];

  test('a drag: the up point\'s travel goes 0 → 1 exactly over the frames the pose moves from the down point to the up point', () => {
    const cases: [string, CursorPoint[], (stops: CursorStop[]) => boolean][] = [
      ['plain 0.3/0.45', drag(0.3, 0.45), ([d, u]) => d!.arrive === 72 && u!.arrive === 108],
      ['compressed 0.9/0.98', drag(0.9, 0.98), ([, u]) => u!.arrive < Math.round(0.98 * D)],
      ['floored 0.05/0.1', drag(0.05, 0.1), ([d]) => d!.arrive === 60 && d!.arrive > Math.round(0.05 * D)],
    ];
    for (const [name, pts, shaped] of cases) {
      const stops = cursorTimeline(pts, D);
      const [down, up] = stops;
      expect(shaped(stops), name).toBe(true);
      let last = 0;
      for (let f = 0; f < D; f++) {
        const travel = cursorPhases(pts, f, D)[1]!.travel;
        const p = cursorPose(pts, f, D, ctx);
        expect(travel, `${name} @${f}`).toBeGreaterThanOrEqual(last);
        last = travel;
        if (f >= down!.arrive && f <= up!.start) {
          expect(travel, `${name} @${f}`).toBe(0);
          expect(dist(p, DOWN), `${name} @${f}`).toBeLessThan(1e-9);
        } else if (f > up!.start && f < up!.arrive) {
          expect(travel, `${name} @${f}`).toBeGreaterThan(0);
          expect(travel).toBeLessThan(1);
          // the tip's x is the travel's share of the chord, plus at most the ≤ 2 px overshoot in the last quarter
          const along = p.x - (DOWN.x + travel * (UP.x - DOWN.x));
          if ((f - up!.start) / (up!.arrive - up!.start) <= 0.75) expect(Math.abs(along), `${name} @${f}`).toBeLessThan(1e-9);
          else expect(along).toBeLessThanOrEqual(CURSOR.overshoot + 1e-9);
        } else if (f >= up!.arrive && f <= up!.free) {
          expect(travel, `${name} @${f}`).toBe(1);
          expect(dist(p, UP), `${name} @${f}`).toBeLessThan(1e-9);
        } else if (f > up!.free) expect(travel).toBe(1);
      }
    }
  });

  test('the first point\'s travel is the entry travel: 0 before it starts, 1 from arrival on', () => {
    const [s] = cursorTimeline(CLICK, D);
    const t = (f: number) => cursorPhases(CLICK, f, D)[0]!.travel;
    expect(t(0)).toBe(0);
    expect(t(s!.start)).toBe(0);
    expect(t(s!.start + 10)).toBeCloseTo(0.5, 9); // the move curve's midpoint
    expect(t(s!.arrive)).toBe(1);
    expect(t(239)).toBe(1);
  });

  test('since is 0 until done, then counts clip frames', () => {
    const press = A + CURSOR.hoverFrames; // 90
    const ph = (f: number) => cursorPhases(CLICK, f, D)[0]!;
    for (let f = 0; f < press; f++) expect(ph(f), `@${f}`).toMatchObject({ done: false, since: 0 });
    expect(ph(press)).toMatchObject({ done: true, since: 0 });
    expect(ph(press + 1).since).toBe(1);
    expect(ph(press + 10).since).toBe(10);
    expect(ph(239).since).toBe(239 - press);
    // a point without an action: from its arrival; the drag's up: from its press (floored and compressed alike)
    const pass: CursorPoint[] = [{ x: 50, y: 60, at: 0.3 }, ...CLICK.map((p) => ({ ...p, at: 0.6 }))];
    const [over] = cursorTimeline(pass, D);
    expect(cursorPhases(pass, over!.arrive - 1, D)[0]!.since).toBe(0);
    expect(cursorPhases(pass, over!.arrive + 4, D)[0]!.since).toBe(4);
    for (const pts of [drag(0.9, 0.98), drag(0.05, 0.1)]) {
      const [, up] = cursorTimeline(pts, D);
      expect(cursorPhases(pts, up!.press! - 1, D)[1]!.since).toBe(0);
      expect(cursorPhases(pts, up!.press! + 7, D)[1]!.since).toBe(7);
    }
  });

  test('when the whole cursor plays faster, since still counts clip frames', () => {
    const pts: CursorPoint[] = Array.from({ length: 6 }, (_, k) => ({ x: 30 + 50 * k, y: 40 + 15 * k, at: 0.3 + 0.1 * k, act: 'click' as const }));
    const d = 60;
    let started = -1;
    for (let f = 0; f < d; f++) {
      const p = cursorPhases(pts, f, d)[0]!;
      if (!p.done) { expect(p.since).toBe(0); continue; }
      if (started < 0) started = f;
      else expect(p.since - cursorPhases(pts, f - 1, d)[0]!.since, `@${f}`).toBeCloseTo(1, 9);
    }
    expect(started).toBeGreaterThan(0);
  });

  test('still: travel 1 and since ≥ 1 for every point', () => {
    for (const pts of [CLICK, drag(0.3, 0.45), [{ x: 20, y: 30, at: 0.2 }, ...CLICK]]) {
      for (const d of [1, 30, 240]) {
        for (const p of cursorPhases(pts, 0, d, true)) {
          expect(p.travel).toBe(1);
          expect(p.since).toBeGreaterThanOrEqual(1);
          expect(p).toMatchObject({ hover: 0, press: 0, done: true });
        }
      }
    }
  });
});

// Task 9h H1: the focused card hugs its content and is centred on its slot, so its real top lies anywhere from the slot's
// top (a full card) to the slot's middle (an empty one). MomentLayout hands the cursor the slot (x, y, its width, its
// MAX height) plus `slack` = h / 2. The clamp holds for every such top: the top edge from the slot's top, the bottom
// edge from the lowest top, except down to the deepest point (a point is drawn content, inside the board): the tip
// reaches every point exactly; the entry starts outside the card's real box (below the tallest card it can be, or beside
// it); the rest drifts up when, at the lowest top, it could leave the board. Without `slack` nothing changes.
describe('a hugging card: the slot as a maximum (slack)', () => {
  type Slot = { x: number; y: number; w: number; h: number };
  const hugCtx = (f: Slot, board: { w: number; h: number }) => ({ focus: { ...f, slack: f.h / 2 }, board });
  const ARRANGED = (['floating', 'frame', 'phone'] as const).flatMap((k) =>
    MOMENT_FAMILIES.map((fam) => ({ name: `${k}/${fam}`, a: MOMENT_ARRANGEMENTS[k][fam] })));
  /** Point sets in card px: a press under the head row, a select (field, then an option in the overlay below a
   *  ~124 px card), a control at the top-left, a drag along a row, a hover then a click at the max box's lower right. */
  const SETS = (f: Slot): Record<string, CursorPoint[]> => ({
    press: [{ x: Math.round(f.w / 2), y: 86, at: 0.4, act: 'click' }],
    select: [{ x: Math.round(f.w / 2), y: 86, at: 0.3, act: 'click' }, { x: 60, y: 148, at: 0.45, act: 'click' }],
    topLeft: [{ x: 40, y: 30, at: 0.35, act: 'click' }],
    drag: [{ x: 40, y: 80, at: 0.3, act: 'down' }, { x: f.w - 40, y: 80, at: 0.45, act: 'up' }],
    corner: [{ x: f.w - 30, y: 60, at: 0.3 }, { x: f.w - 10, y: f.h - 10, at: 0.45, act: 'click' }],
  });

  test('without slack (or slack 0) every pose, phase and carry is exactly as before', () => {
    for (const { a } of ARRANGED) {
      const f = a.focus!;
      for (const pts of Object.values(SETS(f))) {
        const plain = { focus: { x: f.x, y: f.y, w: f.w, h: f.h }, board: a.board };
        const zero = { focus: { ...plain.focus, slack: 0 }, board: a.board };
        for (const fr of [0, 50, 72, 90, 110, 160, 239]) {
          expect(cursorPose(pts, fr, D, zero)).toEqual(cursorPose(pts, fr, D, plain));
          expect(cursorCarry(pts, fr, D, zero)).toEqual(cursorCarry(pts, fr, D, plain));
        }
        expect(cursorPose(pts, 0, D, { ...zero, still: true })).toEqual(cursorPose(pts, 0, D, { ...plain, still: true }));
      }
    }
  });

  test('inside the board for every card top in the slot\'s upper half, down to the deepest point; the tip reaches every point', () => {
    for (const { name, a } of ARRANGED) {
      const f = a.focus!;
      const c = hugCtx(f, a.board);
      for (const [set, pts] of Object.entries(SETS(f))) {
        const deepest = Math.max(...pts.map((p) => p.y));
        // the lowest tip that keeps the sprite in the board at the lowest top (an empty card centred on the slot)
        const sure = a.board.h - CURSOR_SIZE - (f.y + f.h / 2);
        const low = Math.min(a.board.h - CURSOR_SIZE - f.y, Math.max(sure, deepest));
        const check = (p: { x: number; y: number }, at: string) => {
          expect(f.x + p.x, `${name} ${set} ${at}`).toBeGreaterThanOrEqual(-1e-9);
          expect(f.x + p.x + CURSOR_SIZE, `${name} ${set} ${at}`).toBeLessThanOrEqual(a.board.w + 1e-9);
          expect(f.y + p.y, `${name} ${set} ${at}`).toBeGreaterThanOrEqual(-1e-9); // the highest top: the slot's
          expect(p.y, `${name} ${set} ${at}`).toBeLessThanOrEqual(low + 1e-9);
        };
        for (let fr = 0; fr < D; fr++) check(cursorPose(pts, fr, D, c), `@${fr}`);
        check(cursorPose(pts, 0, D, { ...c, still: true }), 'still');
        // the points themselves are never pulled: on each arrival the tip is exactly on its point
        for (const s of cursorTimeline(pts, D)) {
          expect(cursorPose(pts, s.arrive, D, c), `${name} ${set} arrive ${s.i}`).toMatchObject({ x: s.x, y: s.y });
        }
      }
    }
  });

  test('the entry starts outside the card\'s real box whatever its height: below the tallest card, or beside it', () => {
    for (const { name, a } of ARRANGED) {
      const f = a.focus!;
      const c = hugCtx(f, a.board);
      for (const [set, pts] of Object.entries(SETS(f))) {
        const [s] = cursorTimeline(pts, D);
        const e = cursorPose(pts, s!.start, D, c);
        const outside = e.y >= f.h || e.x >= f.w || e.x <= -CURSOR_SIZE || e.y <= -CURSOR_SIZE;
        expect(outside, `${name} ${set} ${JSON.stringify(e)}`).toBe(true);
        expect(e.opacity).toBe(0);
      }
    }
  });

  test('beside the card when the board has no room below the tallest card: on the side nearer the point that has room', () => {
    // floating/board: slot (255, 64) 300 × 150 on 618 × 285; a press at (260, 85): the plain line would end inside a
    // tall card once clamped (y ≤ 122), so the entry moves beside the card, to the right (nearer, 63 px of room)
    const a = MOMENT_ARRANGEMENTS.floating.board;
    const c = hugCtx(a.focus!, a.board);
    const pts: CursorPoint[] = [{ x: 260, y: 85, at: 0.35, act: 'click' }];
    const [s] = cursorTimeline(pts, D);
    expect(cursorPose(pts, s!.start, D, c)).toMatchObject({ x: a.focus!.w + 24, y: a.board.h - CURSOR_SIZE - a.focus!.y - a.focus!.h / 2 });
    // a point on the card's left: the left side
    const left: CursorPoint[] = [{ x: 30, y: 85, at: 0.35, act: 'click' }];
    const [l] = cursorTimeline(left, D);
    expect(cursorPose(left, l!.start, D, c).x).toBe(-24);
  });

  test('the rest drifts up off the control when, at the lowest top, it could leave the board; else as before', () => {
    for (const { name, a } of ARRANGED) {
      const f = a.focus!;
      const c = hugCtx(f, a.board);
      for (const [set, pts] of Object.entries(SETS(f))) {
        const last = [...pts].sort((p, q) => p.at - q.at).at(-1)!;
        const rest = cursorPose(pts, 0, D, { ...c, still: true });
        const down = f.y + f.h / 2 + last.y + CURSOR.rest.y + CURSOR_SIZE > a.board.h;
        expect(rest.y, `${name} ${set}`).toBeCloseTo(Math.min(last.y + (down ? -1 : 1) * CURSOR.rest.y, a.board.h - CURSOR_SIZE - f.y), 9);
        expect(Math.hypot(rest.x - last.x, rest.y - last.y), `${name} ${set}`).toBeGreaterThan(20); // off the control
      }
    }
  });

  test('the carry waits and drops exactly at its points, offset from the tip', () => {
    const a = MOMENT_ARRANGEMENTS.frame.board;
    const f = a.focus!;
    const c = hugCtx(f, a.board);
    const pts: CursorPoint[] = [{ x: 40, y: 150, at: 0.3, act: 'down' }, { x: 200, y: 160, at: 0.45, act: 'up' }];
    const [down, up] = cursorTimeline(pts, D);
    expect(cursorCarry(pts, down!.press! - 1, D, c)).toMatchObject({ x: 40 - 8, y: 150 - 6, opacity: 1 });
    expect(cursorCarry(pts, up!.press!, D, c)).toMatchObject({ x: 200 - 8, y: 160 - 6, opacity: 1 });
  });
});

// Task 9h fix round 1 (review Important 1): with the card hugging, the result card (overlapping the card's real bottom
// by the padding, 20) sits right under the default rest (+26/+18 off the last point), so the arrow covered the outcome's
// title for the whole Hold and in every still. When MomentLayout draws a result card it hands the cursor the result's
// horizontal extent (card px); the default rest then drifts right past it (a few px clear), staying in the board.
// Without a result the rest is exactly as before.
describe('the rest keeps off the result card', () => {
  const CLEAR = 4;
  const PAD = 20, BLOCK = 68; // FocusCard padding; the block under the head row
  const FLOATING = MOMENT_FAMILIES.map((fam) => ({ fam, a: MOMENT_ARRANGEMENTS.floating[fam] }));
  /** Last points (card px) from the published metrics, with the hugging card's height: a press (IllustrationButton m,
   *  36 high, as the rule's example), one or two tick rows, option chips, a slider's up point, list rows in the small
   *  card (no head row), at several x along the control. */
  const CASES = (w: number) => {
    const row2 = BLOCK + M.checkRow + M.checkGap; // the second tick row's top
    const out: { name: string; pts: CursorPoint[]; H: number }[] = [];
    for (const x of [29, 65, 110, Math.round(w / 2), w - 60]) {
      out.push({ name: `press x${x}`, H: BLOCK + 36 + PAD, pts: [{ x, y: BLOCK + 18, at: 0.4, act: 'click' }] });
      out.push({ name: `chips x${x}`, H: BLOCK + M.chip + PAD, pts: [{ x, y: BLOCK + M.chip / 2, at: 0.4, act: 'click' }] });
      out.push({ name: `slider x${x}`, H: BLOCK + M.slider.h + PAD,
        pts: [{ x: 30, y: BLOCK + M.slider.trackY, at: 0.3, act: 'down' }, { x, y: BLOCK + M.slider.trackY, at: 0.45, act: 'up' }] });
      out.push({ name: `list x${x}`, H: PAD + 2 * M.listRow + PAD,
        pts: [{ x, y: PAD + M.listRow * 1.5, at: 0.4, act: 'click' }] });
    }
    const box = PAD + M.checkBox / 2;
    out.push({ name: 'one tick', H: BLOCK + M.checkRow + PAD, pts: [{ x: box, y: BLOCK + M.checkRow / 2, at: 0.4, act: 'click' }] });
    out.push({ name: 'two ticks', H: row2 + M.checkRow + PAD,
      pts: [{ x: box, y: BLOCK + M.checkRow / 2, at: 0.35, act: 'click' }, { x: box, y: row2 + M.checkRow / 2, at: 0.45, act: 'click' }] });
    return out;
  };

  test('with a result card the rest sprite never meets the result box (a few px clear) and stays in the board', () => {
    for (const { fam, a } of FLOATING) {
      const f = a.focus!, r = a.result!;
      const result = { x: r.x - f.x, w: r.w };
      const c = { focus: { ...f, slack: f.h / 2 }, board: a.board, result };
      for (const { name, pts, H } of CASES(f.w)) {
        // the result box in card px on a card H high: the overlap of its bottom edge is capped at the padding
        const top = H + Math.max(r.y - (f.y + f.h), -PAD);
        const rb = { l: result.x - CLEAR, r: result.x + r.w + CLEAR, t: top - CLEAR, b: top + r.h + CLEAR };
        for (const rest of [cursorPose(pts, 0, D, { ...c, still: true }), cursorPose(pts, D - 1, D, c)]) {
          const meets = rest.x < rb.r && rest.x + CURSOR_SIZE > rb.l && rest.y < rb.b && rest.y + CURSOR_SIZE > rb.t;
          expect(meets, `${fam} ${name}: rest ${JSON.stringify(rest)} vs result ${JSON.stringify(rb)}`).toBe(false);
          expect(f.x + rest.x, `${fam} ${name}`).toBeGreaterThanOrEqual(0);
          expect(f.x + rest.x + CURSOR_SIZE, `${fam} ${name}`).toBeLessThanOrEqual(a.board.w);
          expect(f.y + rest.y, `${fam} ${name}`).toBeGreaterThanOrEqual(0);
          expect(f.y + f.h / 2 + rest.y + CURSOR_SIZE, `${fam} ${name}`).toBeLessThanOrEqual(a.board.h); // the lowest top
        }
      }
    }
  });

  test('it drifts right past the result, keeping the default height; a rest already clear of it is unchanged', () => {
    const a = MOMENT_ARRANGEMENTS.floating.fourThree;
    const f = a.focus!, r = a.result!;
    const result = { x: r.x - f.x, w: r.w };
    const base = { focus: { ...f, slack: f.h / 2 }, board: a.board };
    const press: CursorPoint[] = [{ x: 80, y: 86, at: 0.4, act: 'click' }];
    const plain = cursorPose(press, 0, D, { ...base, still: true });
    expect(plain).toMatchObject({ x: 80 + CURSOR.rest.x, y: 86 + CURSOR.rest.y });
    expect(cursorPose(press, 0, D, { ...base, result, still: true })).toEqual({ ...plain, x: result.x + r.w + CLEAR });
    const right: CursorPoint[] = [{ x: 250, y: 86, at: 0.4, act: 'click' }];
    expect(cursorPose(right, 0, D, { ...base, result, still: true })).toEqual(cursorPose(right, 0, D, { ...base, still: true }));
  });

  test('without a result the rest, every pose and the carry are exactly as before', () => {
    for (const { a } of FLOATING) {
      const f = a.focus!;
      const base = { focus: { ...f, slack: f.h / 2 }, board: a.board };
      for (const { pts } of CASES(f.w)) {
        for (const fr of [0, 80, 120, 200, 239]) {
          expect(cursorPose(pts, fr, D, { ...base, result: undefined })).toEqual(cursorPose(pts, fr, D, base));
          expect(cursorCarry(pts, fr, D, { ...base, result: undefined })).toEqual(cursorCarry(pts, fr, D, base));
        }
      }
    }
  });
});

// Task 9i R2 (lg3 e2e F3: in tick boxes the +26/+18 drift landed the arrow on the next row's label 2/2): the composition
// can say where the cursor rests (`rest`, card px), replacing the default drift's end; same timing and easing, a still
// uses it too; without it every pose is today's. With a result card it keeps off the result as the default rest does.
describe('an explicit rest (Task 9i R2)', () => {
  const PAD = 20, BLOCK = 68;
  const box = PAD + M.checkBox / 2;
  const row = (i: number) => BLOCK + i * (M.checkRow + M.checkGap) + M.checkRow / 2; // the i-th tick row's centre
  const TICKS: CursorPoint[] = [{ x: box, y: row(0), at: 0.35, act: 'click' }, { x: box, y: row(1), at: 0.45, act: 'click' }];
  const ALL = (['floating', 'frame', 'phone'] as const).flatMap((k) =>
    MOMENT_FAMILIES.map((fam) => ({ name: `${k}/${fam}`, a: MOMENT_ARRANGEMENTS[k][fam] })));
  /** The rule's rest for row pieces: the clear space right of the rows, 10 below the last row's centre. */
  const ruleRest = (w: number) => ({ x: w - 36, y: row(1) + 10 });
  const ctxOf = (a: (typeof ALL)[number]['a'], result = false) => ({
    focus: { ...a.focus!, slack: a.focus!.h / 2 }, board: a.board,
    ...(result && a.result ? { result: { x: a.result.x - a.focus!.x, w: a.result.w } } : {}),
  });

  test('with `rest` the last frame\'s tip and the still are exactly at it, in every arrangement', () => {
    for (const { name, a } of ALL) {
      const rest = ruleRest(a.focus!.w);
      const c = { ...ctxOf(a), rest };
      expect(cursorPose(TICKS, D - 1, D, c), name).toMatchObject({ x: rest.x, y: rest.y });
      expect(cursorPose(TICKS, 0, D, { ...c, still: true }), name).toEqual({ x: rest.x, y: rest.y, scale: 1, opacity: 1 });
      // never on a row's label: right of the rows' labels area, below the last row's centre
      expect(rest.x, name).toBeGreaterThan(box + 60);
    }
  });

  test('same timing and easing as the drift: every frame is the default drift\'s share of the way to `rest`', () => {
    const a = MOMENT_ARRANGEMENTS.frame.fourThree;
    const base = ctxOf(a);
    const rest = ruleRest(a.focus!.w);
    const last = TICKS[1]!;
    let moving = 0;
    for (let f = 0; f < D; f++) {
      const def = cursorPose(TICKS, f, D, base);
      const own = cursorPose(TICKS, f, D, { ...base, rest });
      const end = cursorPose(TICKS, D - 1, D, base);
      const t = (def.x - last.x) / (end.x - last.x);
      if (f > cursorTimeline(TICKS, D).at(-1)!.free) {
        expect(own.x, `f${f}`).toBeCloseTo(last.x + (rest.x - last.x) * t, 6);
        expect(own.y, `f${f}`).toBeCloseTo(last.y + (rest.y - last.y) * t, 6);
        if (t > 0 && t < 1) moving++;
      } else {
        expect(own, `f${f}`).toEqual(def); // until the drift starts, nothing changes
      }
      expect([own.scale, own.opacity]).toEqual([def.scale, def.opacity]);
    }
    expect(moving).toBeGreaterThanOrEqual(CURSOR.restFrames - 2);
  });

  test('without `rest` every pose, the still and the carry are exactly today\'s', () => {
    const DRAG: CursorPoint[] = [{ x: 40, y: 80, at: 0.3, act: 'down' }, { x: 200, y: 84, at: 0.45, act: 'up' }];
    for (const { a } of ALL) {
      for (const r of [false, true]) {
        const base = ctxOf(a, r);
        for (const pts of [TICKS, DRAG]) {
          for (const f of [0, 60, 100, 130, 160, 239]) {
            expect(cursorPose(pts, f, D, { ...base, rest: undefined })).toEqual(cursorPose(pts, f, D, base));
            expect(cursorCarry(pts, f, D, { ...base, rest: undefined })).toEqual(cursorCarry(pts, f, D, base));
          }
          expect(cursorPose(pts, 0, D, { ...base, rest: undefined, still: true })).toEqual(cursorPose(pts, 0, D, { ...base, still: true }));
        }
      }
    }
  });

  test('an explicit rest never lands in the result card\'s box either (pushed right past it, as the default rest)', () => {
    const CLEAR = 4;
    let pushed = 0;
    for (const fam of MOMENT_FAMILIES) {
      const a = MOMENT_ARRANGEMENTS.floating[fam];
      const f = a.focus!, r = a.result!;
      const c = ctxOf(a, true);
      const H = BLOCK + 2 * M.checkRow + M.checkGap + PAD; // the hugging card with two tick rows
      const top = H + Math.max(r.y - (f.y + f.h), -PAD);
      const rb = { l: r.x - f.x - CLEAR, r: r.x - f.x + r.w + CLEAR, t: top - CLEAR, b: top + r.h + CLEAR };
      for (const rest of [ruleRest(f.w), { x: 40, y: H - 10 }, { x: 100, y: H }]) {
        for (const p of [cursorPose(TICKS, 0, D, { ...c, rest, still: true }), cursorPose(TICKS, D - 1, D, { ...c, rest })]) {
          const meets = p.x < rb.r && p.x + CURSOR_SIZE > rb.l && p.y < rb.b && p.y + CURSOR_SIZE > rb.t;
          expect(meets, `${fam} rest ${JSON.stringify(rest)} → ${JSON.stringify(p)} vs ${JSON.stringify(rb)}`).toBe(false);
          expect(f.x + p.x + CURSOR_SIZE, fam).toBeLessThanOrEqual(a.board.w);
          if (p.x !== rest.x) pushed++;
        }
      }
    }
    expect(pushed).toBeGreaterThan(0); // not vacuous: some rests reached into the result's span
  });

  test('a rest outside the board is clamped into it', () => {
    const a = MOMENT_ARRANGEMENTS.frame.fourThree;
    const p = cursorPose(TICKS, D - 1, D, { ...ctxOf(a), rest: { x: 5000, y: -5000 } });
    expect(a.focus!.x + p.x + CURSOR_SIZE).toBeLessThanOrEqual(a.board.w);
    expect(a.focus!.y + p.y).toBeGreaterThanOrEqual(0);
  });
});
