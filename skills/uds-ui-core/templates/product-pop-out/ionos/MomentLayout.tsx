/**
 * IONOS large-format moment layouts (canvases larger than 512 px): the designer boards `765:6226` (floating elements)
 * and `765:6210` (main frame + highlighting element), plus the phone and the AI-prompt variants of the frame layout.
 * The layout owns the canvas, the virtual board and its scale (`momentPlacement`), the arrangement per canvas shape,
 * the z-order and every entrance; the caller only fills the slots. Each slot callback receives its box in board px.
 * Round 2: the natural cursor (`cursor`, `MomentCursor.tsx`) is drawn last on the board, above every card.
 * Geometry is closed (no style/className/size passthrough); content is open; motion is frame-driven only.
 */
import type { CSSProperties, ReactNode } from 'react';
import { Easing, Img, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { PromptWindow } from '../PromptWindow';
import { MomentCursor } from './MomentCursor';
import type { CursorPoint } from './momentCursorMotion';
import { momentPlacement, type MomentKind, type Rect } from './momentGeometry';
import { ENTRANCE } from './parts';
import { MOMENT_WINDOW_INSET, WindowInset } from './windowInset';

/** The boards' navy: the canvas of every opaque IONOS large low render. */
export const MOMENT_CANVAS = '#0B2A63';

export type MomentBox = { w: number; h: number };
export type Entrance = { opacity: number; translateY: number; scale: number };
export type MomentEntrances = {
  context: Entrance; focus: Entrance; result: Entrance; badge: Entrance; prompt: Entrance;
  /** Share of the prompt text shown, 0..1. */
  typed: number;
};

/** Each entrance window as shares of the clip [from, to] (spec §5.3, §5.4). */
export const MOMENT_TIMING = {
  context: [0, 0.15],
  focus: [0.1, 0.25],
  badge: [0.18, 0.28],
  result: [0.6, 0.7],
  pill: [0, 0.11],
  typed: [0.1, 0.34],
  site: [0.4, 0.52],
} as const;
/** From 70 % of the clip every piece is at rest (the Hold); a still renders this frame. */
export const MOMENT_REST_FROM = 0.7;
/** `loop`: from 88 % the whole board fades out (the shared motion rule's exit curve), so the last frame is frame 0's
 *  empty canvas and a looping player never jump-cuts. */
export const MOMENT_LOOP_EXIT_FROM = 0.88;
const LOOP_EXIT = Easing.in(Easing.cubic);

/** Rise distances in board px. */
const FOCUS_RISE = 24;
const RESULT_RISE = 12;
const PILL_RISE = 60;
const SITE_RISE = 14;
const BADGE_FROM_SCALE = 0.6;
/** The focus card's landing, the only overshoot: out-back passes its rest once by 10 % of the rise (2.4 px of 24). */
const FOCUS_LAND = Easing.out(Easing.back(1.70158));

/** Shared by every result (frozen: a caller cannot change the next one). */
const REST: Entrance = Object.freeze({ opacity: 1, translateY: 0, scale: 1 });
const AT_REST: MomentEntrances = Object.freeze({ context: REST, focus: REST, result: REST, badge: REST, prompt: REST, typed: 1 });
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

/** 0 → 1 across a window of the clip, on `easing`. The ends are exact (the curves land an ulp off 0 and 1), so a
 *  piece is fully hidden before its window and exactly at rest after it. */
const progress = (frame: number, d: number, [from, to]: readonly [number, number], easing: (t: number) => number) => {
  const t = interpolate(frame, [from * d, to * d], [0, 1], clamp);
  return t <= 0 ? 0 : t >= 1 ? 1 : easing(t);
};
/** The entrance curve never overshoots: held inside [0, 1] against the same rounding. */
const entering = (frame: number, d: number, window: readonly [number, number]) =>
  Math.min(1, Math.max(0, progress(frame, d, window, ENTRANCE)));

/** Every entrance at `frame` of a `durationInFrames` clip. `still` (or any frame from 70 %) is the end frame. */
export function momentEntrance(layout: MomentKind, frame: number, durationInFrames: number, still = false): MomentEntrances {
  if (still || frame >= MOMENT_REST_FROM * durationInFrames) return AT_REST;
  const p = (w: readonly [number, number]) => entering(frame, durationInFrames, w);
  if (layout === 'prompt') {
    const pill = p(MOMENT_TIMING.pill);
    const site = p(MOMENT_TIMING.site);
    return {
      ...AT_REST,
      prompt: { opacity: pill, translateY: PILL_RISE * (1 - pill), scale: 1 },
      typed: progress(frame, durationInFrames, MOMENT_TIMING.typed, (t) => t),
      context: { opacity: site, translateY: SITE_RISE * (1 - site), scale: 1 },
    };
  }
  const badge = p(MOMENT_TIMING.badge);
  const result = p(MOMENT_TIMING.result);
  return {
    ...AT_REST,
    context: { opacity: p(MOMENT_TIMING.context), translateY: 0, scale: 1 },
    focus: {
      opacity: p(MOMENT_TIMING.focus),
      translateY: FOCUS_RISE * (1 - progress(frame, durationInFrames, MOMENT_TIMING.focus, FOCUS_LAND)),
      scale: 1,
    },
    badge: { opacity: badge, translateY: 0, scale: BADGE_FROM_SCALE + (1 - BADGE_FROM_SCALE) * badge },
    result: { opacity: result, translateY: RESULT_RISE * (1 - result), scale: 1 },
  };
}

/** The board's opacity on a looping render: 1 until `MOMENT_LOOP_EXIT_FROM`, then down to exactly 0 on the clip's last
 *  frame. `null` (no key at all) when it does not loop, or on a still (the end frame never fades). */
export function momentLoopExit(frame: number, durationInFrames: number, loop: boolean, still = false): number | null {
  if (!loop || still) return null;
  const end = durationInFrames - 1;
  const from = Math.min(MOMENT_LOOP_EXIT_FROM * durationInFrames, end - 1);
  if (frame <= from) return 1;
  if (frame >= end) return 0;
  return 1 - LOOP_EXIT(interpolate(frame, [from, end], [0, 1], clamp));
}

/** A slot wrapper's style: absolute at its board rect, the entrance on it; the content inside stays free. */
const slot = (rect: Rect, entrance: Entrance, zIndex: number): CSSProperties => ({
  position: 'absolute', left: rect.x, top: rect.y, width: rect.w, height: rect.h, zIndex,
  opacity: entrance.opacity, transform: `translateY(${entrance.translateY}px) scale(${entrance.scale})`,
});

const box = (r: Rect): MomentBox => ({ w: r.w, h: r.h });

/** The first `share` of the text, by characters (a pair outside the BMP is never split). */
const typedText = (text: string, share: number) => {
  const chars = Array.from(text);
  return chars.slice(0, Math.round(share * chars.length)).join('');
};

export function MomentLayout({
  layout, context, focus, result, prompt, marker, badgeSrc, transparent = false, still = false, loop = false, cursor,
}: {
  layout: MomentKind;
  context: (box: MomentBox) => ReactNode;
  focus?: (box: MomentBox) => ReactNode;
  result?: (box: MomentBox) => ReactNode;
  /** `layout="prompt"` only: the request the pill types. */
  prompt?: { text: string };
  /** `'badge'` draws the catalog ai-badge (`badgeSrc`) on the focus card's top-right corner. Ignored on `prompt`. */
  marker: 'badge' | 'none';
  badgeSrc?: string;
  transparent?: boolean;
  still?: boolean;
  /** A looping render: the board fades out over the clip's last 12 % (`momentLoopExit`). Ignored on a still. */
  loop?: boolean;
  /** The natural cursor: points in the focused card's board px (`at` = the clip fraction the tip arrives, `act` =
   *  `click`, or `down` then `up` for a drag); `src` = `staticFile('cursor.png')` when listed (else the plain arrow);
   *  `size` in board px (24); `carry` = the dragged element. Needs a `focus`; ignored on `prompt`. */
  cursor?: { points: readonly CursorPoint[]; src?: string; size?: number; carry?: ReactNode };
}) {
  const frame = useCurrentFrame();
  const { width, height, durationInFrames } = useVideoConfig();
  const { arrangement: a, scale, offsetX, offsetY } = momentPlacement(layout, width, height);
  const e = momentEntrance(layout, frame, durationInFrames, still);
  const exit = momentLoopExit(frame, durationInFrames, loop, still);
  const isPrompt = layout === 'prompt';
  return (
    <div style={{
      position: 'absolute', left: 0, top: 0, width, height, background: transparent ? 'transparent' : MOMENT_CANVAS,
    }}>
      {/* The pieces are light-scheme pieces: the board stays in the IONOS light scheme on a dark request too (a scheme
          attribute without data-brand resolves nothing). */}
      <div data-brand="ionos" data-color-scheme="light" style={{
        position: 'absolute', left: offsetX, top: offsetY, width: a.board.w, height: a.board.h,
        transform: `scale(${scale})`, transformOrigin: '0 0', ...(exit === null ? {} : { opacity: exit }),
      }}>
        {/* A BrowserWindow or plain AppWindow in the context slot insets its content by itself (T12 F7). */}
        <div style={slot(a.context, e.context, 1)}>
          <WindowInset.Provider value={MOMENT_WINDOW_INSET}>{context(box(a.context))}</WindowInset.Provider>
        </div>
        {!isPrompt && a.focus && focus ? <div style={slot(a.focus, e.focus, 2)}>{focus(box(a.focus))}</div> : null}
        {/* The result card overlaps the focused card's lower edge and the badge sits on its corner: neither without it. */}
        {!isPrompt && a.result && result && focus ? <div style={slot(a.result, e.result, 3)}>{result(box(a.result))}</div> : null}
        {!isPrompt && a.badge && marker === 'badge' && badgeSrc && focus ? (
          <div style={slot(a.badge, e.badge, 4)}>
            {/* maxWidth/maxHeight 'none': the template CSS's `img { max-width: 100% }` would squash it (BadgeSlot). */}
            <Img src={badgeSrc} style={{
              position: 'absolute', left: 0, top: 0, width: a.badge.w, height: a.badge.h, maxWidth: 'none', maxHeight: 'none',
            }} />
          </div>
        ) : null}
        {isPrompt && a.prompt && prompt ? (
          // Board-sized, so the window's own left/bottom resolve against the board (it positions itself).
          <div style={slot({ x: 0, y: 0, w: a.board.w, h: a.board.h }, e.prompt, 5)}>
            <PromptWindow variant="prompt-simple" brand="ionos" promptText={typedText(prompt.text, e.typed)}
              width={a.prompt.width} left={a.prompt.left} bottom={a.prompt.bottom} />
          </div>
        ) : null}
        {/* The cursor is the board's last child (above every card, inside the loop's fade); it acts on the focused card. */}
        {!isPrompt && a.focus && focus && cursor ? (
          <MomentCursor points={cursor.points} src={cursor.src} size={cursor.size} carry={cursor.carry}
            focus={{ x: a.focus.x, y: a.focus.y }} board={a.board} still={still} />
        ) : null}
      </div>
    </div>
  );
}
