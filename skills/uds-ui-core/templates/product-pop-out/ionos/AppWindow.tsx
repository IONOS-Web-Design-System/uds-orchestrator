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
 * Device mode's bleed, a share of the slot's short side on every side (R8). The catalog's `screen=` slot is the bounding
 * box of a mockup's glass, found at ≤ 512 px and printed to 0.1 %: it can sit up to 4 px (0.1 %) inside an iPad's glass
 * (top, left) and 1.2 px inside the flat phone's (right). 1.5 % covers that with room and stays under the thinnest
 * bezel (the flat phone's 24 of 543 px), where the PNG above hides it.
 */
export const DEVICE_BLEED = 0.015;
/**
 * A phone's screen corners, a share of the slot's short side. An iPad's glass corners are small (2 % of its width), so
 * a square window fills them and the bezel masks the rest; a phone's are large (13–15 %) and its body's outer corners
 * barely wider, so a square window pokes out past the body. Rasterised against the two phone mockups (837:19635 flat,
 * 837:19627 realistic) with the 1.5 % bleed, a radius of 7–14 % is clean (no glass uncovered, nothing past the body):
 * 0.11 is its middle. A slot whose long side is ≥ `PHONE_SLOT` × its short side is a phone's (the phones' 2.17; the
 * iPads' 1.33–1.43, a laptop's 1.6).
 */
export const DEVICE_PHONE_RADIUS = 0.11;
const PHONE_SLOT = 1.8;
/**
 * A phone screen's safe areas, shares of the slot's short side (R11, user 2026-11-30: "avoid the rounded corner cutting
 * out the headline or head bar"; then: the mockup is no real iPhone screen with a top component, so the safe area only
 * keeps the logo and texts from being clipped). Each is the smallest inset at which a box 16 px in from the side (the
 * bar's padding: the logo's left end, a long name's right end; a body row's text) clears the glass's corner curve by
 * 2 px, measured on both phone PNGs' alpha resampled to 200 px, 300 px and the PNG's own width (543 / 556), the worst
 * of the four corners and of the alpha and the fitted circle. The flat phone at its PNG size is the worst: the logo box
 * (9.5 px below the row's top) needs 4.95 %, the body's bottom corners 6.75 %; at 200 px the logo needs none. The need
 * grows with size (16 px is fixed, the curve scales), so a phone wider than its PNG has less than the 2 px margin.
 * Nothing opaque reaches inside either slot (the realistic phone's speaker sits in its bezel): no notch inset.
 * Top: the bar grows by it, its blue from the slot's edge, its logo and name below it. Bottom: the body ends this far
 * above the slot's edge, in the screen's white. A tablet's glass corners are 2 %: no inset.
 */
export const DEVICE_PHONE_SAFE_TOP = 0.05;
export const DEVICE_PHONE_SAFE_BOTTOM = 0.07;

/**
 * Logo and product name on ONE baseline (user ruling 2026-11-30). The bar aligns baselines: the logo, a div with no
 * text, offers its border-box bottom, which is where its letters end; the name offers its text baseline. The name's
 * line is the taller one above the baseline, so it touches the top of the row and the padding puts the shared
 * baseline at (30 + 11) / 2 = 20.5: the logo hangs from it at 9.5 → 20.5, where Figma centres it. Measured in
 * Chromium: text baseline − logo letter bottoms = −2.40 px with centred items (the name sat high), +0.10 px now.
 *
 * `device` (R8, user 2026-11-30): the window IS a device mockup's screen (an iPad's or a phone's). It sits at the
 * mockup's `screen=` slot, under the PNG, at exactly the slot's `width` × `height`, with no shadow and not the window's
 * 16 px radius (in r6-tablet-1 those corners left the slot's white showing inside the iPad's smaller glass corners): a
 * tablet-shaped slot is square, a phone-shaped one takes `DEVICE_PHONE_RADIUS`. Its surface runs edge to edge and bleeds
 * `DEVICE_BLEED` past the slot under the bezel (a concentric box behind the screen), so the glass shows no gap and
 * nothing passes the body. Bar, body and `children` keep the window's own geometry inside the slot, clipped to it.
 * A phone-shaped slot also keeps `DEVICE_PHONE_SAFE_TOP` / `_BOTTOM` clear (R11): the bar grows by the top one (its
 * blue from the slot's top edge, its logo and name below the inset), and the body ends the bottom one above the edge.
 */
export function AppWindow({ productName, width, height, device = false, children }: {
  productName: string; width: number; height: number; device?: boolean; children?: ReactNode;
}) {
  const w = Math.max(0, width);
  const h = Math.max(0, height);
  const short = Math.min(w, h);
  const phone = device && short > 0 && Math.max(w, h) >= PHONE_SLOT * short;
  // A phone's safe areas; 0 elsewhere, where bar and body are exactly the window's own.
  const top = phone ? short * DEVICE_PHONE_SAFE_TOP : 0;
  const bottom = phone ? short * DEVICE_PHONE_SAFE_BOTTOM : 0;
  const bar = (
    <div style={{
      height: top + BAR_HEIGHT, flexShrink: 0, boxSizing: 'border-box', display: 'flex', alignItems: 'baseline',
      paddingTop: top + (BAR_HEIGHT + LOGO_H) / 2 - NAME_ABOVE, paddingLeft: 16, paddingRight: 16, gap: 10, backgroundColor: ACCENT,
      overflow: 'hidden',
    }}>
      <FlatIcon svg={ionosMark} size={37.7} height={LOGO_H} colour={TEXT_INVERT} />
      <div style={{
        fontFamily: FONT_FAMILY, fontWeight: 600, fontSize: 12.5, lineHeight: `${NAME_LINE}px`,
        color: TEXT_INVERT, whiteSpace: 'nowrap', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis',
      }}>{productName}</div>
    </div>
  );
  const body = (
    <div style={{
      height: Math.max(0, height - BAR_HEIGHT - top - bottom), flexShrink: 0, position: 'relative', overflow: 'hidden',
      backgroundColor: SURFACE_BASE,
    }}>{children}</div>
  );
  if (!device) {
    return (
      <div style={{
        width, height, boxSizing: 'border-box', display: 'flex', flexDirection: 'column',
        borderRadius: RADIUS_WINDOW, backgroundColor: SURFACE_BASE, boxShadow: IONOS_FLOAT_SHADOW, overflow: 'hidden',
      }}>
        {bar}
        {body}
      </div>
    );
  }
  const b = short * DEVICE_BLEED;
  const r = phone ? short * DEVICE_PHONE_RADIUS : 0;
  return (
    <div style={{ position: 'relative', width, height, boxSizing: 'border-box' }}>
      {/* The bleed: the screen's surface, `b` larger on every side and concentric with it, behind the screen (which is
          positioned and comes later, so it paints above). Only the bezel above it ever covers it. */}
      <div style={{
        position: 'absolute', left: -b, top: -b, width: w + 2 * b, height: h + 2 * b, borderRadius: r > 0 ? r + b : 0,
        overflow: 'hidden', backgroundColor: SURFACE_BASE, pointerEvents: 'none',
      }}>
        <div style={{ height: b + top + BAR_HEIGHT, backgroundColor: ACCENT }} />
      </div>
      {/* The screen: the bar from the top edge, the body; on a phone, the empty home area (its own white) below. */}
      <div style={{
        position: 'relative', width, height, boxSizing: 'border-box', display: 'flex', flexDirection: 'column',
        borderRadius: r, overflow: 'hidden', backgroundColor: SURFACE_BASE,
      }}>
        {bar}
        {body}
      </div>
    </div>
  );
}
