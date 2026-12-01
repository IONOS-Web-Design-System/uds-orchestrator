import { Children, isValidElement, type ReactNode } from 'react';
import { svgData as ionosMark } from '@ionos-web-design-system/icon/brandmark/ionos-mono-dark';
import { FlatIcon, SEND_SVG } from '../promptWindow.icons';
import {
  ACCENT, BUTTON_BLUE, FONT_FAMILY, IONOS_FLOAT_SHADOW, RADIUS_WINDOW, SKELETON, SURFACE_BASE, SURFACE_SUBTLE, SURFACE_SUBTLEST,
  TEXT_DISABLED,
  TEXT_INVERT,
} from './tokens';

/** The bar's geometry: height, wordmark box, the name's type and line, the gap and the side padding. */
type BarMetrics = {
  height: number; logoW: number; logoH: number; font: number; line: number; above: number; gap: number; padX: number;
};
/**
 * Sheet §app-window `770:9486`: a 30 px bar, the white mono brandmark as a 37.7 × 11 mask (its letters end at its
 * bottom: 151 × 44 viewBox, letters to y 43.9). The name's line: Chromium sets Overpass 12.5 px with its metrics rounded
 * (ascent 11, descent 5) and the leading split evenly, so an 18 px line reaches `above` = 12 px over its baseline and 6
 * below. That holds German capitals' accents (É 11.5 px) and the descenders (2.7 px): the name clips at its line
 * (overflow hidden, for the ellipsis).
 */
const SHEET_BAR: BarMetrics = { height: 30, logoW: 37.7, logoH: 11, font: 12.5, line: 18, above: 12, gap: 10, padX: 16 };
/**
 * The bar on a device (R21), in the device's points: a 56 pt app bar, the name at 17 pt (the iOS title size) SemiBold,
 * the wordmark at the sheet's ratio to the name (11 / 12.5: 15 pt high, 51.4 wide), 16 pt margins. Chromium rounds
 * Overpass 17 px to ascent 15 / descent 7, so a 24 px line has 16 above its baseline (É 15.7) and 8 below (g 3.6); the
 * name reaches higher than the 15 pt logo, so the shared baseline sits at padding + 16 = the bottom of the centred logo.
 */
const DEVICE_BAR: BarMetrics = { height: 56, logoW: 15 * 37.7 / 11, logoH: 15, font: 17, line: 24, above: 16, gap: 12, padX: 16 };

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
 * iPads' 1.33–1.43, a laptop's 1.6). The corners follow the slot's shape, whatever class is named.
 */
export const DEVICE_PHONE_RADIUS = 0.11;
const PHONE_SLOT = 1.8;

/** The device classes the catalog's mockups show. */
export type DeviceKind = 'phone' | 'ipad-11' | 'ipad-13';
/**
 * Each class's logical screen, short side in points (R21, user 2026-12-01: "the container, and elements, including the
 * mockup size should reflect the real world sizes"): iPhone 390 × 844 (6.1", the iPhone 12–15 class), iPad Pro 11"
 * 834 × 1194, iPad Pro 13" 1032 × 1376. The long side comes from the slot's own aspect (the catalog's slots land within
 * 0.5 % of the real ones: phones 390 × 847, iPads 834 × 1194 and 1032 × 1376), so the viewport is exactly the slot's
 * shape and fills it with no gap.
 */
export const DEVICE_LOGICAL_SHORT: Record<DeviceKind, number> = { phone: 390, 'ipad-11': 834, 'ipad-13': 1032 };
/**
 * Each class's physical screen, short side in millimetres: iPhone 15 1179 px at 460 ppi = 65.1 mm, iPad Pro 11" (M4)
 * 1668 px at 264 ppi = 160.5 mm, 13" 2064 px at 264 ppi = 198.6 mm. Two mockups shown together keep these proportions
 * (their slots' short sides in this ratio): a phone is ~0.41 × an iPad 11. Points do not (an iPhone has more per mm).
 */
export const DEVICE_SCREEN_MM: Record<DeviceKind, number> = { phone: 65.1, 'ipad-11': 160.5, 'ipad-13': 198.6 };

