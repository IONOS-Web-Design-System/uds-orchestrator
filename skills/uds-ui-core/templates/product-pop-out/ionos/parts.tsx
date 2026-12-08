/**
 * Shared IONOS pieces: skeleton bar, AI text lines and their thinking clock, dashed AI frame, KI-Badge slot.
 * Geometry is closed (sheet values); no style passthrough.
 */
import { Easing, Img, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { AI_LINE_GRADIENT, SKELETON, SUB_DARK_BAR, SUB_LIGHT_BAR } from './tokens';

const TONE = { grey: SKELETON, dark: SUB_DARK_BAR, light: SUB_LIGHT_BAR } as const;

/** `Visual/Skeleton` pill, radius 999: Typ=Text 8px (default), Typ=Titel 12px. */
export function SkeletonBar({ width, tone, height = 8 }: { width: number | `${number}%`; tone: 'grey' | 'dark' | 'light'; height?: 8 | 12 }) {
  return (
    <div style={{ width, height, borderRadius: 999, backgroundColor: TONE[tone], flexShrink: 0 }} />
  );
}

/** Third bar of `Visual/KI-Textlinien` is a fixed 130px (240/240/130 and 225/225/130), capped at width. */
const SHORT_BAR = 130;

/** Where each piece's thinking beat starts, as a share of the clip (`ionos/small-format-motion.md` §5): the card's
 *  lines (key moment, result) at 15 %, InlineAiThinking's (moment in app, once its rows have landed) at 25 %. Both
 *  end at 45 %. */
export const AI_THINKING_FROM = { card: 0.15, inline: 0.25 } as const;
const AI_THINKING_TO = 0.45;
/** The Hold starts at 60 % (§5): the result beat is 45 % → 60 %. */
const AI_HOLD_FROM = 0.6;

/** The entrance curve (`shared/motion-choreography.md`): each bar's write-on, the AI chat bubble's growth. */
export const ENTRANCE = Easing.bezier(0.16, 1, 0.3, 1);
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

/** The frames the rule's shares are taken of: D, or (D − 1 s) / 0.6 when 40 % of D is under 1 s (§5). */
const beatSpan = (durationInFrames: number, fps: number) =>
  (0.4 * durationInFrames < fps ? (durationInFrames - fps) / 0.6 : durationInFrames);

/** The thinking state: how much of each bar is written (0..1, 1 = the sheet's full bar) and the breath (0..1, 0 = the
 *  sheet: the card's glow and the inline block's fill at rest). */
export type AiThinkingState = { written: readonly [number, number, number]; breath: number };
/** Exactly the sheet (`Visual/KI-Textlinien` and its card or block, Figma 770:9525 / 770:9554): full bars, no breath. */
export const AI_THINKING_REST: AiThinkingState = { written: [1, 1, 1], breath: 0 };

/**
 * The thinking beat [a, b] in frames: `from` → 45 % of the clip, the same `Math.round(D * share)` frames as the rule's
 * `T`. When 40 % of D is under 1 s the beats are compressed into D − 1 s (§5), the window with them.
 */
export function aiThinkingWindow(durationInFrames: number, fps: number, from: number = AI_THINKING_FROM.card): readonly [number, number] {
  const span = beatSpan(durationInFrames, fps);
  return [Math.round(span * from), Math.round(span * AI_THINKING_TO)];
}

/** The result beat [45 %, 60 %] in frames, from the thinking beat's end to the Hold, compressed the same way: the AI
 *  `ChatBubble` grows and streams its reply in it. */
export function aiResultWindow(durationInFrames: number, fps: number): readonly [number, number] {
  const span = beatSpan(durationInFrames, fps);
  return [Math.round(span * AI_THINKING_TO), Math.round(span * AI_HOLD_FROM)];
}

/**
 * The write-on (candidate B of the R3 thinking audit) in a beat of `L` frames: each bar grows over `grow` frames, the
 * next starts `stagger` frames after it, all three are written at `end` = 2·stagger + grow ≤ L. At 30 fps grow is
 * 0.45·L within 6..18 frames and stagger ≤ 10 (the caps scale with fps, so the write-on lasts the same seconds at any
 * rate). Null under 0.4 s (12 frames at 30 fps): the lines rest.
 */
export function aiWriteOnTiming(L: number, fps: number): { grow: number; stagger: number; end: number } | null {
  const k = fps / 30;
  if (L < 12 * k) return null;
  const grow = Math.min(Math.round(18 * k), Math.max(Math.round(6 * k), Math.round(0.45 * L)));
  const stagger = Math.min(Math.round(10 * k), Math.floor((L - grow) / 2));
  return { grow, stagger, end: 2 * stagger + grow };
}

/** Breaths in a beat of `L` frames (the breathing candidate's maths, in seconds): whole cycles of ≥ 4/3 s (40 frames
 *  at 30 fps), one cycle as short as 0.8 s (24 frames); none in a shorter beat. */
export function aiBreathCycles(L: number, fps: number): number {
  const k = fps / 30;
  if (L < 24 * k) return 0;
  return Math.max(1, Math.floor(L / (40 * k)));
}

/** Each bar's written share at `t` frames into a write-on. */
function writtenAt(t: number, grow: number, stagger: number): AiThinkingState['written'] {
  const bar = (i: number) => interpolate(t, [i * stagger, i * stagger + grow], [0, 1], { easing: ENTRANCE, ...clamp });
  return [bar(0), bar(1), bar(2)];
}

/**
 * The template's one in-progress animation at `frame` (`ionos/small-format-motion.md` §3/§5), for the piece whose beat
 * starts at `from`. In the beat the bars write on left → right, one after another (`aiWriteOnTiming`), and hold full;
 * before it nothing is written. The breath is a raised cosine 0 → 1 → 0 over whole cycles (`aiBreathCycles`) across
 * the beat, exactly 0 outside it. From 45 % on, in the Hold and on the still, this is exactly `AI_THINKING_REST`.
 */
export function aiThinkingAt(frame: number, durationInFrames: number, fps: number, from: number = AI_THINKING_FROM.card): AiThinkingState {
  const [a, b] = aiThinkingWindow(durationInFrames, fps, from);
  const L = b - a;
  const timing = aiWriteOnTiming(L, fps);
  const cycles = aiBreathCycles(L, fps);
  const written = timing ? writtenAt(frame - a, timing.grow, timing.stagger) : AI_THINKING_REST.written;
  const breath = cycles && frame > a && frame < b ? 0.5 - 0.5 * Math.cos((2 * Math.PI * cycles * (frame - a)) / L) : 0;
  return { written, breath };
}

/** The full-size write-on (a 45-frame beat at 30 fps: grow 18, stagger 10, end 38) that a frozen number reads. */
const FROZEN = { grow: 18, stagger: 10, end: 38 } as const;

/** A frozen piece (the `shimmer` number): `t` is how far it is from rest, 0 = the sheet (full bars), 1 = nothing
 *  written yet, in between the write-on at that share. A frozen piece never breathes. */
export function aiThinkingFrozen(t: number): AiThinkingState {
  const u = 1 - Math.min(1, Math.max(0, t));
  return { written: writtenAt(u * FROZEN.end, FROZEN.grow, FROZEN.stagger), breath: 0 };
}

/** `aiThinkingAt` on the composition's own frame and duration. Frame-driven only (no CSS animation): export-safe. */
export function useAiThinking(from: number = AI_THINKING_FROM.card): AiThinkingState {
  const frame = useCurrentFrame();
  const { durationInFrames, fps } = useVideoConfig();
  return aiThinkingAt(frame, durationInFrames, fps, from);
}

/**
 * The three bars, each a clip (radius 4) whose width is its written share, over the bar's full-length sheet gradient:
 * the tip shows the colour the bar will rest on, and a written bar IS the sheet bar. Only `width` changes: export-safe.
 */
function drawAiTextLines(width: number, written: AiThinkingState['written']) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, width }}>
      {[width, width, Math.min(SHORT_BAR, width)].map((w, i) => (
        <div key={i} style={{ width: w * written[i], height: 8, borderRadius: 4, overflow: 'hidden' }}>
          <div style={{ width: w, height: 8, backgroundImage: AI_LINE_GRADIENT }} />
        </div>
      ))}
    </div>
  );
}

