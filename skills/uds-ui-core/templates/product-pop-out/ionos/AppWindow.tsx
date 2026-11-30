import type { ReactNode } from 'react';
import { svgData as ionosMark } from '@ionos-web-design-system/icon/brandmark/ionos-mono-dark';
import { FlatIcon } from '../promptWindow.icons';
import {
  ACCENT, FONT_FAMILY, IONOS_FLOAT_SHADOW, RADIUS_WINDOW, SURFACE_BASE, TEXT_INVERT,
} from './tokens';

/** Sheet §app-window `770:9486`. The wordmark is the white mono brandmark, drawn as a mask. */
const BAR_HEIGHT = 30;
/** The wordmark's box: 37.7 × 11, its letters end at its bottom (151 × 44 viewBox, letters to y 43.9). */
const LOGO_H = 11;
/** The name's line: Chromium sets Overpass 12.5 px with its metrics rounded (ascent 11, descent 5) and the leading
 *  split evenly, so an 18 px line reaches NAME_ABOVE = 12 px above its baseline and 6 below. That holds German capitals'
 *  accents (É 11.5 px) and the descenders (2.7 px): the name clips at its line (overflow hidden, for the ellipsis). */
const NAME_LINE = 18;
const NAME_ABOVE = 12;

/**
 * Logo and product name on ONE baseline (user ruling 2026-11-30). The bar aligns baselines: the logo, a div with no
 * text, offers its border-box bottom, which is where its letters end; the name offers its text baseline. The name's
 * line is the taller one above the baseline, so it touches the top of the row and the padding puts the shared
 * baseline at (30 + 11) / 2 = 20.5: the logo hangs from it at 9.5 → 20.5, where Figma centres it. Measured in
 * Chromium: text baseline − logo letter bottoms = −2.40 px with centred items (the name sat high), +0.10 px now.
 */
export function AppWindow({ productName, width, height, children }: {
  productName: string; width: number; height: number; children?: ReactNode;
}) {
  return (
    <div style={{
      width, height, boxSizing: 'border-box', display: 'flex', flexDirection: 'column',
      borderRadius: RADIUS_WINDOW, backgroundColor: SURFACE_BASE, boxShadow: IONOS_FLOAT_SHADOW, overflow: 'hidden',
    }}>
      <div style={{
        height: BAR_HEIGHT, flexShrink: 0, boxSizing: 'border-box', display: 'flex', alignItems: 'baseline',
        paddingTop: (BAR_HEIGHT + LOGO_H) / 2 - NAME_ABOVE, paddingLeft: 16, paddingRight: 16, gap: 10, backgroundColor: ACCENT,
        overflow: 'hidden',
      }}>
        <FlatIcon svg={ionosMark} size={37.7} height={LOGO_H} colour={TEXT_INVERT} />
        <div style={{
          fontFamily: FONT_FAMILY, fontWeight: 600, fontSize: 12.5, lineHeight: `${NAME_LINE}px`,
          color: TEXT_INVERT, whiteSpace: 'nowrap', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis',
        }}>{productName}</div>
      </div>
      <div style={{
        height: Math.max(0, height - BAR_HEIGHT), flexShrink: 0, position: 'relative', overflow: 'hidden', backgroundColor: SURFACE_BASE,
      }}>{children}</div>
    </div>
  );
}
