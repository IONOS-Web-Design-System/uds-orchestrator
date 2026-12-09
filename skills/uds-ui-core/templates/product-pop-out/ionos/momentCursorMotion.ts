/**
 * The IONOS large natural cursor (round 2, spec 2026-12-08 §3.1): pure frame math, no React. MomentLayout draws ONE
 * cursor from a few points in the focused card's board px; the composition never animates a cursor itself.
 * It enters from outside the card (lower right; lower left near the board's right edge) fading in, travels on a gentle
 * quadratic curve on the shared move curve (accelerate, decelerate), overshoots ≤ 2 px and settles on its arrival frame,
 * hovers, presses (1 → 0.86 in 4 frames, back in 7), holds the pressed scale through a drag (travelling straight while
 * held, so the tip stays on the knob or the carried chip), and after the last action
 * drifts off the control and rests there (or where the composition says: `rest`), by the Hold (70 %) when the clip
 * allows, always by its last frame. A still is that rest: every point done.
 */
import { Easing, interpolate } from 'remotion';

export type CursorAction = 'click' | 'down' | 'up';
/** x/y in the FOCUSED CARD's board px (0,0 = its top-left); `at` = the clip fraction (0–1) the tip arrives at. */
export type CursorPoint = { x: number; y: number; at: number; act?: CursorAction };
/** `hover` 0–1 while the tip rests on the point; `press` 0–1 (the press curve); `done` = the point's action has
 *  happened (the press's first frame; a point without an action: the tip reached it). The cursor's real timeline (after
 *  the landing floor, the shifts and any compression), for continuous values such as a slider's value or a drop's
 *  progress: `travel` 0–1 = the eased progress of the travel INTO this point (the share of its chord the tip has
 *  covered; 0 before the travel starts, 1 from arrival on); `since` = clip frames since `done` turned true (0 before
 *  and on that frame). A still: travel 1, since = the clip's length. */
export type CursorPhase = { hover: number; press: number; done: boolean; travel: number; since: number };
/** Board px of the tip relative to the focused card. */
export type CursorPose = { x: number; y: number; scale: number; opacity: number };
/** Task 9i R2: where the tip rests after the last action, in the focused card's px (MomentLayout's `cursor.rest`). */
export type CursorRest = { x: number; y: number };

export const CURSOR = {
  entry: { x: 140, y: 110 }, bow: 0.12, overshoot: 2, hoverFrames: 6, pressDown: 4, pressUp: 7, pressScale: 0.86,
  heldScale: 0.9, travelFrames: 20, minTravelFrames: 8, fadeIn: 6, rest: { x: 26, y: 18 }, restFrames: 10, carryFade: 4,
} as const;
/** MomentLayout's default sprite (board px). `cursorPose` keeps a sprite this size inside the board; MomentCursor
 *  hands it a board shrunk by the difference for any other size. */
export const CURSOR_SIZE = 24;

/** MomentLayout's Hold (`MOMENT_REST_FROM`): from 70 % of the clip every piece is at rest, the cursor too when the clip
 *  allows (a test pins the two together; importing MomentLayout here would close an import cycle). */
const HOLD_FROM = 0.7;
/** MomentLayout's focus entrance ends at 25 % (`MOMENT_TIMING.focus`): no arrival comes before the card has landed
 *  while the clip allows (pinned by a test, like HOLD_FROM). */
const LANDED_AT = 0.25;
/** Given the focused card's size, the entry sits at least this far past the card's edge (board px): the cursor comes in
 *  from outside the card. */
const CARD_CLEARANCE = 24;
/** The shared motion rule's move curve (controller ruling 2026-12-08: it keeps every one-frame step of an 8-frame
 *  travel under a quarter of its distance). */