/** `AiTextLines` on the template clock (`useAiThinking`): what an omitted `shimmer` renders. */
export function AnimatedAiTextLines({ width, from }: { width: number; from?: number }) {
  return drawAiTextLines(width, useAiThinking(from).written);
}

/**
 * `Visual/KI-Textlinien`: three 8px bars (radius 4), gap 8, each its own 90° gradient #D746F5 → #FAE7FE. With no
 * `shimmer` the lines write themselves on (`AnimatedAiTextLines`, their beat from `from`, default the card's); a number
 * freezes them (`aiThinkingFrozen`: 0 = the sheet's full bars, 1 = nothing written). The prop keeps its historical
 * name: there is no shimmer any more. AiThinkingCard (process) and InlineAiThinking pass their `shimmer` through.
 */
export function AiTextLines({ width, shimmer, from }: { width: number; shimmer?: number; from?: number }) {
  if (shimmer === undefined) return <AnimatedAiTextLines width={width} from={from} />;
  return drawAiTextLines(width, aiThinkingFrozen(shimmer).written);
}

const DASH_STROKE = 1.5;

/** Dashed AI outline (`ionos-color/ai-color/primary-2`, 1.5px, dash 4 gap 3), drawn INSIDE the box. */
export function DashedAiFrame({ width, height, radius }: { width: number; height: number; radius: number }) {
  const inset = DASH_STROKE / 2;
  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      style={{ position: 'absolute', left: 0, top: 0, pointerEvents: 'none' }}
    >
      <rect
        x={inset}
        y={inset}
        width={width - DASH_STROKE}
        height={height - DASH_STROKE}
        rx={Math.max(0, radius - inset)}
        fill="none"
        stroke="#D746F5"
        strokeWidth={DASH_STROKE}
        strokeDasharray="4 3"
      />
    </svg>
  );
}

/**
 * KI-Badge: centre on the parent's top-right corner. No shadow of its own: Figma's KI-Badge has none (user ruling
 * 2026-11-30). `maxWidth/maxHeight: 'none'` is load-bearing: Tailwind preflight sets `img { max-width: 100% }`,
 * and an absolute img resolves that against its containing block. In a 0x0 anchor the badge lays out 0px wide and
 * paints nothing (same opt-out as strato-stage/styles.ts).
 */
export function BadgeSlot({ src, size }: { src?: string; size: 24 | 40 | 64 }) {
  if (!src) return null;
  return (
    <Img
      src={src}
      style={{
        position: 'absolute',
        top: -size / 2,
        right: -size / 2,
        width: size,
        height: size,
        maxWidth: 'none',
        maxHeight: 'none',
      }}
    />
  );
}
