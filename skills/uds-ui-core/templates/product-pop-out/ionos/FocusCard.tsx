import type { ReactNode } from 'react';
import { BleedInset } from './windowInset';
import { IONOS_AI_GLOW, IONOS_FLOAT_SHADOW, RADIUS_CARD, SURFACE_BASE } from './tokens';

/** The designer board's focused card: a plain white card filling a fixed box, no title row. */
export const FOCUS_PADDING = 20;

/** The box is fixed (`width` × `height`) and clips: longer (translated) content never grows the card. An AI card takes
 *  the AI glow, any other the float shadow. */
export function FocusCard({ ai, width, height, children }: {
  ai: boolean; width: number; height: number; children?: ReactNode;
}) {
  return (
    <div style={{
      position: 'relative', width, height, boxSizing: 'border-box', overflow: 'hidden', display: 'flex',
      flexDirection: 'column', alignItems: 'stretch', gap: 12, padding: FOCUS_PADDING, borderRadius: RADIUS_CARD,
      background: SURFACE_BASE, boxShadow: ai ? IONOS_AI_GLOW : IONOS_FLOAT_SHADOW,
    }}><BleedInset.Provider value={FOCUS_PADDING}>{children}</BleedInset.Provider></div>
  );
}