const MOVE = Easing.bezier(0.45, 0, 0.55, 1);
/** The entrance curve, for the fade-in and the carry's fade. */
const ENTER = Easing.bezier(0.16, 1, 0.3, 1);
const PRESS_DOWN = Easing.out(Easing.cubic);
/** The overshoot lives in the travel's last quarter; it never exceeds this share of a short hop's distance. */
const OVERSHOOT_FROM = 0.75;
const OVERSHOOT_SHARE = 0.05;
/** Hover ramps in over the approach's last frames and out as the tip leaves. */
const HOVER_RAMP = 3;
/** Entering from the right needs this much board to the point's right (else from the lower left). */
const EDGE = 20;
/** How far the rest keeps clear of the result card's edge (board px). */
const RESULT_CLEARANCE = 4;
/** The dragged element's offset from the tip. */
const CARRY_OFFSET = { x: -8, y: -6 } as const;
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

type Pt = { x: number; y: number };
/** `focus` = the focused card's top-left on the board, and its size when known (MomentLayout passes it). `slack` (Task
 *  9h H1): the card hugs its content and is centred on its slot, so its real top lies anywhere from `y` to `y + slack`
 *  and `h` is its maximum height (MomentLayout passes the slot and h / 2). `low` (internal, `bounded`): the lowest tip
 *  the board clamp allows. */
type Ctx = {
  focus: { x: number; y: number; w?: number; h?: number; slack?: number }; board: { w: number; h: number }; still?: boolean;
  result?: { x: number; w: number }; rest?: CursorRest; low?: number;
};
/** One point on the cursor's schedule, in arrival order: `i` = its index in the caller's list; frames are absolute. */
export type CursorStop = CursorPoint & { i: number; start: number; arrive: number; press: number | null; free: number };

/** 0 → 1 across [from, to] on `easing`, the ends exact (the curves land an ulp off 0 and 1). */
const ramp = (f: number, from: number, to: number, easing: (t: number) => number) => {
  const t = interpolate(f, [from, to], [0, 1], clamp);
  return t <= 0 ? 0 : t >= 1 ? 1 : easing(t);
};
const pressLength = CURSOR.pressDown + CURSOR.pressUp;

/** The travel's eased progress at time share t (the move curve; the ends exact). The pose's path and a phase's
 *  `travel` both read it, so a control that follows the travel never desyncs from the tip. */
const eased = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : MOVE(t));
/** Time share of stop s's travel at schedule frame f. */
const shareOf = (s: CursorStop, f: number) => (f - s.start) / (s.arrive - s.start);

/** The press curve 0 → 1 (pressDown frames) → 0 (pressUp frames) from `press`. */
const pressAt = (f: number, press: number | null) => {
  if (press === null || f <= press || f >= press + pressLength) return 0;
  return f <= press + CURSOR.pressDown
    ? ramp(f, press, press + CURSOR.pressDown, PRESS_DOWN)
    : 1 - ramp(f, press + CURSOR.pressDown, press + pressLength, MOVE);
};

/** When the cursor leaves stop k: the next travel's start, or the rest drift's. */
const leaveOf = (stops: readonly CursorStop[], k: number) =>
  k + 1 < stops.length ? stops[k + 1]!.start : restStartOf(stops);
const restStartOf = (stops: readonly CursorStop[]) => {
  const last = stops[stops.length - 1]!;
  return last.press === null ? last.arrive + CURSOR.hoverFrames : last.free;
};
/** The frame the rest drift ends: the cursor's last motion. */
const endOf = (stops: readonly CursorStop[]) => restStartOf(stops) + CURSOR.restFrames;

/** The schedule and the clock that reads it: `clock(frame)` is the schedule frame a clip frame shows (the frame itself
 *  unless the cursor plays faster); `scale` = schedule frames per clip frame. */
type Plan = { stops: CursorStop[]; clock: (frame: number) => number; scale: number };
const realTime = (frame: number) => frame;