/**
 * A phone screen's safe areas on `device={true}` (R11, user 2026-11-30: "avoid the rounded corner cutting out the
 * headline or head bar"; then: the mockup is no real iPhone screen with a top component, so the safe area only keeps the
 * logo and texts from being clipped), shares of the slot's short side. Each is the smallest inset at which a box 16 px
 * in from the side (the bar's padding: the logo's left end, a long name's right end; a body row's text) clears the
 * glass's corner curve by 2 px, measured on both phone PNGs' alpha resampled to 200 px, 300 px and the PNG's own width
 * (543 / 556), the worst of the four corners and of the alpha and the fitted circle. The flat phone at its PNG size is
 * the worst: the logo box (9.5 px below the row's top) needs 4.95 %, the body's bottom corners 6.75 %; at 200 px the logo
 * needs none. The need grows with size (16 px is fixed, the curve scales), so a phone wider than its PNG has less than
 * the 2 px margin. Nothing opaque reaches inside either slot (the realistic phone's speaker sits in its bezel): no notch
 * inset. Top: the bar grows by it, its blue from the slot's edge, its logo and name below it. Bottom: the body ends this
 * far above the slot's edge, in the screen's white. A tablet's glass corners are 2 %: no inset.
 */
export const DEVICE_PHONE_SAFE_TOP = 0.05;
export const DEVICE_PHONE_SAFE_BOTTOM = 0.07;
/**
 * The same safe areas in the device viewport (R21), shares of the short side: there the screen is laid out in the
 * phone's 390 points and scaled whole into the slot, so a clearance is one share at every size. Measured on both phone
 * PNGs' alpha (r21/need-logical.py), clearing every bezel pixel by 2 pt, the flat phone the worst:
 * - top: the 56 pt bar's logo box (20.5 pt below the row's top, 16 pt in) needs its row 2.85 pt down (0.73 %), the
 *   name's line (19.5 pt down, its right end 16 pt in) 2.15 pt: 1 % = 3.9 pt;
 * - bottom: a box 16 pt in needs 22.6 pt (5.8 %), 12 pt in 28.2 pt: 7 % = 27.3 pt (a row 12.5 pt in, by 2 pt).
 * Top: the bar grows by it. Bottom: the body's (or the footer's) padding: its background runs to the edge.
 */
export const DEVICE_VIEWPORT_SAFE_TOP = 0.01;
export const DEVICE_VIEWPORT_SAFE_BOTTOM = 0.07;
/** A cut chat (`visibleHeight`): its newest message ends this many points above the canvas edge (R21b). */
export const CHAT_VISIBLE_MARGIN = 16;

/** The chat stack (`layout="chat"`), in the window's own units: 16 pt margins, 12 pt above and below, 8 pt between. */
const CHAT = { padY: 12, padX: 16, gap: 8 } as const;
/** The R8 skeleton bubble (ChatBubble with no `text`): 12 / 16 padding, two 8 pt bars 6 apart (160 and 110 wide), so
 *  46 pt high: the older messages a cut chat fills above its own (R21b). */
const FILLER = { bars: [160, 110], bar: 8, gap: 6, height: 12 + 8 + 6 + 8 + 12 } as const;
/** The chat's input bar: a 40 pt filled field and a 40 pt send button, 8 pt apart, 8 pt / 16 pt around them. */
const INPUT = { padY: 8, padX: 16, size: 40, gap: 8, font: 15 } as const;

const phoneShaped = (w: number, h: number) => {
  const short = Math.min(w, h);
  return short > 0 && Math.max(w, h) >= PHONE_SLOT * short;
};

/**
 * The device class of a `device` value: a class name as is; a catalog mockup slug by its name (`…ipad…13…` the
 * 13-inch, `…ipad…` the 11-inch, `…phone…` a phone); `true` or any other name by the slot's shape (a phone-shaped
 * slot a phone, else the 11-inch iPad, the default tablet). `false` / omitted: none.
 */
