/**
 * The IONOS large natural cursor's sprite and hook (round 2, spec 2026-12-08 §3.1). MomentLayout draws it from its
 * `cursor` prop above every card (Task 9h: the last child of the box that hugs the focused card, in the card's px); the
 * motion is `momentCursorMotion.ts`. A composition never
 * draws or animates a cursor itself: it passes the points to MomentLayout and reads `useMomentCursor` to change its
 * controls' state (hover while the tip rests on a point, the press curve, `done` from the press's first frame) and
 * any continuous value that follows the cursor (`travel` into a point, frames `since` its `done`), on the cursor's own
 * timeline.
 */
import type { ReactNode } from 'react';
import { Img, useCurrentFrame, useVideoConfig } from 'remotion';
import { CURSOR_SIZE, cursorCarry, cursorPhases, cursorPose, type CursorPhase, type CursorPoint, type CursorRest } from './momentCursorMotion';
import { INK, SURFACE_BASE } from './tokens';

export {
  CURSOR, cursorPhases, cursorPose, type CursorAction, type CursorPhase, type CursorPoint, type CursorPose, type CursorRest,
} from './momentCursorMotion';

/** Each point's phase at the current frame: `{ hover, press, done, travel, since }` (`CursorPhase`). A slider's value
 *  is its `up` point's `travel`, a drop's progress grows from its `up` point's `since`: they follow the cursor even when
 *  the template shifts, floors or compresses the arrivals. Pass the same `still` the composition passes to MomentLayout. */
export function useMomentCursor(points: readonly CursorPoint[], still = false): CursorPhase[] {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  return cursorPhases(points, frame, durationInFrames, still);
}

/** The template's plain arrow (no `cursor.png` listed): ink with a white outline, its tip on the box's top-left. */
const ARROW = 'M0 0 L0 18 L5 13.5 L8.5 21 L11.5 19.6 L8 12.3 L14.5 12 Z';

/** Drawn by MomentLayout: the carried element, then the sprite on top. `focus` is the focused card's box on the board
 *  (its size keeps the entry outside the card; `slack`: a hugging card's top lies anywhere from `y` to `y + slack`, so
 *  `h` is its maximum), `board` the board's size, `enter` the card's entrance: the carry, which waits from frame 0,
 *  enters with the card (hidden on frame 0, so a loop's seam stays empty). `origin` is where the drawing layer has the
 *  card's top-left: by default `focus`'s x/y (a board-wide layer); MomentLayout draws it inside the box that hugs the
 *  card, `{ x: 0, y: 0 }` (Task 9h H1). `rest` (Task 9i R2): where the tip rests after the last action, in card px. */
export function MomentCursor({ points, src, size = CURSOR_SIZE, carry, focus, origin, result, rest, board, enter, still = false }: {
  points: readonly CursorPoint[];
  src?: string;
  size?: number;
  carry?: ReactNode;
  focus: { x: number; y: number; w?: number; h?: number; slack?: number };
  origin?: { x: number; y: number };
  /** The result card's horizontal extent in card px, when MomentLayout draws one: the rest keeps off it. */
  result?: { x: number; w: number };
  rest?: CursorRest;
  board: { w: number; h: number };
  enter?: { opacity: number; translateY: number };
  still?: boolean;
}) {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  if (points.length === 0) return null;
  // The pose keeps a CURSOR_SIZE sprite inside the board: any other size gets a board smaller (or larger) by the difference.
  const ctx = {
    focus, board: { w: board.w - (size - CURSOR_SIZE), h: board.h - (size - CURSOR_SIZE) }, still, ...(result ? { result } : {}),
    ...(rest ? { rest } : {}),
  };
  const pose = cursorPose(points, frame, durationInFrames, ctx);
  const held = carry ? cursorCarry(points, frame, durationInFrames, ctx) : null;
  const o = origin ?? focus;
  return (
    <>
      {held ? (
        <div style={{
          position: 'absolute', left: o.x + held.x, top: o.y + held.y + (enter?.translateY ?? 0), zIndex: 6,
          opacity: held.opacity * (enter?.opacity ?? 1),
        }}>
          {carry}
        </div>
      ) : null}
      <div style={{
        position: 'absolute', left: o.x + pose.x, top: o.y + pose.y, width: size, height: size, zIndex: 7,
        opacity: pose.opacity, transform: `scale(${pose.scale})`, transformOrigin: '0 0',
      }}>
        {src ? (
          // maxWidth/maxHeight 'none': the template CSS's `img { max-width: 100% }` would squash it (as the badge).
          <Img src={src} style={{
            position: 'absolute', left: 0, top: 0, width: size, height: size, maxWidth: 'none', maxHeight: 'none',
            objectFit: 'contain', objectPosition: '0 0',
          }} />
        ) : (
          <svg width={size} height={size} viewBox="0 0 24 24" style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }}>
            <path d={ARROW} fill={INK} stroke={SURFACE_BASE} strokeWidth={1.6} strokeLinejoin="round" />
          </svg>
        )}
      </div>
    </>
  );
}
