import { svgData as circleCheckmark } from '@ionos-web-design-system/icon/system/filled-circle-checkmark';
import { FlatIcon } from '../promptWindow.icons';
import { FONT_FAMILY, INK, SUCCESS_FILL, SUCCESS_INK, SURFACE_SUBTLEST, TEXT_DISABLED } from './tokens';

/**
 * Sheet §status-pill `834:19620`: a small floating element showing one status, glyph + label. The sheet has two tones
 * (success `824:19556`/`824:19559`, neutral `824:19562`/`824:19565`) in two sizes (sm 24 high, lg 32), radius 999, no
 * stroke, no effect. Width hugs the label up to a cap; the label stays on one line and ellipsises.
 *
 * The glyph is UDS `filled-circle-checkmark` by default (the sheet's), or any `icon` svgData (a clock for a pending
 * status). The label is SemiBold, trimmed to cap height as the sheet's ("Leading trim CAP_HEIGHT", 8 / 10 px boxes):
 * `text-box: trim-both cap alphabetic`, centred on both axes, with `IllustrationButton`'s clip recipe (0.4em of padding
 * past cap height and baseline, an equal negative margin) so umlauts and descenders survive the ellipsis clip.
 */
const SPEC = {
  s: { h: 24, padL: 8, padR: 10, gap: 4, icon: 14, font: 12, maxW: 200 },
  l: { h: 32, padL: 10, padR: 14, gap: 6, icon: 18, font: 14, maxW: 240 },
} as const;
const TONE = {
  success: { fill: SUCCESS_FILL, glyph: SUCCESS_INK, ink: SUCCESS_INK },
  neutral: { fill: SURFACE_SUBTLEST, glyph: TEXT_DISABLED, ink: INK },
} as const;
const CLIP_ROOM = '0.4em';

export function StatusPill({ tone, size, label, icon = circleCheckmark }: {
  tone: 'success' | 'neutral'; size: 's' | 'l'; label: string; icon?: string;
}) {
  const s = SPEC[size];
  const t = TONE[tone];
  return (
    <div style={{
      height: s.h, maxWidth: s.maxW, boxSizing: 'border-box', display: 'inline-flex', alignItems: 'center', gap: s.gap,
      paddingLeft: s.padL, paddingRight: s.padR, borderRadius: 999, backgroundColor: t.fill,
    }}>
      <FlatIcon svg={icon} size={s.icon} colour={t.glyph} />
      <div style={{
        color: t.ink, fontFamily: FONT_FAMILY, fontWeight: 600, fontSize: s.font,
        lineHeight: 1.25, textBoxTrim: 'trim-both', textBoxEdge: 'cap alphabetic',
        paddingBlock: CLIP_ROOM, marginBlock: `-${CLIP_ROOM}`,
        whiteSpace: 'nowrap', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis',
      }}>{label}</div>
    </div>
  );
}
