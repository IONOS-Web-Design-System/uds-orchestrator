import { AI_SVG, FlatIcon } from '../promptWindow.icons';
import { copyLang, hyphenate } from './hyphenate';
import { aiGradient, FONT_FAMILY, IONOS_AI_GRADIENT, IONOS_FLOAT_SHADOW, RADIUS_CARD, TEXT_INVERT } from './tokens';

/**
 * Sheet §ai-tile `765:741` (variants M `765:742`, L `765:746`). Names one concrete AI feature.
 * The fill is the shared Figma gradient transform on each box; its CSS angle is
 * atan2(0.629 / w, 0.371 / h): 59.47° on 120×120, 51.32° on 152×112.
 * M's two-line label wraps with German hyphenation: soft hyphens from `./hyphenate` (the render's market language, or
 * `lang`). L's one clamped line stays whole: a hyphen there only ends the line before its ellipsis, which then
 * overflows the label box in Chromium.
 */
const SPEC = {
  m: { w: 120, h: 120, padY: 14, padX: 12, gap: 8, lines: 2, gradient: IONOS_AI_GRADIENT },
  l: { w: 152, h: 112, padY: 12, padX: 8, gap: 6, lines: 1, gradient: aiGradient(51.32) },
} as const;
const ICON = 32;

export function AiTile({ size, label, icon = AI_SVG['filled-sparkles'], lang }: {
  size: 'm' | 'l'; label: string; icon?: string; lang?: string;
}) {
  const s = SPEC[size];
  const language = copyLang(lang);
  return (
    <div style={{
      width: s.w, height: s.h, boxSizing: 'border-box', borderRadius: RADIUS_CARD,
      background: s.gradient, boxShadow: IONOS_FLOAT_SHADOW,
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
      gap: s.gap, padding: `${s.padY}px ${s.padX}px`,
    }}>
      <FlatIcon svg={icon} size={ICON} colour={TEXT_INVERT} />
      <div lang={language} style={{
        width: s.w - 2 * s.padX, textAlign: 'center', color: TEXT_INVERT,
        fontFamily: FONT_FAMILY, fontWeight: 600, fontSize: 15, lineHeight: 1.2,
        display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: s.lines,
        overflow: 'hidden', textOverflow: 'ellipsis', hyphens: 'manual', overflowWrap: 'anywhere',
      }}>{s.lines > 1 ? hyphenate(label, language) : label}</div>
    </div>
  );
}
