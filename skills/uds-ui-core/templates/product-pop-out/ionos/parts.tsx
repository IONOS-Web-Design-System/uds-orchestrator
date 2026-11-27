/**
 * Shared IONOS pieces: skeleton bar, AI text lines, dashed AI frame, KI-Badge slot.
 * Geometry is closed (sheet values); no style passthrough.
 */
import { Img } from 'remotion';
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

/** `Visual/KI-Textlinien`: three 8px bars (radius 4), gap 8. `shimmer` 0..1 shifts only the gradient position; 0 (default) shows the sheet gradient exactly. */
export function AiTextLines({ width, shimmer = 0 }: { width: number; shimmer?: number }) {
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