export function deviceKind(device: boolean | string | undefined, width: number, height: number): DeviceKind | null {
  if (device === undefined || device === false) return null;
  if (device === 'phone' || device === 'ipad-11' || device === 'ipad-13') return device;
  if (typeof device === 'string') {
    const name = device.toLowerCase();
    if (name.includes('ipad')) return /(^|[^0-9])13([^0-9]|$)/.test(name) ? 'ipad-13' : 'ipad-11';
    if (name.includes('phone')) return 'phone';
  }
  return phoneShaped(Math.max(0, width), Math.max(0, height)) ? 'phone' : 'ipad-11';
}

/**
 * The logical viewport `<AppWindow device>` lays its screen out in: the class's short side in points, the long side
 * from the slot's aspect, and the one scale (slot short side / logical short side) that maps it onto the slot exactly.
 * An empty slot keeps scale 1.
 */
export function deviceViewport(width: number, height: number, device: true | string = true):
  { kind: DeviceKind; width: number; height: number; scale: number } {
  const w = Math.max(0, width);
  const h = Math.max(0, height);
  const kind = deviceKind(device, w, h) ?? 'ipad-11';
  const short = Math.min(w, h);
  const scale = short > 0 ? short / DEVICE_LOGICAL_SHORT[kind] : 1;
  return { kind, width: w / scale, height: h / scale, scale };
}

/**
 * Logo and product name on ONE baseline (user ruling 2026-11-30). The bar aligns baselines: the logo, a div with no
 * text, offers its border-box bottom, which is where its letters end; the name offers its text baseline. The name's
 * line is the taller one above the baseline, so it touches the top of the row and the padding puts the shared
 * baseline at (bar + logo) / 2: the logo hangs from it, centred as in Figma (sheet bar: 9.5 → 20.5 of 30). Measured in
 * Chromium: text baseline − logo letter bottoms = −2.40 px with centred items (the name sat high), +0.10 px now.
 *
 * `device` (R8, user 2026-11-30): the window IS a device mockup's screen (an iPad's or a phone's). It sits at the
 * mockup's `screen=` slot, under the PNG, at exactly the slot's `width` × `height`, with no shadow and not the window's
 * 16 px radius (in r6-tablet-1 those corners left the slot's white showing inside the iPad's smaller glass corners): a
 * tablet-shaped slot is square, a phone-shaped one takes `DEVICE_PHONE_RADIUS`. Its surface runs edge to edge and bleeds
 * `DEVICE_BLEED` past the slot under the bezel (a concentric box behind the screen), so the glass shows no gap and
 * nothing passes the body. A phone-shaped slot also keeps `DEVICE_PHONE_SAFE_TOP` / `_BOTTOM` clear (R11).
 *
 * R21 (user 2026-12-01: "the screen content on a mockup screen should pay attention on the fitting in, without
 * overlapping, white space, etc. that not aligning into the screen area; and the container, and elements, including the
 * mockup size should reflect the real world sizes"): the screen is the device's logical viewport (`deviceViewport`),
 * laid out in points and scaled once from its top-left into the slot. `device` names the class (`'phone'`, `'ipad-11'`,
 * `'ipad-13'` or the mockup's catalog slug). R21b: the viewport is opt-in, on a named class or slug, or with `layout` or
 * `footer` (then `true` infers the class from the slot); `device={true}` alone keeps the pre-R21 layout above exactly,
 * so stored compositions and today's prompts render as before. In it: a 56 pt app bar, then the body,
 * which fills the rest: its one content box grows to the bottom (a dashboard's `flex: 1` or `height: '100%'` tiles the
 * screen) and never shrinks its rows (a list runs on past the bottom edge, cut there). `layout="chat"` stacks the
 * children from the bottom up above an input bar (`input`: its placeholder, else a skeleton bar); a child with
 * `from="ai"` sits on the right. `footer` pins any content below the body (in a chat, in place of the input bar).
 * `visibleHeight` (R21b, a chat on a phone the canvas edge cuts): how much of the screen, from its top, the canvas shows,
 * in slot px. The stack's newest message then ends `CHAT_VISIBLE_MARGIN` above that line, older skeleton bubbles fill
 * above it, and the input bar stays at the screen's physical bottom, cut away (a scrolled chat).
 *
 * Without `device`, `layout` or `footer`, the floating window is the sheet's, unchanged.
 */
