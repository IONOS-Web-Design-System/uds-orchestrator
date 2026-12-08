import { describe, it, expect, test } from 'vitest';
import {
  MOMENT_ARRANGEMENTS, MOMENT_FAMILIES, PHONE_ASPECT, momentFamily, momentPlacement,
  type MomentFamily, type MomentKind, type Rect,
} from '../../ionos/momentGeometry';

describe('momentFamily', () => {
  test.each([[1280, 720, 'landscape'], [1280, 960, 'fourThree'], [650, 632, 'square'], [720, 1080, 'tall'], [1600, 600, 'board'], [618, 285, 'board']])(
    'momentFamily(%i,%i) = %s', (w, h, f) => expect(momentFamily(w, h)).toBe(f));

  it('thresholds: >=1.9 board, [1.6,1.9) landscape, [1.15,1.6) fourThree, [0.8,1.15) square, <0.8 tall', () => {
    expect(momentFamily(1900, 1000)).toBe('board');
    expect(momentFamily(1899, 1000)).toBe('landscape');
    expect(momentFamily(1600, 1000)).toBe('landscape');
    expect(momentFamily(1599, 1000)).toBe('fourThree');
    expect(momentFamily(1150, 1000)).toBe('fourThree');
    expect(momentFamily(1149, 1000)).toBe('square');
    expect(momentFamily(800, 1000)).toBe('square');
    expect(momentFamily(799, 1000)).toBe('tall');
  });
});

describe('MOMENT_ARRANGEMENTS', () => {
  it('the approved arrangements are the table', () => {
    expect(MOMENT_ARRANGEMENTS.floating.fourThree).toEqual({
      board: { w: 480, h: 360 },
      context: { x: 25, y: 60, w: 220, h: 92 }, focus: { x: 135, y: 120, w: 300, h: 150 },
      result: { x: 45, y: 246, w: 272, h: 54 }, badge: { x: 415, y: 100, w: 40, h: 40 },
    });
    expect(MOMENT_ARRANGEMENTS.frame.square).toEqual({
      board: { w: 480, h: 467 },
      context: { x: 25, y: 70, w: 240, h: 174 }, focus: { x: 100, y: 190, w: 335, h: 206 },
      badge: { x: 415, y: 170, w: 40, h: 40 },
    });
    expect(MOMENT_ARRANGEMENTS.phone.fourThree).toEqual({
      board: { w: 540, h: 405 },
      context: { x: 70, y: 45, w: Math.round(315 * PHONE_ASPECT), h: 315 }, focus: { x: 185, y: 150, w: 300, h: 150 },
      badge: { x: 465, y: 130, w: 40, h: 40 },
    });
    expect(MOMENT_ARRANGEMENTS.prompt.fourThree.prompt).toMatchObject({ left: 40, width: 330 });
    // the real pill (330 * 56 / 440 = 42 high) centred on the mockup pill's centre line (275 + 28)
    expect(MOMENT_ARRANGEMENTS.prompt.fourThree.prompt!.bottom).toBeCloseTo(405 - 275 - 28 - (330 * 28) / 440, 9); // 81
    expect(MOMENT_ARRANGEMENTS.prompt.fourThree.context).toEqual({ x: 150, y: 70, w: 335, h: 230 });
    expect(MOMENT_ARRANGEMENTS.prompt.fourThree.focus).toBeUndefined();
    expect(MOMENT_ARRANGEMENTS.prompt.fourThree.result).toBeUndefined();
    expect(MOMENT_ARRANGEMENTS.prompt.fourThree.badge).toBeUndefined();
    expect(PHONE_ASPECT).toBe(0.49);
  });

  it('only floating has a result', () => {
    for (const kind of ['frame', 'phone', 'prompt'] as const)
      for (const f of MOMENT_FAMILIES) expect(MOMENT_ARRANGEMENTS[kind][f].result).toBeUndefined();
    for (const f of MOMENT_FAMILIES) expect(MOMENT_ARRANGEMENTS.floating[f].result).toBeDefined();
  });
});

