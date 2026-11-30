import { describe, it, expect } from 'vitest';
import { createElement } from 'react';
import { BrowserWindow } from '../../ionos/BrowserWindow';
import { AppWindow, DEVICE_BLEED, DEVICE_PHONE_RADIUS, DEVICE_PHONE_SAFE } from '../../ionos/AppWindow';
import { FlatIcon } from '../../promptWindow.icons';
import { ACCENT, BROWSER_DOT, IONOS_FLOAT_SHADOW, RADIUS_WINDOW, SURFACE_BASE, SURFACE_SUBTLE } from '../../ionos/tokens';
import { kids, walk, type StyledEl } from './helpers';

const style = (el: StyledEl) => el.props.style as Record<string, unknown>;
const text = (el: unknown): string =>
  walk(el).flatMap((n) => (typeof n.props.children === 'string' ? [n.props.children] : [])).join('|');

describe('BrowserWindow', () => {
  const root = BrowserWindow({ url: 'cafe-am-markt.de', width: 360, height: 260 }) as StyledEl;

  it('has the window geometry, radius and float shadow', () => {
    const s = style(root);
    expect(s.width).toBe(360);
    expect(s.height).toBe(260);
    expect(s.borderRadius).toBe(RADIUS_WINDOW);
    expect(s.boxShadow).toBe(IONOS_FLOAT_SHADOW);
    expect(s.overflow).toBe('hidden');
  });

  it('browser bar is 28px with three 8px dots and the url text', () => {
    const [bar] = kids(root);
    expect(style(bar).height).toBe(28);
    expect(style(bar).backgroundColor).toBe(SURFACE_SUBTLE);
    expect(style(bar).paddingLeft).toBe(14);
    expect(style(bar).gap).toBe(6);
    const dots = walk(bar).filter((k) => k.props.style?.borderRadius === '50%');
    expect(dots).toHaveLength(3);
    for (const d of dots) {
      expect(style(d).width).toBe(8);
      expect(style(d).height).toBe(8);
      expect(style(d).backgroundColor).toBe(BROWSER_DOT);
    }
    expect(text(bar)).toBe('cafe-am-markt.de');
  });

  it('browser content area is height - 28 and clips', () => {
    const content = kids(root)[1];
    expect(style(content).height).toBe(232);
    expect(style(content).overflow).toBe('hidden');
  });
});

describe('AppWindow', () => {
  const child = createElement('span', { id: 'x' });
  const root = AppWindow({ productName: 'Produktname', width: 360, height: 260, children: child }) as StyledEl;

  it('app header shows the product name and the wordmark', () => {
    const [bar, body] = kids(root);
    expect(style(bar).height).toBe(30);
    expect(style(bar).backgroundColor).toBe(ACCENT);
    expect(text(bar)).toBe('Produktname');
    const mark = walk(bar).find((n) => n.type === FlatIcon);
    expect(mark).toBeDefined();
    expect(mark!.props).toMatchObject({ size: 37.7, height: 11, colour: '#FFFFFF' });
    expect(String(mark!.props.svg)).toContain('data:image/svg+xml');
    expect(style(body).height).toBe(230);
    expect(style(body).overflow).toBe('hidden');
  });

  it('keeps the window geometry', () => {
    expect(style(root).borderRadius).toBe(RADIUS_WINDOW);
    expect(style(root).boxShadow).toBe(IONOS_FLOAT_SHADOW);
  });

  // R4 user ruling 2026-11-30: "the headline and logo in app window template should align in the same baseline."
  // Measured in Chromium at 4x (Remotion still): the text baseline sat 2.40 px ABOVE the logo's letter bottoms
  // (alignItems centre: a centred 16 px line puts Overpass's baseline at 18, the centred 11 px logo ends at 20.5).
  it('the logo and the product name share one baseline: the logo box\'s bottom, where its letters end', () => {
    const [bar] = kids(root);
    const s = style(bar);
    // the row aligns BASELINES: the logo (a div with no text) offers its border-box bottom, the text its own baseline
    expect(s.alignItems).toBe('baseline');
    expect(s.boxSizing).toBe('border-box');
    expect(s.paddingBottom).toBeUndefined();
    const mark = walk(bar).find((n) => n.type === FlatIcon)!;
    const logoH = mark.props.height as number;
    expect(logoH).toBe(11);
    const name = walk(bar).find((n) => n.props.children === 'Produktname')!;
    const t = style(name);
    expect(t).toMatchObject({ fontWeight: 600, fontSize: 12.5, lineHeight: '18px', overflow: 'hidden' });
    // Chromium lays the line out with Overpass's metrics rounded to whole px (upm 2000, ascent 1766, descent 766 at
    // 12.5 px: 11 and 5, measured) and splits the leading evenly, so the 18 px line reaches 12 px above its baseline.
    const size = 12.5, line = parseFloat(String(t.lineHeight));
    const asc = Math.round(1766 / 2000 * size), desc = Math.round(766 / 2000 * size);
    const above = asc + (line - asc - desc) / 2;
    expect(above).toBe(12);
    // That is above the logo's 11, so the name touches the top of the row: the shared baseline is the padding + 12.
    // The padding puts it at 20.5, the bottom of the logo where Figma centres it (9.5 → 20.5 in the 30 px bar).
    expect((s.paddingTop as number) + above).toBe((30 + logoH) / 2);
    expect(s.paddingTop).toBe(8.5);
    // The name clips (overflow hidden, for the ellipsis), so its line must hold German capitals' accents and the
    // descenders: É reaches 1842/2000 em above the baseline (11.51 px), g 426/2000 em below (2.66 px).
    expect(above).toBeGreaterThanOrEqual(1842 / 2000 * size);
    expect(line - above).toBeGreaterThanOrEqual(426 / 2000 * size);
    // ...and the line stays inside the bar
    expect((s.paddingTop as number) + line).toBeLessThanOrEqual(30);
  });
});

