import { describe, it, expect, test } from 'vitest';
import {
  MOMENT_ARRANGEMENTS, MOMENT_FAMILIES, PHONE_ASPECT, momentFamily, momentPlacement,
  type MomentKind, type Rect,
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
    expect(MOMENT_ARRANGEMENTS.prompt.fourThree.prompt).toEqual({ left: 40, bottom: 405 - 275 - 56, width: 330 });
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
