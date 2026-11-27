import { FlatIcon } from '../promptWindow.icons';
import { aiGradient, BUTTON_BLUE, FONT_FAMILY, RADIUS_BUTTON, TEXT_INVERT } from './tokens';

/**
 * Sheet §buttons `772:9583` (`Visual/Button`). Small-format only and deliberately NOT the UDS
 * button: blue-400, radius 8, no effect, max 36 high, never sky, never pill. Width hugs the content.
 *
 * `concept="ai"` has no sheet value (spec §5.6a: only the focused AI action). Its angle comes from the
 * shared Figma gradient transform [[0.629,-0.371,0.371],[0.025,0.025,0.475]], the same way the
 * ai-tile angles arise: the gradient axis in a w×h box is (0.629/w, -0.371/h), so the CSS angle is
 * atan2(0.629 / w, 0.371 / h) (1:1 gives 59.47°, 152×112 gives 51.32°). The width hugs the label, so
 * each size uses the sheet's reference box with an icon: S 109×28 gives 23.53°, M 131×36 gives 24.98°.
 *
 * Text: the sheet trims the text box to cap height ("Leading trim CAP_HEIGHT"), so the label does the
 * same (`text-box: trim-both cap alphabetic`) and the button centres the cap height on both axes (an
 * untrimmed Overpass line box sat 1.3–1.6 px high, Chromium 149). The ellipsis clip is the padding
 * box: `CLIP_ROOM` of padding above and below reaches past umlauts and descenders, and the equal
 * negative margin keeps the layout box at cap height. lineHeight 1.25 is the untrimmed fallback.
 */
const SPEC = {
  s: { h: 28, padX: 12, gap: 6, icon: 14, font: 13, angle: 23.53, maxW: 280 },
  m: { h: 36, padX: 16, gap: 8, icon: 16, font: 15, angle: 24.98, maxW: 320 },
} as const;
const CLIP_ROOM = '0.4em';

export function IllustrationButton({ size, label, icon, concept = 'default', press = 0 }: {
  size: 's' | 'm'; label: string; icon?: string; concept?: 'default' | 'ai'; press?: number;
}) {
  const s = SPEC[size];
  const p = Math.min(1, Math.max(0, press));
  return (
    <div style={{
      height: s.h, maxWidth: s.maxW, boxSizing: 'border-box', padding: `0 ${s.padX}px`, borderRadius: RADIUS_BUTTON,
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: s.gap,
      ...(concept === 'ai' ? { background: aiGradient(s.angle) } : { backgroundColor: BUTTON_BLUE }),
      transform: `scale(${1 - 0.06 * p})`,
    }}>
      {icon ? <FlatIcon svg={icon} size={s.icon} colour={TEXT_INVERT} /> : null}
      <div style={{
        color: TEXT_INVERT, fontFamily: FONT_FAMILY, fontWeight: 600, fontSize: s.font,
        lineHeight: 1.25, textBoxTrim: 'trim-both', textBoxEdge: 'cap alphabetic',
        paddingBlock: CLIP_ROOM, marginBlock: `-${CLIP_ROOM}`,
        whiteSpace: 'nowrap', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis',
      }}>{label}</div>
    </div>
  );
}