// R8 (user 2026-11-30, run r6-tablet-1): inside an iPad mockup's screen slot the window kept its 16 px corners and float
// shadow, so the slot's white (or the canvas) showed at the screen's corners. On a device the window IS the screen: no
// shadow, exactly the slot, its surface running edge to edge and bleeding under the bezel. A phone's screen corners are
// far rounder than an iPad's: a square window there pokes out past the phone's rounded body (the gallery's first phone
// still), so a phone-shaped slot gets rounded corners.
describe('AppWindow device mode', () => {
  const child = createElement('span', { id: 'x' });
  const parts = (W: number, H: number) => {
    const dev = AppWindow({ productName: 'Frontdesk', width: W, height: H, device: true, children: child }) as StyledEl;
    const [bleed, screen] = kids(dev);
    const [bar, body] = kids(screen);
    return { dev, bleed, screen, bar, body };
  };
  // iPad Pro 11 portrait at r6-tablet-1's size, and the flat phone's slot (detectScreenSlot on 837:19635) at 210 px wide.
  const TABLET = { W: 255, H: 365 };
  const PHONE = { W: 190.7, H: 413.6 };

  it('is exactly the slot, with no radius, no shadow and no clip of its own', () => {
    for (const { W, H } of [TABLET, PHONE]) {
      const s = style(parts(W, H).dev);
      expect(s).toMatchObject({ width: W, height: H, position: 'relative' });
      expect(s.borderRadius).toBeUndefined();
      expect(s.boxShadow).toBeUndefined();
      expect(s.overflow).toBeUndefined(); // the bleed must paint past the slot
    }
  });

  it('its surface bleeds DEVICE_BLEED of the short side past every slot edge: the bar strip blue, the rest white', () => {
    expect(DEVICE_BLEED).toBeGreaterThanOrEqual(0.01);
    expect(DEVICE_BLEED).toBeLessThanOrEqual(0.02);
    for (const [{ W, H }, safe] of [[TABLET, 0], [PHONE, DEVICE_PHONE_SAFE * PHONE.W]] as const) {
      const b = Math.min(W, H) * DEVICE_BLEED;
      const { bleed } = parts(W, H);
      expect(style(bleed)).toMatchObject({
        position: 'absolute', left: -b, top: -b, width: W + 2 * b, height: H + 2 * b, backgroundColor: SURFACE_BASE, overflow: 'hidden',
      });
      // the strip is blue for the bar's whole height, a phone's status-bar inset included (R11)
      expect(style(kids(bleed)[0]).backgroundColor).toBe(ACCENT);
      expect(style(kids(bleed)[0]).height).toBeCloseTo(b + safe + 30, 6);
    }
  });

  it('a tablet-shaped slot is square-cornered; a phone-shaped one (long side ≥ 1.8 × the short) is rounded, the bleed concentric', () => {
    const t = parts(TABLET.W, TABLET.H);
    expect(style(t.screen).borderRadius).toBe(0);
    expect(style(t.bleed).borderRadius).toBe(0);
    const p = parts(PHONE.W, PHONE.H);
    const r = DEVICE_PHONE_RADIUS * PHONE.W, b = DEVICE_BLEED * PHONE.W;
    expect(style(p.screen).borderRadius).toBeCloseTo(r, 6);
    expect(style(p.bleed).borderRadius).toBeCloseTo(r + b, 6);
    // landscape phone slots are phone-shaped too
    expect(style(parts(PHONE.H, PHONE.W).screen).borderRadius).toBeCloseTo(r, 6);
    // a 16:10 laptop screen stays square (the catalog's own mockups: the next tests)
    expect(style(parts(320, 200).screen).borderRadius).toBe(0);
  });

  it('the screen holds the bar and the body at the window\'s own geometry, and clips them to its corners', () => {
    const { screen, bar, body } = parts(TABLET.W, TABLET.H);
    expect(style(screen)).toMatchObject({ position: 'relative', width: TABLET.W, height: TABLET.H, overflow: 'hidden' });
    expect(style(bar)).toMatchObject({ height: 30, paddingTop: 8.5, backgroundColor: ACCENT });
    expect(text(bar)).toBe('Frontdesk');
    expect(style(body)).toMatchObject({ height: TABLET.H - 30, overflow: 'hidden', position: 'relative' });
    expect(walk(body).some((n) => n.props.id === 'x')).toBe(true);
    const p = parts(PHONE.W, PHONE.H);
    expect(style(p.screen)).toMatchObject({ position: 'relative', width: PHONE.W, height: PHONE.H, overflow: 'hidden' });
    expect(text(p.bar)).toBe('Frontdesk');
    expect(walk(p.body).some((n) => n.props.id === 'x')).toBe(true);
  });

  // R11 (user 2026-11-30): "the screen content for mobile device should pay a special attention on the safe area on the
  // top and bottom, avoid the rounded corner cutting out the headline or head bar". At the slot's top edge the logo and
  // name sat under the glass's corner curve (on a 543-wide flat phone 237 of their pixels fell under the bezel; at the
  // 432 board they sat 5.6 px from it) and the body's last rows ran into the bottom corners.
  describe('a phone\'s safe areas (R11)', () => {
    const safeOf = (W: number, H: number) => DEVICE_PHONE_SAFE * Math.min(W, H);

    it('a phone slot keeps DEVICE_PHONE_SAFE of its short side clear at the top and the bottom; a tablet slot none', () => {
      const p = parts(PHONE.W, PHONE.H);
      const s = safeOf(PHONE.W, PHONE.H);
      // top: the bar grows by the inset and its row (logo + name, the shared baseline) starts below it
      expect(style(p.bar).height).toBeCloseTo(s + 30, 6);
      expect(style(p.bar).paddingTop).toBeCloseTo(s + 8.5, 6);
      expect(style(p.bar).alignItems).toBe('baseline');
      // bottom: the body ends the inset above the slot's bottom edge, so bar + body + inset = the slot
      expect(style(p.body).height).toBeCloseTo(PHONE.H - 30 - 2 * s, 6);
      expect((style(p.bar).height as number) + (style(p.body).height as number) + s).toBeCloseTo(PHONE.H, 6);
      expect(style(p.body).overflow).toBe('hidden'); // rows stop at the inset, never in the corners' curve
      // the home area below the body is the screen's own white, nothing drawn there
      expect(kids(p.screen)).toHaveLength(2);
      expect(style(p.screen).backgroundColor).toBe(SURFACE_BASE);
      // a tablet is the window's own bar and body, exactly
      const t = parts(TABLET.W, TABLET.H);
      expect(style(t.bar)).toMatchObject({ height: 30, paddingTop: 8.5 });
      expect(style(t.body).height).toBe(TABLET.H - 30);
      expect(style(kids(t.bleed)[0]).height).toBeCloseTo(DEVICE_BLEED * TABLET.W + 30, 6);
      // and so is the floating window (no device)
      const [bar, body] = kids(AppWindow({ productName: 'a', width: PHONE.W, height: PHONE.H }) as StyledEl);
      expect(style(bar)).toMatchObject({ height: 30, paddingTop: 8.5 });
      expect(style(body).height).toBe(PHONE.H - 30);
    });

    it('the bar\'s blue still reaches the slot\'s top edge: no gap above it, under the corners and the bleed', () => {
      const p = parts(PHONE.W, PHONE.H);
      // the bar is the screen's first child, at its top, with nothing above it: the inset is the bar's own padding
      expect(kids(p.screen)[0]).toBe(p.bar);
      expect(style(p.screen).paddingTop).toBeUndefined();
      expect(style(p.screen).flexDirection).toBe('column');
      expect(style(p.bar)).toMatchObject({ backgroundColor: ACCENT, boxSizing: 'border-box' });
      expect(style(p.bar).marginTop).toBeUndefined();
      expect(style(p.bar).top).toBeUndefined();
      // the bleed's strip behind it is blue from b above the slot down to the bar's bottom
      const b = DEVICE_BLEED * PHONE.W;
      expect(style(p.bleed).top).toBeCloseTo(-b, 6);
      const strips = kids(p.bleed);
      expect(strips).toHaveLength(1); // the strip alone, in flow at the bleed box's top
      expect(style(strips[0]!).position).toBeUndefined();
      expect(style(strips[0]!).marginTop).toBeUndefined();
      expect(style(strips[0]!)).toMatchObject({ backgroundColor: ACCENT });
      expect(style(strips[0]!).height).toBeCloseTo(b + (style(p.bar).height as number), 6);
    });

    it('the insets scale with the slot (a share of its short side), in portrait and landscape', () => {
      // the flat phone's slot at the 432 board (210 px wide mockup), at 300 px and at its PNG's 543 px
      const sizes = [210, 300, 543].map((pw) => ({ W: 0.9076 * pw, H: 0.957 * pw * 1118 / 543 }));
      const insets = sizes.map(({ W, H }) => (style(parts(W, H).bar).height as number) - 30);
      sizes.forEach(({ W }, i) => expect(insets[i]! / W).toBeCloseTo(DEVICE_PHONE_SAFE, 9));
      expect(insets[2]! / insets[0]!).toBeCloseTo(543 / 210, 6);
      // the bar's row keeps its own 30 px at every size: only the inset scales
      sizes.forEach(({ W, H }) => expect((style(parts(W, H).bar).paddingTop as number) - safeOf(W, H)).toBeCloseTo(8.5, 6));
      // a landscape phone slot: the short side is its height
      const l = parts(PHONE.H, PHONE.W);
      expect(style(l.bar).height).toBeCloseTo(safeOf(PHONE.H, PHONE.W) + 30, 6);
      expect(style(l.body).height).toBeCloseTo(PHONE.W - 30 - 2 * DEVICE_PHONE_SAFE * PHONE.W, 6);
    });

    // Measured on both catalog phone PNGs' alpha (flood fill of the transparent glass, full resolution): how deep the
    // glass's corner curve reaches (rows until the glass spans the slot, or the fitted radius, the larger), and, on the
    // realistic phone, the Figma notch mask cut-out (837:19627: 126 × 35 at (74, 13) of 278 × 561; the PNG draws no
    // notch inside the slot, its speaker sits in the bezel). In PNG pixels at the PNG's size.
    it.each([
      ['device-phone-flat-portrait (837:19635)', 543, 1118, { x: 0.0442, y: 0.0215, w: 0.9076, h: 0.957 }, { top: 73.2, bottom: 72.2 }],
      ['device-phone-realistic-portrait (837:19627)', 556, 1122, { x: 0.0551, y: 0.0234, w: 0.8858, h: 0.9531 }, { top: 69.7, bottom: 67 }],
    ] as const)('%s: the bar\'s row starts below its corners and notch, the body ends above its bottom corners, at any size', (_slug, pngW, pngH, slot, depth) => {
      for (const scale of [210 / pngW, 300 / pngW, 1]) {
        const W = slot.w * pngW * scale, H = slot.h * pngH * scale;
        const p = parts(W, H);
        const rowTop = (style(p.bar).paddingTop as number) - 8.5; // where the bar's 30 px row begins
        const bodyEnd = (style(p.bar).height as number) + (style(p.body).height as number);
        expect(rowTop).toBeGreaterThan(depth.top * scale);
        expect(H - bodyEnd).toBeGreaterThan(depth.bottom * scale);
      }
    });

    it('DEVICE_PHONE_SAFE clears the deepest measured curve (14.9 % of the short side) and leaves the screen to the app', () => {
      expect(DEVICE_PHONE_SAFE).toBeGreaterThanOrEqual(0.155);
      expect(DEVICE_PHONE_SAFE).toBeLessThanOrEqual(0.18);
    });
  });

  // R9 (R8 review: the per-mockup band test re-checked one constant against bands copied next to it, so only a constant
  // change could fail it). Each catalog mockup's slot is built here from its measured data, the `screen=` fractions the
  // moderator's detectScreenSlot stored (catalog rows; the measurements sheet's "Device mockups" table) at its PNG's
  // size, so a re-measured or new mockup whose slot crosses the phone/tablet line fails: the iPads (1.33–1.43) square,
  // the phones (2.17) rounded to DEVICE_PHONE_RADIUS of the slot's short side.
  it.each([
    ['apple-ipad-pro-11-space-gray-portrait', 4136, 5576, { w: 0.8079, h: 0.8574 }, 'tablet'],
    ['apple-ipad-pro-11-space-gray-landscape', 5576, 4136, { w: 0.8574, h: 0.8079 }, 'tablet'],
    ['apple-ipad-pro-13-space-gray-portrait', 4896, 6264, { w: 0.8375, h: 0.873 }, 'tablet'],
    ['apple-ipad-pro-13-space-gray-landscape', 6264, 4896, { w: 0.873, h: 0.8375 }, 'tablet'],
    ['device-phone-flat-portrait (837:19635)', 543, 1118, { w: 0.9076, h: 0.957 }, 'phone'],
    ['device-phone-realistic-portrait (837:19627)', 556, 1122, { w: 0.8858, h: 0.9531 }, 'phone'],
  ] as const)('%s: its measured slot takes its device\'s corners', (_slug, pngW, pngH, slot, device) => {
    const w = slot.w * pngW, h = slot.h * pngH;
    const radius = style(parts(w, h).screen).borderRadius as number;
    if (device === 'tablet') expect(radius).toBe(0);
    else expect(radius).toBeCloseTo(DEVICE_PHONE_RADIUS * Math.min(w, h), 6);
  });

  // The R8 probe (`raster.py`) rasterised the bleed box against both phone PNGs at full size: with the 1.5 % bleed a phone
  // is clean (no glass uncovered, nothing past the body) for a corner radius of 7–14 % of the slot's short side. A
  // design bound on the constant, as DEVICE_BLEED's above, not a per-mockup measurement.
  it('DEVICE_PHONE_RADIUS sits inside the probe\'s clean band (7–14 % of the short side) with 2 points of margin', () => {
    expect(DEVICE_PHONE_RADIUS).toBeGreaterThanOrEqual(0.09);
    expect(DEVICE_PHONE_RADIUS).toBeLessThanOrEqual(0.12);
  });

  it('device omitted is today\'s floating window', () => {
    const plain = style(AppWindow({ productName: 'a', width: 255, height: 365 }) as StyledEl);
    expect(plain.borderRadius).toBe(RADIUS_WINDOW);
    expect(plain.boxShadow).toBe(IONOS_FLOAT_SHADOW);
    expect(plain.overflow).toBe('hidden');
    expect(kids(AppWindow({ productName: 'a', width: 255, height: 365 }) as StyledEl)).toHaveLength(2);
  });
});

describe('closed geometry', () => {
  it('neither window accepts a style prop', () => {
    // @ts-expect-error style is not a prop
    BrowserWindow({ url: 'a.de', width: 1, height: 40, style: { top: 1 } });
    // @ts-expect-error style is not a prop
    AppWindow({ productName: 'a', width: 1, height: 40, style: { top: 1 } });
    expect(true).toBe(true);
  });
});