// Every row of the approved table as LITERAL numbers (never derived from the builders).
// [kind, family, boardW, boardH, context{x,y,w,h}, focus{x,y,w,h}, result{x,y,w,h}|undefined, badge{x,y,w,h}, prompt{left,bottom,width}]
type R = { x: number; y: number; w: number; h: number };
const r = (x: number, y: number, w: number, h: number): R => ({ x, y, w, h });
const ROWS: [MomentKind, MomentFamily, number, number, R, R | undefined, R | undefined, R | undefined, { left: number; bottom: number; width: number } | undefined][] = [
  ['floating', 'board', 618, 285, r(51, 36, 220, 92), r(255, 64, 300, 150), r(92, 191, 272, 54), r(535, 44, 40, 40), undefined],
  ['floating', 'landscape', 618, 348, r(51, 68, 220, 92), r(255, 96, 300, 150), r(92, 223, 272, 54), r(535, 76, 40, 40), undefined],
  ['floating', 'fourThree', 480, 360, r(25, 60, 220, 92), r(135, 120, 300, 150), r(45, 246, 272, 54), r(415, 100, 40, 40), undefined],
  ['floating', 'square', 480, 467, r(30, 113, 220, 92), r(140, 173, 300, 150), r(50, 299, 272, 54), r(420, 153, 40, 40), undefined],
  ['floating', 'tall', 400, 600, r(25, 170, 220, 92), r(55, 250, 300, 150), r(25, 377, 272, 54), r(335, 230, 40, 40), undefined],
  ['frame', 'board', 618, 285, r(35, 55, 240, 174), r(247, 40, 335, 206), undefined, r(562, 20, 40, 40), undefined],
  ['frame', 'landscape', 618, 348, r(35, 96, 240, 174), r(247, 81, 335, 206), undefined, r(562, 61, 40, 40), undefined],
  ['frame', 'fourThree', 540, 405, r(25, 54, 240, 174), r(160, 144, 335, 206), undefined, r(475, 124, 40, 40), undefined],
  ['frame', 'square', 480, 467, r(25, 70, 240, 174), r(100, 190, 335, 206), undefined, r(415, 170, 40, 40), undefined],
  ['frame', 'tall', 400, 600, r(20, 132, 240, 174), r(30, 262, 335, 206), undefined, r(345, 242, 40, 40), undefined],
  ['phone', 'board', 618, 285, r(110, 18, 123, 250), r(215, 80, 300, 150), undefined, r(495, 60, 40, 40), undefined],
  ['phone', 'landscape', 618, 348, r(110, 24, 147, 300), r(220, 120, 300, 150), undefined, r(500, 100, 40, 40), undefined],
  ['phone', 'fourThree', 540, 405, r(70, 45, 154, 315), r(185, 150, 300, 150), undefined, r(465, 130, 40, 40), undefined],
  ['phone', 'square', 480, 467, r(45, 70, 157, 320), r(145, 190, 300, 150), undefined, r(425, 170, 40, 40), undefined],
  // T12 fix round 1, U1 (user-approved 2026-12-08): the tall phone 360 high (176 wide) centred at (112, 117), the
  // focused card overlapping its lower part at (50, 333); e2e lg-mob-tall had a small phone and an empty bottom third
  ['phone', 'tall', 400, 600, r(112, 117, 176, 360), r(50, 333, 300, 150), undefined, r(330, 313, 40, 40), undefined],
  ['prompt', 'board', 618, 285, r(240, 20, 335, 230), undefined, undefined, undefined, { left: 60, bottom: 285 - 200 - 28 - (360 * 28) / 440, width: 360 }],
  ['prompt', 'landscape', 618, 348, r(230, 56, 335, 230), undefined, undefined, undefined, { left: 60, bottom: 348 - 236 - 28 - (360 * 28) / 440, width: 360 }],
  ['prompt', 'fourThree', 540, 405, r(150, 70, 335, 230), undefined, undefined, undefined, { left: 40, bottom: 405 - 275 - 28 - (330 * 28) / 440, width: 330 }],
  ['prompt', 'square', 480, 467, r(110, 103, 335, 230), undefined, undefined, undefined, { left: 30, bottom: 467 - 308 - 28 - (320 * 28) / 440, width: 320 }],
  ['prompt', 'tall', 400, 600, r(40, 172, 335, 230), undefined, undefined, undefined, { left: 25, bottom: 600 - 372 - 28 - (330 * 28) / 440, width: 330 }],
];

describe('the approved table, row by row', () => {
  test.each(ROWS)('%s / %s', (kind, family, bw, bh, context, focus, result, badge, pill) => {
    const a = MOMENT_ARRANGEMENTS[kind][family];
    expect(a.board).toEqual({ w: bw, h: bh });
    expect(a.context).toEqual(context);
    expect(a.focus).toEqual(focus);
    expect(a.result).toEqual(result);
    expect(a.badge).toEqual(badge);
    if (pill) {
      expect(a.prompt).toMatchObject({ left: pill.left, width: pill.width });
      expect(a.prompt!.bottom).toBeCloseTo(pill.bottom, 9); // unrounded: the pill's centre on the mockup's centre line
    } else expect(a.prompt).toBeUndefined();
  });
});

describe('momentPlacement', () => {
  it('fits and centres the board', () => {
    const p = momentPlacement('floating', 1280, 960);
    expect(p.family).toBe('fourThree');
    expect(p.scale).toBeCloseTo(1280 / 480); expect(p.offsetX).toBe(0); expect(p.offsetY).toBe(0);
    const w = momentPlacement('frame', 1600, 600);
    expect(w.scale).toBeCloseTo(600 / 285); expect(w.offsetX).toBeCloseTo((1600 - 618 * 600 / 285) / 2);
    expect(w.offsetY).toBeCloseTo(0);
  });

  it('every piece is inside the canvas across the aspect sweep', () => {
    for (const kind of ['floating', 'frame', 'phone', 'prompt'] as MomentKind[])
      for (const r of [3, 2.2, 1.9, 1.78, 1.6, 1.5, 1.34, 1.15, 1.03, 1, 0.8, 0.67, 0.5]) {
        const [W, H] = r >= 1 ? [1280, Math.round(1280 / r)] : [Math.round(1080 * r), 1080];
        const p = momentPlacement(kind, W, H);
        const a = p.arrangement;
        const rects: Rect[] = [a.context, a.focus, a.result, a.badge].filter((x): x is Rect => !!x);
        if (a.prompt) {
          const h = (a.prompt.width * 56) / 440;
          rects.push({ x: a.prompt.left, y: a.board.h - a.prompt.bottom - h, w: a.prompt.width, h });
        }
        for (const b of rects) {
          const x = b.x * p.scale + p.offsetX, y = b.y * p.scale + p.offsetY;
          const msg = `${kind} ${W}x${H}`;
          expect(x, msg).toBeGreaterThanOrEqual(-1e-6);
          expect(y, msg).toBeGreaterThanOrEqual(-1e-6);
          expect(x + b.w * p.scale, msg).toBeLessThanOrEqual(W + 1e-6);
          expect(y + b.h * p.scale, msg).toBeLessThanOrEqual(H + 1e-6);
        }
      }
  });
});