/**
 * The schedule, fitted into the clip. Points sort by `at` (stable) and arrive at `round(k·at·D)`; the travel into a
 * point runs from max(previous free frame, arrival − travelFrames) and lasts at least minTravelFrames (later arrivals
 * shift). A point with an action presses `hoverFrames` after it arrives and frees the cursor when the press ends; one
 * without frees it on arrival. No arrival comes before the focused card has landed (25 % of the clip). k = 1 unless
 * the rest drift would end after the Hold (`MOMENT_REST_FROM`, 70 % of the clip): then the arrivals compress
 * proportionally (the largest k that fits) so it ends by the Hold, or, when even the earliest arrivals cannot, by the
 * last frame, and only when that fails too may an arrival come before the landing. When not even that fits (many
 * points in a short clip) the whole cursor plays faster so its rest drift ends on the last frame: no press, `done` or
 * rest ever falls after it.
 */
function plan(points: readonly CursorPoint[], durationInFrames: number): Plan {
  if (points.length === 0) return { stops: [], clock: realTime, scale: 1 };
  const order = points.map((p, i) => ({ ...p, i })).sort((a, b) => a.at - b.at || a.i - b.i);
  const build = (k: number, floor: number): CursorStop[] => {
    const stops: CursorStop[] = [];
    for (const p of order) {
      const prevFree = stops.length ? stops[stops.length - 1]!.free : 0;
      let arrive = Math.max(floor, Math.round(k * Math.min(1, Math.max(0, p.at)) * durationInFrames));
      const start = Math.max(prevFree, arrive - CURSOR.travelFrames);
      arrive = Math.max(arrive, start + CURSOR.minTravelFrames);
      const press = p.act ? arrive + CURSOR.hoverFrames : null;
      stops.push({ ...p, start, arrive, press, free: press === null ? arrive : press + pressLength });
    }
    return stops;
  };
  const last = durationInFrames - 1;
  const landed = Math.ceil(LANDED_AT * durationInFrames);
  const fits = (k: number, floor: number, limit: number) => endOf(build(k, floor)) <= limit;
  for (const [floor, limit] of [[landed, HOLD_FROM * durationInFrames], [landed, last], [0, last]] as const) {
    if (fits(1, floor, limit)) return { stops: build(1, floor), clock: realTime, scale: 1 };
    if (!fits(0, floor, limit)) continue;
    // The end frame never decreases as k grows: bisect for the largest k that still fits.
    let lo = 0, hi = 1;
    for (let n = 0; n < 40; n++) {
      const mid = (lo + hi) / 2;
      if (fits(mid, floor, limit)) lo = mid; else hi = mid;
    }
    return { stops: build(lo, floor), clock: realTime, scale: 1 };
  }
  const stops = build(0, 0);
  const end = endOf(stops);
  // (frame · end) / last is exactly `end` on the last frame; a one-frame clip shows the end.
  return last > 0
    ? { stops, clock: (frame) => (frame * end) / last, scale: end / last }
    : { stops, clock: () => end, scale: Infinity };
}

/** The fitted schedule in clip frames, in arrival order (fractional only when the cursor plays faster). */
export function cursorTimeline(points: readonly CursorPoint[], durationInFrames: number): CursorStop[] {
  const { stops, scale } = plan(points, durationInFrames);
  if (scale === 1) return stops;
  const clip = (f: number) => f / scale;
  return stops.map((s) => ({ ...s, start: clip(s.start), arrive: clip(s.arrive), press: s.press === null ? null : clip(s.press), free: clip(s.free) }));
}

export function cursorPhases(points: readonly CursorPoint[], frame: number, durationInFrames: number, still = false): CursorPhase[] {
  if (still) return points.map(() => ({ hover: 0, press: 0, done: true, travel: 1, since: durationInFrames }));
  const { stops, clock, scale } = plan(points, durationInFrames);
  const f = clock(frame);
  const out: CursorPhase[] = new Array(points.length);
  stops.forEach((s, k) => {
    const leave = leaveOf(stops, k);
    const hover = Math.min(ramp(f, s.arrive - HOVER_RAMP, s.arrive, MOVE), 1 - ramp(f, leave, leave + HOVER_RAMP, MOVE));
    const at = s.press ?? s.arrive;
    const done = f >= at;
    out[s.i] = {
      hover, press: pressAt(f, s.press), done,
      travel: f <= s.start ? 0 : f >= s.arrive ? 1 : eased(shareOf(s, f)),
      // schedule frames back to clip frames (scale 1 unless the cursor plays faster)
      since: done ? (f - at) / scale : 0,
    };
  });
  return out;
}