export function AppWindow({ productName, width, height, device = false, layout, input, footer, visibleHeight, children }: {
  productName: string; width: number; height: number;
  device?: boolean | DeviceKind | (string & {});
  layout?: 'fill' | 'chat' | 'list' | 'dashboard'; input?: string; footer?: ReactNode; visibleHeight?: number; children?: ReactNode;
}) {
  const bar = (m: BarMetrics, top: number) => (
    <div style={{
      height: top + m.height, flexShrink: 0, boxSizing: 'border-box', display: 'flex', alignItems: 'baseline',
      paddingTop: top + (m.height + m.logoH) / 2 - m.above, paddingLeft: m.padX, paddingRight: m.padX, gap: m.gap,
      backgroundColor: ACCENT, overflow: 'hidden',
    }}>
      <FlatIcon svg={ionosMark} size={m.logoW} height={m.logoH} colour={TEXT_INVERT} />
      <div style={{
        fontFamily: FONT_FAMILY, fontWeight: 600, fontSize: m.font, lineHeight: `${m.line}px`,
        color: TEXT_INVERT, whiteSpace: 'nowrap', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis',
      }}>{productName}</div>
    </div>
  );
  const chat = layout === 'chat';
  const pinned = footer !== undefined ? footer : chat ? inputBar(input) : undefined;
  // The body fills what the bar and the footer leave (a flex column). Fill: one content box that grows to the bottom and
  // never shrinks (its rows keep their height and run on, cut by the edge). Chat: the stack sits on the bottom and, when
  // longer, runs off at the top under the bar; a `from="ai"` child is moved to the right. `bottom`: the safe area, kept
  // by the footer when there is one, else by the body (its padding: its background still reaches the edge).
  // `cut` (a chat on a phone the canvas edge cuts): the stack is a box from the body's top down to `cut.anchor` (capped
  // at the body: a whole screen anchors as without a cut), its messages at its bottom, `cut.fillers` older skeleton
  // bubbles above them; what does not fit runs off at the top under the bar.
  // R21d: `list` and `dashboard` fill by construction (`space`: the screen in its own units, for the fillers' count and
  // the grid's shape), as a chat's history does: the given children first, plain skeleton after them.
  const body = (bottom: number, cut: { anchor: number; fillers: number } | undefined, space: Space) => (
    <div style={{
      flex: '1 1 0', minHeight: 0, position: 'relative', overflow: 'hidden',
      backgroundColor: layout === 'dashboard' ? SURFACE_SUBTLE : SURFACE_BASE,
      display: 'flex', flexDirection: 'column', justifyContent: chat && !cut ? 'flex-end' : 'flex-start', boxSizing: 'border-box',
      paddingBottom: pinned === undefined ? bottom : 0,
    }}>
      {chat ? (
        <div style={{
          flex: '0 0 auto', display: 'flex', flexDirection: 'column', gap: CHAT.gap, padding: `${CHAT.padY}px ${CHAT.padX}px`,
          ...(cut ? { height: cut.anchor, maxHeight: '100%', boxSizing: 'border-box', justifyContent: 'flex-end' } : {}),
        }}>
          {[
            ...(cut ? fillers(cut.fillers, firstFrom(children)) : []),
            ...(Children.map(children, (c) => (isValidElement(c) && (c.props as { from?: unknown }).from === 'ai'
              ? <div style={{ alignSelf: 'flex-end', maxWidth: '100%' }}>{c}</div>
              : c)) ?? []),
          ]}
        </div>
      ) : layout === 'dashboard' ? dashboardGrid(children, space) : (
        <div style={{ flex: '1 0 auto', display: 'flex', flexDirection: 'column' }}>
          {layout === 'list' ? [...Children.toArray(children), ...rowFillers(space)] : children}
        </div>
      )}
    </div>
  );
  const foot = (bottom: number) => (pinned === undefined ? null : (
    <div style={{ flexShrink: 0, paddingBottom: bottom, backgroundColor: SURFACE_BASE }}>{pinned}</div>
  ));

  if (!device) {
    const w0 = Math.max(0, width);
    const frame = { width, height, boxSizing: 'border-box', display: 'flex', flexDirection: 'column',
      borderRadius: RADIUS_WINDOW, backgroundColor: SURFACE_BASE, boxShadow: IONOS_FLOAT_SHADOW, overflow: 'hidden' } as const;
    // The sheet's window, element for element as before R21 (two children: bar and body); a chat or a footer flows.
    if ((layout === undefined || layout === 'fill') && footer === undefined) {
      return (
        <div style={frame}>
          {bar(SHEET_BAR, 0)}
          <div style={{
            height: Math.max(0, height - SHEET_BAR.height), flexShrink: 0, position: 'relative', overflow: 'hidden',
            backgroundColor: SURFACE_BASE,
          }}>{children}</div>
        </div>
      );
    }
    return (
      <div style={frame}>
        {bar(SHEET_BAR, 0)}
        {body(0, undefined, { width: w0, height: Math.max(0, height - SHEET_BAR.height), tablet: false })}
        {foot(0)}
      </div>
    );
  }

  const w = Math.max(0, width);
  const h = Math.max(0, height);
  const short = Math.min(w, h);
  const corners = phoneShaped(w, h);
  const r = corners ? short * DEVICE_PHONE_RADIUS : 0;
  const b = short * DEVICE_BLEED;

  if (device === true && layout === undefined && footer === undefined) {
    // R21b: `device={true}` alone is the pre-R21 layout, element for element: the sheet's bar and body at the slot's own
    // pixels, R11's safe areas (`DEVICE_PHONE_SAFE_TOP` / `_BOTTOM` of the slot's short side) on a phone.
    const top = corners ? short * DEVICE_PHONE_SAFE_TOP : 0;
    const bottom = corners ? short * DEVICE_PHONE_SAFE_BOTTOM : 0;
    return (
      <div style={{ position: 'relative', width, height, boxSizing: 'border-box' }}>
        {/* The bleed: the screen's surface, `b` larger on every side and concentric with it, behind the screen (which is
            positioned and comes later, so it paints above). Only the bezel above it ever covers it. */}
        <div style={{
          position: 'absolute', left: -b, top: -b, width: w + 2 * b, height: h + 2 * b, borderRadius: r > 0 ? r + b : 0,
          overflow: 'hidden', backgroundColor: SURFACE_BASE, pointerEvents: 'none',
        }}>
          <div style={{ height: b + top + SHEET_BAR.height, backgroundColor: ACCENT }} />
        </div>
        {/* The screen: the bar from the top edge, the body; on a phone, the empty home area (its own white) below. */}
        <div style={{
          position: 'relative', width, height, boxSizing: 'border-box', display: 'flex', flexDirection: 'column',
          borderRadius: r, overflow: 'hidden', backgroundColor: SURFACE_BASE,
        }}>
          {bar(SHEET_BAR, top)}
          <div style={{
            height: Math.max(0, height - SHEET_BAR.height - top - bottom), flexShrink: 0, position: 'relative', overflow: 'hidden',
            backgroundColor: SURFACE_BASE,
          }}>{children}</div>
        </div>
      </div>
    );
  }

  const vp = deviceViewport(w, h, device);
  // The safe areas in points: the same share of the logical short side as of the slot's.
  const L = DEVICE_LOGICAL_SHORT[vp.kind];
  const top = corners ? L * DEVICE_VIEWPORT_SAFE_TOP : 0;
  const bottom = corners ? L * DEVICE_VIEWPORT_SAFE_BOTTOM : 0;
  // A cut chat: the visible line in points from the screen's top, the stack's box down to CHAT_VISIBLE_MARGIN above it
  // (its own bottom padding included), and enough skeleton bubbles to fill it from the bar down (the surplus runs off).
  let cut: { anchor: number; fillers: number } | undefined;
  if (chat && visibleHeight !== undefined && Number.isFinite(visibleHeight)) {
    const line = Math.min(Math.max(0, visibleHeight), h) / vp.scale;
    const anchor = Math.max(0, line - (top + DEVICE_BAR.height) - CHAT_VISIBLE_MARGIN + CHAT.padY);
    cut = { anchor, fillers: Math.ceil(anchor / (FILLER.height + CHAT.gap)) + 1 };
  }
  return (
    <div style={{ position: 'relative', width, height, boxSizing: 'border-box' }}>
      {/* The bleed: the screen's surface, `b` larger on every side and concentric with it, behind the screen (which is
          positioned and comes later, so it paints above). Only the bezel above it ever covers it. Its blue strip is
          the bar's height as scaled. */}
      <div style={{
        position: 'absolute', left: -b, top: -b, width: w + 2 * b, height: h + 2 * b, borderRadius: r > 0 ? r + b : 0,
        overflow: 'hidden', backgroundColor: SURFACE_BASE, pointerEvents: 'none',
      }}>
        <div style={{ height: b + (top + DEVICE_BAR.height) * vp.scale, backgroundColor: ACCENT }} />
      </div>
      {/* The screen: exactly the slot, clipped to its corners; in it the device's viewport, in points, scaled once from
          its top-left onto the slot. */}
      <div style={{
        position: 'relative', width, height, boxSizing: 'border-box', borderRadius: r, overflow: 'hidden',
        backgroundColor: SURFACE_BASE,
      }}>
        <div style={{
          width: vp.width, height: vp.height, boxSizing: 'border-box', display: 'flex', flexDirection: 'column',
          transform: `scale(${vp.scale})`, transformOrigin: '0 0',
        }}>
          {bar(DEVICE_BAR, top)}
          {body(bottom, cut, { width: vp.width, height: vp.height, tablet: vp.kind !== 'phone' })}
          {foot(bottom)}
        </div>
      </div>
    </div>
  );
}

