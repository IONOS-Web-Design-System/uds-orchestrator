/**
 * Shared IONOS pieces: skeleton bar, AI text lines and their shimmer clock, dashed AI frame, KI-Badge slot.
 * Geometry is closed (sheet values); no style passthrough.
 */
import { Img, useCurrentFrame, useVideoConfig } from 'remotion';
import { AI_LINE_GRADIENT_LOOP, ELEVATION_MD_FILTER, SKELETON, SUB_DARK_BAR, SUB_LIGHT_BAR } from './tokens';

const TONE = { grey: SKELETON, dark: SUB_DARK_BAR, light: SUB_LIGHT_BAR } as const;

/** `Visual/Skeleton` pill, radius 999: Typ=Text 8px (default), Typ=Titel 12px. */
export function SkeletonBar({ width, tone, height = 8 }: { width: number; tone: 'grey' | 'dark' | 'light'; height?: 8 | 12 }) {
  return (
    <div style={{ width, height, borderRadius: 999, backgroundColor: TONE[tone], flexShrink: 0 }} />
  );
}

/** Third bar of `Visual/KI-Textlinien` is a fixed 130px (240/240/130 and 225/225/130), capped at width. */
const SHORT_BAR = 130;

/** Shortest thinking-line shimmer cycle in frames (`ionos/small-format-motion.md` §3: whole cycles, each ≥ 24). */
export const AI_SHIMMER_MIN_CYCLE = 24;
/** Where each piece's thinking beat starts, as a share of the clip (§5): the card's lines (key moment, result) at
 *  15 %, InlineAiThinking's (moment in app, once its rows have landed) at 25 %. Both end at 45 %. */
export const AI_THINKING_FROM = { card: 0.15, inline: 0.25 } as const;

/**
 * The thinking-line shimmer at `frame`, the template's one in-progress animation (`ionos/small-format-motion.md`
 * §3/§5): a cosine ping-pong 0 → 1 → 0 over whole cycles (as many ≥ 24-frame cycles as fit) inside the thinking
 * beat, `from` → 45 % of the clip, the same `Math.round(D * share)` frames as the rule's `T`. Exactly 0 (the sheet
 * gradient) before and after it, so the Hold and the still rest on the sheet. When 40 % of D is under 1 s the
 * beats are compressed into D − 1 s (§5), the window with them; a window under one cycle does not shimmer.
 */
export function aiShimmerAt(frame: number, durationInFrames: number, fps: number, from: number = AI_THINKING_FROM.card): number {
  const span = 0.4 * durationInFrames < fps ? (durationInFrames - fps) / 0.6 : durationInFrames;
  const a = Math.round(span * from), b = Math.round(span * 0.45);
  const cycles = Math.floor((b - a) / AI_SHIMMER_MIN_CYCLE);
  if (cycles < 1 || frame <= a || frame >= b) return 0;
  return 0.5 - 0.5 * Math.cos((2 * Math.PI * cycles * (frame - a)) / (b - a));
}

/** `aiShimmerAt` on the composition's own frame and duration. Frame-driven only (no CSS animation): export-safe. */
export function useAiShimmer(from: number = AI_THINKING_FROM.card): number {
  const frame = useCurrentFrame();
  const { durationInFrames, fps } = useVideoConfig();
  return aiShimmerAt(frame, durationInFrames, fps, from);
}

/** `AiTextLines` on the template clock (`useAiShimmer`): what an omitted `shimmer` renders. */
export function AnimatedAiTextLines({ width, from }: { width: number; from?: number }) {
  return <AiTextLines width={width} shimmer={useAiShimmer(from)} />;
}

/**
 * `Visual/KI-Textlinien`: three 8px bars (radius 4), gap 8. With no `shimmer` the lines animate themselves
 * (`AnimatedAiTextLines`, their beat from `from`, default the card's); a number 0..1 freezes them at that phase,
 * shifting only the gradient position, and 0 shows the sheet gradient exactly. AiThinkingCard (process) and
 * InlineAiThinking pass their `shimmer` through.
 */
export function AiTextLines({ width, shimmer, from }: { width: number; shimmer?: number; from?: number }) {
  if (shimmer === undefined) return <AnimatedAiTextLines width={width} from={from} />;
  const t = Math.min(1, Math.max(0, shimmer));
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, width }}>
      {[width, width, Math.min(SHORT_BAR, width)].map((w, i) => (
        <div
          key={i}
          style={{
            width: w,
            height: 8,
            borderRadius: 4,
            backgroundImage: AI_LINE_GRADIENT_LOOP,
            backgroundSize: '200% 100%',
            backgroundPosition: `${Math.round(t * 100)}% 0%`,
          }}
        />
      ))}
    </div>
  );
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
 * KI-Badge: centre on the parent's top-right corner. The catalog PNG has no shadow, so it is added here.
 * `maxWidth/maxHeight: 'none'` is load-bearing: Tailwind preflight sets `img { max-width: 100% }`, and an
 * absolute img resolves that against its containing block. In a 0x0 anchor the badge lays out 0px wide and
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
        filter: ELEVATION_MD_FILTER,
      }}
    />
  );
}