/** The tip's allowed box (relative to the focus card): the CURSOR_SIZE sprite stays inside the board. */
const inBoard = (p: Pt, c: Ctx): Pt => ({
  x: Math.min(c.board.w - c.focus.x - CURSOR_SIZE, Math.max(-c.focus.x, p.x)),
  y: Math.min(c.low ?? c.board.h - c.focus.y - CURSOR_SIZE, Math.max(-c.focus.y, p.y)),
});
const slackOf = (c: Ctx) => Math.max(0, c.focus.slack ?? 0);
/** A hugging card (slack > 0): the clamp holds for every top the card can have. The top edge as before (the highest top
 *  is `y`); the lowest tip keeps the sprite in the board at the LOWEST top (`y + slack`), except down to the deepest
 *  point: a point is drawn content (the card, or a menu in the overlay), inside the board, so the tip always reaches it.
 *  Task 9i R2: the composition's own `rest` counts as such a point (it is placed by the rows it names, as a point is).
 *  Without slack the context is returned as is. */
const bounded = (ctx: Ctx, points: readonly CursorPoint[]): Ctx => {
  const s = slackOf(ctx);
  if (s === 0 || points.length === 0) return ctx;
  const lowest = ctx.board.h - ctx.focus.y - CURSOR_SIZE;
  const deepest = ctx.rest ? [...points.map((p) => p.y), ctx.rest.y] : points.map((p) => p.y);
  return { ...ctx, low: Math.min(lowest, Math.max(lowest - s, ...deepest)) };
};
/** +1: the cursor enters from the lower right; −1: from the lower left (the point is near the board's right edge). */
const entrySide = (p: Pt, c: Ctx) => (c.focus.x + p.x + CURSOR.entry.x > c.board.w - EDGE ? -1 : 1);
/** The entry: `CURSOR.entry` from the point (mirrored near the board's right edge), pushed further along the same line
 *  until it is CARD_CLEARANCE past the card's edge when the card's size is known, then clamped to the board. */
const entryOf = (p: Pt, c: Ctx) => {
  const dir = { x: entrySide(p, c) * CURSOR.entry.x, y: CURSOR.entry.y };
  let reach = 1;
  if (c.focus.w !== undefined && c.focus.h !== undefined) {
    // where the line p + t·dir leaves the card box grown by CARD_CLEARANCE (dir points down, to one side)
    const tx = dir.x > 0 ? (c.focus.w + CARD_CLEARANCE - p.x) / dir.x : (p.x + CARD_CLEARANCE) / -dir.x;
    const ty = (c.focus.h + CARD_CLEARANCE - p.y) / dir.y;
    reach = Math.max(1, Math.min(tx, ty));
  }
  const e = inBoard({ x: p.x + reach * dir.x, y: p.y + reach * dir.y }, c);
  const { w, h } = c.focus;
  if (slackOf(c) === 0 || w === undefined || h === undefined) return e;
  // A hugging card's real height is unknown (at most h): the entry is outside its real box only below the tallest card
  // it can be, or beside it. When the clamp left it neither, it moves beside the card, CARD_CLEARANCE past its edge at
  // the same height, on the side nearer the point that has the room.
  if (e.y >= h || e.x >= w || e.x <= -CURSOR_SIZE || e.y <= -CURSOR_SIZE) return e;
  const right = { x: w + CARD_CLEARANCE, y: e.y }, left = { x: -CARD_CLEARANCE, y: e.y };
  const side = (p.x > w / 2 ? [right, left] : [left, right]).find((q) => inBoard(q, c).x === q.x);
  return side ?? e;
};
/** Off the control to the lower right, mirrored on an axis where the sprite would leave the board (a hugging card: at
 *  its lowest top). Task 9i R2: the composition's own `rest` (card px), when it gives one, replaces that default (the
 *  board clamp still holds). With a result card (`result`: its horizontal extent in card px; MomentLayout draws it
 *  overlapping the card's bottom edge, right under this rest) a rest whose sprite reaches into the result's span drifts
 *  right past it, RESULT_CLEARANCE clear, at the same height: the arrow never covers the outcome's title. */