/** The `from` of the first child that has one (a ChatBubble), else undefined. */
function firstFrom(children: ReactNode): unknown {
  const c = Children.toArray(children).find((k) => isValidElement(k) && (k.props as { from?: unknown }).from !== undefined);
  return c && isValidElement(c) ? (c.props as { from?: unknown }).from : undefined;
}

/** `n` older skeleton bubbles, oldest first, alternating, the newest unlike `next` (the first given message's `from`):
 *  the R8 skeleton bubble's shape (ChatBubble with no `text`), static, in the self bubble's grey on both sides. */
function fillers(n: number, next: unknown) {
  const newest = next === 'ai' ? 'self' : 'ai';
  const older = newest === 'ai' ? 'self' : 'ai';
  return Array.from({ length: n }, (_, i) => {
    const from = (n - 1 - i) % 2 === 0 ? newest : older;
    const ai = from === 'ai';
    return (
      <div key={`filler-${i}`} data-filler={from} style={{
        alignSelf: ai ? 'flex-end' : 'flex-start', flexShrink: 0, boxSizing: 'border-box', display: 'flex',
        flexDirection: 'column', gap: FILLER.gap, padding: `${CHAT.padY}px ${CHAT.padX}px`,
        borderRadius: ai ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
        // R21d: history in the self bubble's grey on both sides (the AI side by its corner and place), never the AI
        // gradient, so the chat's one real AI reply stands out
        backgroundColor: SURFACE_SUBTLE,
      }}>
        {FILLER.bars.map((bw, j) => (
          <div key={j} style={{ width: bw, height: FILLER.bar, borderRadius: 999, flexShrink: 0, backgroundColor: SKELETON }} />
        ))}
      </div>
    );
  });
}

