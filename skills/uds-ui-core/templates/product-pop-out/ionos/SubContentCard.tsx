import type { ReactNode } from 'react';
import { SkeletonBar } from './parts';
import { RADIUS_CARD, SUB_DARK, SURFACE_SUBTLE } from './tokens';

/** Sheet §sub-content-card-dark `770:9520` / §sub-content-card-light `770:9510`: no stroke, no effect. */
const FILL = { dark: SUB_DARK, light: SURFACE_SUBTLE } as const;

/** `alignItems: 'stretch'`: a child with no width of its own fills the inner width (width − 40),
 *  so generated content spans the card; the default bars keep their explicit widths. */
export function SubContentCard({ tone, width = 260, children }: {
  tone: 'dark' | 'light'; width?: number; children?: ReactNode;
}) {
  const bar = (w: number) => Math.max(0, Math.min(w, width - 40));
  return (
    <div style={{
      width, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', alignItems: 'stretch',
      gap: 12, padding: 20, borderRadius: RADIUS_CARD, backgroundColor: FILL[tone],
    }}>
      {children ?? (
        <>
          <SkeletonBar width={bar(140)} tone={tone} height={12} />
          <SkeletonBar width={bar(220)} tone={tone} />
          <SkeletonBar width={bar(200)} tone={tone} />
          <SkeletonBar width={bar(170)} tone={tone} />
        </>
      )}
    </div>
  );
}