const restOf = (p: Pt, c: Ctx) => {
  const rest = inBoard(c.rest ?? {
    x: p.x + (c.focus.x + p.x + CURSOR.rest.x + CURSOR_SIZE > c.board.w ? -1 : 1) * CURSOR.rest.x,
    y: p.y + (c.focus.y + slackOf(c) + p.y + CURSOR.rest.y + CURSOR_SIZE > c.board.h ? -1 : 1) * CURSOR.rest.y,
  }, c);
  if (!c.result) return rest;
  const right = c.result.x + c.result.w + RESULT_CLEARANCE;
  if (rest.x >= right || rest.x + CURSOR_SIZE <= c.result.x - RESULT_CLEARANCE) return rest;
  return inBoard({ x: right, y: rest.y }, c);
};

/** A point of the travel from → to at time share t: a quadratic Bézier bowed `bow × distance` toward the entry side
 *  (below the chord; on a vertical chord, toward the side the cursor entered from), on the move curve, plus a damped
 *  overshoot along the travel direction in the last quarter that is back to 0 at t = 1. A `held` travel (a `down` is
 *  held: a slider's knob, a carried chip) runs straight on the chord, same curve, no bow and no overshoot, so the tip
 *  stays on the knob that follows the chord at the point's `travel`. */
function travel(from: Pt, to: Pt, t: number, side: number, held = false): Pt {
  const d = Math.hypot(to.x - from.x, to.y - from.y);
  if (d < 1e-9 || t >= 1) return to;
  if (held) {
    const s = eased(t);
    return { x: from.x + (to.x - from.x) * s, y: from.y + (to.y - from.y) * s };
  }
  const u = { x: (to.x - from.x) / d, y: (to.y - from.y) / d };
  let n = { x: -u.y, y: u.x };
  if (Math.abs(n.y) < 1e-9 ? Math.sign(n.x) !== side : n.y < 0) n = { x: -n.x, y: -n.y };
  const c = { x: (from.x + to.x) / 2 + n.x * CURSOR.bow * d, y: (from.y + to.y) / 2 + n.y * CURSOR.bow * d };
  const s = eased(t);
  const a = (1 - s) * (1 - s), b = 2 * s * (1 - s), e = s * s;
  // τ⁴(1 − τ) normalised to peak 1 at τ = 0.8: late enough to show past the decelerating curve, 0 again at τ = 1.
  const tau = (t - OVERSHOOT_FROM) / (1 - OVERSHOOT_FROM);
  const o = tau > 0 ? Math.min(CURSOR.overshoot, OVERSHOOT_SHARE * d) * (tau ** 4 * (1 - tau)) / (0.8 ** 4 * 0.2) : 0;
  return { x: a * from.x + b * c.x + e * to.x + u.x * o, y: a * from.y + b * c.y + e * to.y + u.y * o };
}

/** Scale at `frame`: 1, pressScale at each press's peak, heldScale between a `down` and its `up`. */
function scaleAt(stops: readonly CursorStop[], frame: number): number {
  let holding = false;
  let scale = 1;
  for (const s of stops) {
    if (s.press === null) continue;
    const before = holding;
    if (s.act === 'down') holding = true;
    if (s.act === 'up') holding = false;
    if (frame < s.press) break;
    const pr = pressAt(frame, s.press);
    const base = frame <= s.press + CURSOR.pressDown ? (before ? CURSOR.heldScale : 1) : (holding ? CURSOR.heldScale : 1);
    scale = base + (CURSOR.pressScale - base) * pr;
  }
  return scale;
}
/** Whether a drag is still held after the last press (a `down` with no `up`). */
const heldAtEnd = (stops: readonly CursorStop[]) =>
  stops.reduce((h, s) => (s.act === 'down' ? true : s.act === 'up' ? false : h), false);