/** The screen a body fills, in its own units (points in a device viewport, px in the floating window). */
type Space = { width: number; height: number; tablet: boolean };
/** The IONOS list row (the gallery's Anrufe / Posteingang rows): 72 pt on a phone, 76 on an iPad. */
const ROW = { phone: { h: 72, padX: 16, gap: 12 }, tablet: { h: 76, padX: 24, gap: 16 }, disc: 44 } as const;
const ROW_BARS = [['62%', '44%', 40], ['48%', '70%', 32], ['70%', '52%', 44], ['56%', '38%', 36], ['44%', '60%', 40]] as const;

/** R21d `layout="list"`: skeleton rows after the given ones, enough to run past the bottom from the top (the edge cuts
 *  the last, as a list cut by the screen). An icon disc, a title bar and a line bar, a trailing meta bar; no AI colour. */
function rowFillers(space: Space) {
  const r = space.tablet ? ROW.tablet : ROW.phone;
  const n = Math.ceil(space.height / r.h) + 1;
  return Array.from({ length: n }, (_, i) => {
    const [title, line, meta] = ROW_BARS[i % ROW_BARS.length]!;
    return (
      <div key={`row-filler-${i}`} data-filler="row" style={{
        height: r.h, flexShrink: 0, boxSizing: 'border-box', display: 'flex', alignItems: 'center', gap: r.gap,
        padding: `0 ${r.padX}px`, backgroundColor: SURFACE_BASE,
      }}>
        <div style={{ width: ROW.disc, height: ROW.disc, borderRadius: '50%', backgroundColor: SURFACE_SUBTLEST, flexShrink: 0 }} />
        <div style={{ flex: '1 1 0', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ width: title, height: 10, borderRadius: 999, backgroundColor: SKELETON }} />
          <div style={{ width: line, height: 8, borderRadius: 999, backgroundColor: SURFACE_SUBTLEST }} />
        </div>
        <div style={{ width: meta, height: 8, borderRadius: 999, backgroundColor: SKELETON, flexShrink: 0 }} />
      </div>
    );
  });
}

