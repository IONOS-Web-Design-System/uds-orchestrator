import { AI_SVG } from '../promptWindow.icons';
import { aiGradient, FONT_FAMILY, IONOS_AI_GRADIENT, IONOS_FLOAT_SHADOW, RADIUS_CARD, TEXT_INVERT } from './tokens';

/**
 * Sheet §ai-tile `765:741` (variants M `765:742`, L `765:746`). Names one concrete AI feature.
 * The fill is the shared Figma gradient transform on each box; its CSS angle is
 * atan2(0.629 / w, 0.371 / h): 59.47° on 120×120, 51.32° on 152×112.
 */
const SPEC = {
  m: { w: 120, h: 120, padY: 14, padX: 12, gap: 8, gradient: IONOS_AI_GRADIENT },
  l: { w: 152, h: 112, padY: 12, padX: 8, gap: 6, gradient: aiGradient(51.32) },
} as const;
const ICON = 32;
const MASK = {
  WebkitMaskSize: 'contain', maskSize: 'contain',
  WebkitMaskRepeat: 'no-repeat', maskRepeat: 'no-repeat',
  WebkitMaskPosition: 'center', maskPosition: 'center',
} as const;

export function AiTile({ size, label, icon = AI_SVG['filled-sparkles'] }: {
  size: 'm' | 'l'; label: string; icon?: string;
}) {
  const s = SPEC[size];
  return (
    <div style={{
      width: s.w, height: s.h, boxSizing: 'border-box', borderRadius: RADIUS_CARD,
      background: s.gradient, boxShadow: IONOS_FLOAT_SHADOW,
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
      gap: s.gap, padding: `${s.padY}px ${s.padX}px`,
    }}>
      <div style={{
        width: ICON, height: ICON, flexShrink: 0, backgroundColor: TEXT_INVERT,
        WebkitMaskImage: `url(${icon})`, maskImage: `url(${icon})`, ...MASK,
      }} />
      <div style={{
        width: s.w - 2 * s.padX, textAlign: 'center', color: TEXT_INVERT,
        fontFamily: FONT_FAMILY, fontWeight: 700, fontSize: 15, lineHeight: 1.2,
      }}>{label}</div>
    </div>
  );
}