export function cursorPose(
  points: readonly CursorPoint[], frame: number, durationInFrames: number,
  context: {
    focus: { x: number; y: number; w?: number; h?: number; slack?: number }; board: { w: number; h: number }; still?: boolean;
    result?: { x: number; w: number }; rest?: CursorRest;
  },
): CursorPose {
  if (points.length === 0) return { x: 0, y: 0, scale: 1, opacity: 0 };
  const ctx = bounded(context, points);
  const { stops, clock } = plan(points, durationInFrames);
  const last = stops[stops.length - 1]!;
  const rest = restOf(last, ctx);
  if (ctx.still) return { ...rest, scale: heldAtEnd(stops) ? CURSOR.heldScale : 1, opacity: 1 };
  const f = clock(frame);
  const first = stops[0]!;
  const side = entrySide(first, ctx);
  const opacity = ramp(f, first.start, first.start + CURSOR.fadeIn, ENTER);
  const scale = scaleAt(stops, f);
  let at: Pt = entryOf(first, ctx);
  let held = false; // a `down` is held during the travel into stop k
  for (let k = 0; k < stops.length; k++) {
    const s = stops[k]!;
    if (f <= s.start) break;
    const from = k === 0 ? entryOf(first, ctx) : stops[k - 1]!;
    at = f >= s.arrive ? s : travel(from, s, shareOf(s, f), side, held);
    if (s.act === 'down') held = true;
    if (s.act === 'up') held = false;
  }
  const restStart = restStartOf(stops);
  if (f >= restStart + CURSOR.restFrames) at = rest;
  else if (f > restStart) {
    const t = ramp(f, restStart, restStart + CURSOR.restFrames, MOVE);
    at = { x: last.x + (rest.x - last.x) * t, y: last.y + (rest.y - last.y) * t };
  }
  const p = inBoard(at, ctx);
  return { x: p.x, y: p.y, scale, opacity };
}

/** The dragged element's top-left relative to the focus card (drag & drop): it waits at the first `down` point
 *  (offset −8, −6 from the tip, the offset it keeps; the tip's clamp), follows the tip from the down's press, stays
 *  where the `up` drops it and fades over `carryFade` frames. `null` without a `down` point. Before the card has
 *  landed MomentCursor multiplies the card's entrance in. */
export function cursorCarry(
  points: readonly CursorPoint[], frame: number, durationInFrames: number,
  context: {
    focus: { x: number; y: number; w?: number; h?: number; slack?: number }; board: { w: number; h: number }; still?: boolean;
    result?: { x: number; w: number }; rest?: CursorRest;
  },
): { x: number; y: number; opacity: number } | null {
  const ctx = bounded(context, points);
  const { stops, clock } = plan(points, durationInFrames);
  const f = clock(frame);
  const k = stops.findIndex((s) => s.act === 'down');
  if (k < 0) return null;
  const down = stops[k]!;
  const up = stops.slice(k + 1).find((s) => s.act === 'up');
  // the tip's clamp at the down and up points too, so the carry never jumps on the press frame near the board's edge
  const off = (p: Pt) => { const q = inBoard(p, ctx); return { x: q.x + CARRY_OFFSET.x, y: q.y + CARRY_OFFSET.y }; };
  if (up && (ctx.still || f >= up.press!)) {
    const fade = ctx.still ? 1 : ramp(f, up.press!, up.press! + CURSOR.carryFade, ENTER);
    return { ...off(up), opacity: 1 - fade };
  }
  if (!ctx.still && f < down.press!) return { ...off(down), opacity: 1 };
  return { ...off(cursorPose(points, frame, durationInFrames, ctx)), opacity: 1 };
}
