/**
 * IONOS large-format MomentLayout geometry (pure data, no React): the approved designer arrangements per
 * layout kind and canvas-shape family, in board px (top-left positions), plus the fit-and-centre placement.
 * phone/board, phone/landscape, phone/tall and prompt/board are extrapolated, not from an approved mockup (phone/tall:
 * a 360-high phone centred on the 400×600 board with the card over its lower part, user-approved 2026-12-08).
 */

export type MomentKind = 'floating' | 'frame' | 'phone' | 'prompt';
export type MomentFamily = 'board' | 'landscape' | 'fourThree' | 'square' | 'tall';
export type Rect = { x: number; y: number; w: number; h: number };
export type MomentArrangement = {
  board: { w: number; h: number };
  context: Rect;
  focus?: Rect;
  result?: Rect;
  badge?: Rect;
  prompt?: { left: number; bottom: number; width: number };
};

/** Phone box width = round(height * PHONE_ASPECT). */
export const PHONE_ASPECT = 0.49;

/** Task 9j J1: the board's outer margin (board px). The approved table defines none, so 16 (every slot, its badge and its
 *  result card sit at least this far inside the board: the tightest is frame/board's badge at y 20). MomentLayout keeps a
 *  focused card that grows past its slot inside the board less this margin. */
export const MOMENT_SAFE_MARGIN = 16;

const FAMILIES: MomentFamily[] = ['board', 'landscape', 'fourThree', 'square', 'tall'];

const badgeOf = (f: Rect): Rect => ({ x: f.x + f.w - 20, y: f.y - 20, w: 40, h: 40 });

type Pt = [number, number];
type Board = [number, number];

function floating(board: Board, c: Pt, f: Pt, r: Pt): MomentArrangement {
  const focus = { x: f[0], y: f[1], w: 300, h: 150 };
  return {
    board: { w: board[0], h: board[1] },
    context: { x: c[0], y: c[1], w: 220, h: 92 },
    focus,
    result: { x: r[0], y: r[1], w: 272, h: 54 },
    badge: badgeOf(focus),
  };
}

function frame(board: Board, c: Pt, f: Pt): MomentArrangement {
  const focus = { x: f[0], y: f[1], w: 335, h: 206 };
  return {
    board: { w: board[0], h: board[1] },
    context: { x: c[0], y: c[1], w: 240, h: 174 },
    focus,
    badge: badgeOf(focus),
  };
}

function phone(board: Board, c: Pt, h: number, f: Pt): MomentArrangement {
  const focus = { x: f[0], y: f[1], w: 300, h: 150 };
  return {
    board: { w: board[0], h: board[1] },
    context: { x: c[0], y: c[1], w: Math.round(h * PHONE_ASPECT), h },
    focus,
    badge: badgeOf(focus),
  };
}

/** The mockup pill is 56 high at any width; the real prompt-simple is `width * 56 / 440` (PromptWindow derives it).
 *  `top` is the mockup pill's top, so the real pill is centred on the mockup pill's centre line (top + 28):
 *  bottom = board.h - top - 28 - pillHeight / 2, unrounded. */
function prompt(board: Board, c: Pt, left: number, top: number, width: number): MomentArrangement {
  return {
    board: { w: board[0], h: board[1] },
    context: { x: c[0], y: c[1], w: 335, h: 230 },
    prompt: { left, bottom: board[1] - top - 28 - (width * 56) / 440 / 2, width },
  };
}

export const MOMENT_ARRANGEMENTS: Record<MomentKind, Record<MomentFamily, MomentArrangement>> = {
  floating: {
    board: floating([618, 285], [51, 36], [255, 64], [92, 191]),
    landscape: floating([618, 348], [51, 68], [255, 96], [92, 223]),
    fourThree: floating([480, 360], [25, 60], [135, 120], [45, 246]),
    square: floating([480, 467], [30, 113], [140, 173], [50, 299]),
    tall: floating([400, 600], [25, 170], [55, 250], [25, 377]),
  },
  frame: {
    board: frame([618, 285], [35, 55], [247, 40]),
    landscape: frame([618, 348], [35, 96], [247, 81]),
    fourThree: frame([540, 405], [25, 54], [160, 144]),
    square: frame([480, 467], [25, 70], [100, 190]),
    tall: frame([400, 600], [20, 132], [30, 262]),
  },
  phone: {
    board: phone([618, 285], [110, 18], 250, [215, 80]),
    landscape: phone([618, 348], [110, 24], 300, [220, 120]),
    fourThree: phone([540, 405], [70, 45], 315, [185, 150]),
    square: phone([480, 467], [45, 70], 320, [145, 190]),
    // T12 fix round 1, U1 (user-approved): a 360-high phone centred on the board, the card over its lower part.
    tall: phone([400, 600], [112, 117], 360, [50, 333]),
  },
  prompt: {
    board: prompt([618, 285], [240, 20], 60, 200, 360),
    landscape: prompt([618, 348], [230, 56], 60, 236, 360),
    fourThree: prompt([540, 405], [150, 70], 40, 275, 330),
    square: prompt([480, 467], [110, 103], 30, 308, 320),
    tall: prompt([400, 600], [40, 172], 25, 372, 330),
  },
};

export function momentFamily(w: number, h: number): MomentFamily {
  const r = w / h;
  if (r >= 1.9) return 'board';
  if (r >= 1.6) return 'landscape';
  if (r >= 1.15) return 'fourThree';
  if (r >= 0.8) return 'square';
  return 'tall';
}

export function momentPlacement(kind: MomentKind, w: number, h: number) {
  const family = momentFamily(w, h);
  const arrangement = MOMENT_ARRANGEMENTS[kind][family];
  const scale = Math.min(w / arrangement.board.w, h / arrangement.board.h);
  return {
    family,
    arrangement,
    scale,
    offsetX: (w - arrangement.board.w * scale) / 2,
    offsetY: (h - arrangement.board.h * scale) / 2,
  };
}

export { FAMILIES as MOMENT_FAMILIES };