/**
 * R21d `layout="dashboard"`: a grid over the whole body, a real dashboard's shape: a stat row (4 cells on a landscape
 * iPad, else 2), then the main chart (3 of 4 columns beside a side list on a landscape iPad; full width above the side
 * list otherwise), its rows taking the height. The given children take the stat cells in order and the last of them the
 * main cell (write the stats, then the chart: the moment lands big); one child alone (a whole screen in one wrapper)
 * takes the main cell; with every cell given, they fill in order and more run on in the grid. Each cell stretches its
 * child to its height; the cells left get skeleton: stat cards, a bar chart, a list. No AI colour.
 */
function dashboardGrid(children: ReactNode, space: Space) {
  const landscape = space.tablet && space.width > space.height;
  const cols = landscape ? 4 : 2;
  const pad = space.tablet ? 24 : 16;
  const gap = space.tablet ? 16 : 12;
  const given = Children.toArray(children);
  const slots: ('stat' | 'main' | 'side')[] = [...Array<'stat'>(cols).fill('stat'), 'main', 'side'];
  // where each given child goes: one alone → the main cell; fewer than the cells → the stats in order, the last given
  // (the chart, the moment) the main cell; else every cell in order, the rest after them
  const n = given.length;
  const order = n === 1 ? [cols] : n <= cols + 1 ? [...Array.from({ length: n - 1 }, (_, i) => i), cols] : slots.map((_, i) => i);
  const placed = new Map<number, ReactNode>();
  given.forEach((c, i) => { if (i < order.length) placed.set(order[i]!, c); });
  const span = (kind: 'stat' | 'main' | 'side') => (kind === 'main' ? (landscape ? 3 : cols) : kind === 'side' ? (landscape ? 1 : cols) : 1);
  const cell = (kind: string, i: number, content: ReactNode, n?: number) => (
    <div key={`cell-${i}`} data-cell={kind} style={{
      display: 'grid', minHeight: 0, minWidth: 0, overflow: 'hidden', ...(n ? { gridColumn: `span ${n}` } : {}),
    }}>{content}</div>
  );
  const cells = slots.map((kind, i) => cell(kind, i,
    placed.get(i) ?? (kind === 'stat' ? statFiller(i, space) : kind === 'main' ? chartFiller() : sideFiller(space)),
    kind === 'stat' ? undefined : span(kind)));
  const extra = given.slice(order.length).map((c, j) => cell('extra', slots.length + j, c));
  return (
    <div style={{
      flex: '1 1 0', minHeight: 0, boxSizing: 'border-box', display: 'grid', gap, padding: pad,
      gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gridTemplateRows: landscape ? 'auto 1fr' : 'auto 1fr 1fr',
      backgroundColor: SURFACE_SUBTLE,
    }}>
      {[...cells, ...extra]}
    </div>
  );
}

const card = { backgroundColor: SURFACE_BASE, borderRadius: 16, boxSizing: 'border-box', display: 'flex', flexDirection: 'column' } as const;
const skel = (width: string | number, height: number, color: string = SKELETON) => (
  <div style={{ width, height, borderRadius: 999, backgroundColor: color, flexShrink: 0 }} />
);
function statFiller(i: number, space: Space) {
  return (
    <div data-filler="stat" style={{ ...card, padding: space.tablet ? 20 : 16, gap: 12 }}>
      {skel(['55%', '45%', '60%', '50%'][i % 4]!, 8)}
      {skel(['70%', '58%', '64%', '52%'][i % 4]!, 22)}
      {skel('34%', 8, SURFACE_SUBTLEST)}
    </div>
  );
}
function chartFiller() {
  const heights = [38, 52, 44, 68, 60, 84, 76, 92, 70, 88, 96, 80];
  return (
    <div data-filler="chart" style={{ ...card, padding: 20, gap: 16 }}>
      {skel('30%', 10)}
      <div style={{ flex: '1 1 0', minHeight: 0, display: 'flex', alignItems: 'flex-end', gap: 10 }}>
        {heights.map((h, i) => (
          <div key={i} style={{ flex: '1 1 0', height: `${h}%`, borderRadius: 6, backgroundColor: i % 3 === 2 ? SKELETON : SURFACE_SUBTLEST }} />
        ))}
      </div>
    </div>
  );
}
function sideFiller(space: Space) {
  const n = Math.ceil(space.height / 40) + 1;
  return (
    <div data-filler="side" style={{ ...card, padding: 20, gap: 14, overflow: 'hidden' }}>
      {skel('40%', 10)}
      {Array.from({ length: n }, (_, i) => (
        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
          <div style={{ width: 26, height: 26, borderRadius: '50%', backgroundColor: SURFACE_SUBTLEST, flexShrink: 0 }} />
          <div style={{ flex: '1 1 0', display: 'flex', flexDirection: 'column', gap: 6 }}>
            {skel(['78%', '64%', '70%', '58%'][i % 4]!, 8)}
            {skel(['50%', '42%', '56%', '38%'][i % 4]!, 6, SURFACE_SUBTLEST)}
          </div>
        </div>
      ))}
    </div>
  );
}

/** The chat's input bar: a filled field (IONOS: fill, no lines) with the given placeholder or a skeleton bar (no word the
 *  body does not give), and a blue send button with the paper plane. */
function inputBar(placeholder?: string) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: INPUT.gap, padding: `${INPUT.padY}px ${INPUT.padX}px` }}>
      <div style={{
        flex: '1 1 0', minWidth: 0, height: INPUT.size, boxSizing: 'border-box', borderRadius: INPUT.size / 2,
        backgroundColor: SURFACE_SUBTLE, display: 'flex', alignItems: 'center', padding: `0 ${INPUT.padX}px`,
      }}>
        {placeholder?.trim() ? (
          <div style={{
            fontFamily: FONT_FAMILY, fontSize: INPUT.font, lineHeight: '20px', color: TEXT_DISABLED, minWidth: 0,
            whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
          }}>{placeholder}</div>
        ) : (
          <div style={{ width: '45%', height: 8, borderRadius: 999, backgroundColor: SKELETON, flexShrink: 0 }} />
        )}
      </div>
      <div style={{
        width: INPUT.size, height: INPUT.size, flexShrink: 0, borderRadius: INPUT.size / 2, backgroundColor: BUTTON_BLUE,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
        <FlatIcon svg={SEND_SVG['paper-plane']} size={20} colour={TEXT_INVERT} />
      </div>
    </div>
  );
}
