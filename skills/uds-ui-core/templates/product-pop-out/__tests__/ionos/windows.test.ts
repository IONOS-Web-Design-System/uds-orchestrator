import { describe, it, expect } from 'vitest';
import { createElement, type ReactElement } from 'react';
import { BrowserWindow } from '../../ionos/BrowserWindow';
import {
  AppWindow, CHAT_VISIBLE_MARGIN, DEVICE_BLEED, LOW_FIDELITY_MIN_SHORT, DEVICE_LOGICAL_SHORT, DEVICE_PHONE_RADIUS, DEVICE_PHONE_SAFE_BOTTOM, DEVICE_PHONE_SAFE_TOP,
  DEVICE_SCREEN_MM, DEVICE_VIEWPORT_SAFE_BOTTOM, DEVICE_VIEWPORT_SAFE_TOP, deviceKind, deviceViewport,
} from '../../ionos/AppWindow';
import { ChatBubble } from '../../ionos/ChatBubble';
import { FlatIcon, SEND_SVG } from '../../promptWindow.icons';
import {
  ACCENT, BROWSER_DOT, BUTTON_BLUE, IONOS_FLOAT_SHADOW, RADIUS_WINDOW, SKELETON, SURFACE_BASE, SURFACE_SUBTLE, SURFACE_SUBTLEST,
} from '../../ionos/tokens';
import { kids, walk, type StyledEl } from './helpers';

const style = (el: StyledEl) => el.props.style as Record<string, unknown>;
/** Any AI colour in a subtree: the AI gradient, its two stops, the pale AI fill. */
const aiColoured = (el: unknown): boolean => walk(el).some((n) => {
  const st = (n.props.style ?? {}) as Record<string, unknown>;
  return Object.values(st).some((v) => typeof v === 'string' && /gradient|#095BB1|#D746F5|#FAE7FE/i.test(v));
});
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
// R21b: `device={true}` (no class, no layout, no footer) keeps this layout exactly, so stored compositions and today's
// prompts render as before R21. This block is the pre-R21 one, verbatim.
describe('AppWindow device={true}: the pre-R21 layout, unchanged', () => {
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
    for (const [{ W, H }, safe] of [[TABLET, 0], [PHONE, DEVICE_PHONE_SAFE_TOP * PHONE.W]] as const) {
      const b = Math.min(W, H) * DEVICE_BLEED;
      const { bleed } = parts(W, H);
      expect(style(bleed)).toMatchObject({
        position: 'absolute', left: -b, top: -b, width: W + 2 * b, height: H + 2 * b, backgroundColor: SURFACE_BASE, overflow: 'hidden',
      });
      // the strip is blue for the bar's whole height, a phone's top inset included (R11)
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
  // name sat under the glass's corner curve (on a 543-wide flat phone 237 of their pixels fell under the bezel; at 300 px
  // the logo was 0.5 px from it) and the body's last rows ran into the bottom corners. Then (user): the mockup is no real
  // iPhone screen with a top component, so the safe area is only as deep as the logo and texts need.
  describe('a phone\'s safe areas (R11)', () => {
    const topOf = (W: number, H: number) => DEVICE_PHONE_SAFE_TOP * Math.min(W, H);
    const bottomOf = (W: number, H: number) => DEVICE_PHONE_SAFE_BOTTOM * Math.min(W, H);

    it('a phone slot keeps its top and bottom insets clear (shares of its short side); a tablet slot none', () => {
      const p = parts(PHONE.W, PHONE.H);
      const t0 = topOf(PHONE.W, PHONE.H), b0 = bottomOf(PHONE.W, PHONE.H);
      expect(t0).toBeGreaterThan(0);
      expect(b0).toBeGreaterThan(0);
      // top: the bar grows by the inset and its row (logo + name, the shared baseline) starts below it
      expect(style(p.bar).height).toBeCloseTo(t0 + 30, 6);
      expect(style(p.bar).paddingTop).toBeCloseTo(t0 + 8.5, 6);
      expect(style(p.bar).alignItems).toBe('baseline');
      // bottom: the body ends the bottom inset above the slot's bottom edge, so bar + body + inset = the slot
      expect(style(p.body).height).toBeCloseTo(PHONE.H - 30 - t0 - b0, 6);
      expect((style(p.bar).height as number) + (style(p.body).height as number) + b0).toBeCloseTo(PHONE.H, 6);
      expect(style(p.body).overflow).toBe('hidden'); // rows stop at the inset, never in the corners' curve
      // the strip below the body is the screen's own white, nothing drawn there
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

    it('the insets scale with the slot (shares of its short side), in portrait and landscape', () => {
      // the flat phone's slot at the 432 board (210 px wide mockup), at 300 px and at its PNG's 543 px
      const sizes = [210, 300, 543].map((pw) => ({ W: 0.9076 * pw, H: 0.957 * pw * 1118 / 543 }));
      const tops = sizes.map(({ W, H }) => (style(parts(W, H).bar).height as number) - 30);
      const bottoms = sizes.map(({ W, H }) => {
        const p = parts(W, H);
        return H - (style(p.bar).height as number) - (style(p.body).height as number);
      });
      sizes.forEach(({ W }, i) => {
        expect(tops[i]! / W).toBeCloseTo(DEVICE_PHONE_SAFE_TOP, 9);
        expect(bottoms[i]! / W).toBeCloseTo(DEVICE_PHONE_SAFE_BOTTOM, 9);
      });
      expect(tops[2]! / tops[0]!).toBeCloseTo(543 / 210, 6);
      // the bar's row keeps its own 30 px at every size: only the inset scales
      sizes.forEach(({ W, H }) => expect((style(parts(W, H).bar).paddingTop as number) - topOf(W, H)).toBeCloseTo(8.5, 6));
      // a landscape phone slot: the short side is its height
      const l = parts(PHONE.H, PHONE.W);
      expect(style(l.bar).height).toBeCloseTo(topOf(PHONE.H, PHONE.W) + 30, 6);
      expect(style(l.body).height).toBeCloseTo(PHONE.W - 30 - topOf(PHONE.H, PHONE.W) - bottomOf(PHONE.H, PHONE.W), 6);
    });

    // Measured on both catalog phone PNGs' alpha, resampled to the mockup's width (any alpha > 0 is bezel): how far from
    // the slot's top / bottom edge a point 16 px in from the side must sit to clear the bezel by 2 px, at each corner
    // (top-left: the logo's left end; top-right: a long name's ellipsised right end; bottom: a body row's text). CSS px.
    // The fitted-circle formula y = r − √((r − 2)² − (r − 16)²) gives less at every corner; this is the larger of the two.
    it.each([
      ['device-phone-flat-portrait (837:19635)', 543, 1118, { w: 0.9076, h: 0.957 }, [
        [200, { tl: 5.4, tr: 5.2, bl: 5.1, br: 4.8 }], [300, { tl: 12.1, tr: 11.4, bl: 11.5, br: 10.8 }], [543, { tl: 33.9, tr: 31.8, bl: 33.3, br: 31.3 }],
      ]],
      ['device-phone-realistic-portrait (837:19627)', 556, 1122, { w: 0.8858, h: 0.9531 }, [
        [200, { tl: 4.0, tr: 3.9, bl: 4.0, br: 3.9 }], [300, { tl: 8.4, tr: 8.0, bl: 8.2, br: 7.8 }], [556, { tl: 26.0, tr: 23.7, bl: 25.9, br: 23.5 }],
      ]],
    ] as const)('%s: the logo and name boxes and the body\'s last row clear the glass by 2 px at 200 px, 300 px and PNG size', (_slug, pngW, pngH, slot, needs) => {
      for (const [width, need] of needs) {
        const k = width / pngW;
        const W = slot.w * pngW * k, H = slot.h * pngH * k;
        const p = parts(W, H);
        const s = style(p.bar);
        // the boxes sit 16 px in from either side: the measurement's premise
        expect(s).toMatchObject({ paddingLeft: 16, paddingRight: 16 });
        const rowTop = (s.paddingTop as number) - 8.5; // the bar's 30 px row
        expect(rowTop + 9.5).toBeGreaterThanOrEqual(need.tl); // the logo's box: 9.5 → 20.5 in the row
        expect(rowTop + 8.5).toBeGreaterThanOrEqual(need.tr); // the name's 18 px line box: 8.5 → 26.5
        const bodyEnd = (s.height as number) + (style(p.body).height as number);
        expect(H - bodyEnd).toBeGreaterThanOrEqual(Math.max(need.bl, need.br));
      }
    });

    it('the insets are the measured worst cases (flat phone, PNG size: top 4.95 %, bottom 6.75 %), not a status bar', () => {
      expect(DEVICE_PHONE_SAFE_TOP).toBeGreaterThanOrEqual(0.0495);
      expect(DEVICE_PHONE_SAFE_TOP).toBeLessThanOrEqual(0.07);
      expect(DEVICE_PHONE_SAFE_BOTTOM).toBeGreaterThanOrEqual(0.0675);
      expect(DEVICE_PHONE_SAFE_BOTTOM).toBeLessThanOrEqual(0.09);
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

// R8 (user 2026-11-30, run r6-tablet-1): inside an iPad mockup's screen slot the window kept its 16 px corners and float
// shadow, so the slot's white (or the canvas) showed at the screen's corners. On a device the window IS the screen: no
// shadow, exactly the slot, its surface running edge to edge and bleeding under the bezel. A phone's screen corners are
// far rounder than an iPad's: a square window there pokes out past the phone's rounded body (the gallery's first phone
// still), so a phone-shaped slot gets rounded corners.
// R21 (user 2026-12-01): "the screen content on a mockup screen should pay attention on the fitting in, without
// overlapping, white space, etc. that not aligning into the screen area; and the container, and elements, including the
// mockup size should reflect the real world sizes". The screen is now the device's own logical viewport (iPhone 390 pt,
// iPad Pro 11" 834 pt, 13" 1032 pt on the short side, the long side from the slot's aspect), laid out in points and
// scaled once into the slot; its bar is a 56 pt app bar; its body fills the rest (a chat stacks from the bottom above an
// input bar).
describe('AppWindow device viewport (R21: a class or slug named, or layout / footer used)', () => {
  const child = createElement('span', { id: 'x' });
  type Props = Parameters<typeof AppWindow>[0];
  const parts = (W: number, H: number, more: Partial<Props> = {}) => {
    // the class the slot implies, named: the viewport is opt-in (R21b)
    // R21f: the real-point viewport is high fidelity (uds-interface); this block pins it
    const dev = AppWindow({ productName: 'Frontdesk', width: W, height: H, device: deviceKind(true, W, H) ?? 'ipad-11', fidelity: 'high', children: child, ...more }) as StyledEl;
    const [bleed, screen] = kids(dev);
    const [viewport] = kids(screen);
    const [bar, body, footer] = kids(viewport);
    return { dev, bleed, screen, viewport, bar, body, footer };
  };
  // iPad Pro 11 portrait at r6-tablet-1's size, and the flat phone's slot (detectScreenSlot on 837:19635) at 210 px wide.
  const TABLET = { W: 255, H: 365 };
  const PHONE = { W: 190.7, H: 413.6 };
  const scaleOf = (el: StyledEl) => {
    const m = /^scale\(([0-9.eE+-]+)\)$/.exec(String(style(el).transform));
    expect(m).not.toBeNull();
    return Number(m![1]);
  };

  it('is exactly the slot, with no radius, no shadow and no clip of its own', () => {
    for (const { W, H } of [TABLET, PHONE]) {
      const s = style(parts(W, H).dev);
      expect(s).toMatchObject({ width: W, height: H, position: 'relative' });
      expect(s.borderRadius).toBeUndefined();
      expect(s.boxShadow).toBeUndefined();
      expect(s.overflow).toBeUndefined(); // the bleed must paint past the slot
    }
  });

  it('its surface bleeds DEVICE_BLEED of the short side past every slot edge: the bar strip blue (the scaled bar), the rest white', () => {
    expect(DEVICE_BLEED).toBeGreaterThanOrEqual(0.01);
    expect(DEVICE_BLEED).toBeLessThanOrEqual(0.02);
    for (const { W, H } of [TABLET, PHONE]) {
      const b = Math.min(W, H) * DEVICE_BLEED;
      const { bleed, viewport, bar } = parts(W, H);
      expect(style(bleed)).toMatchObject({
        position: 'absolute', left: -b, top: -b, width: W + 2 * b, height: H + 2 * b, backgroundColor: SURFACE_BASE, overflow: 'hidden',
      });
      expect(style(kids(bleed)[0]).backgroundColor).toBe(ACCENT);
      expect(style(kids(bleed)[0]).height).toBeCloseTo(b + (style(bar).height as number) * scaleOf(viewport), 6);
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

  it('the screen is the slot, clips to its corners, and holds one viewport with the bar, the body and the children', () => {
    for (const { W, H } of [TABLET, PHONE]) {
      const { screen, viewport, bar, body } = parts(W, H);
      expect(style(screen)).toMatchObject({ position: 'relative', width: W, height: H, overflow: 'hidden', backgroundColor: SURFACE_BASE });
      expect(kids(screen)).toHaveLength(1);
      expect(style(viewport)).toMatchObject({ display: 'flex', flexDirection: 'column' });
      expect(style(bar).backgroundColor).toBe(ACCENT);
      expect(text(bar)).toBe('Frontdesk');
      expect(style(body)).toMatchObject({ overflow: 'hidden', position: 'relative' });
      expect(walk(body).some((n) => n.props.id === 'x')).toBe(true);
    }
  });

  describe('the logical viewport (R21)', () => {
    it('each device class has its real logical short side: iPhone 390 pt, iPad Pro 11" 834 pt, iPad Pro 13" 1032 pt', () => {
      expect(DEVICE_LOGICAL_SHORT).toEqual({ phone: 390, 'ipad-11': 834, 'ipad-13': 1032 });
    });

    it('each class\'s physical screen (short side, mm) sizes two mockups shown together: a phone ~0.41 × an iPad 11', () => {
      // iPhone 15: 1179 px at 460 ppi; iPad Pro 11" (M4): 1668 px at 264 ppi; 13": 2064 px at 264 ppi
      expect(DEVICE_SCREEN_MM.phone).toBeCloseTo(1179 / 460 * 25.4, 1);
      expect(DEVICE_SCREEN_MM['ipad-11']).toBeCloseTo(1668 / 264 * 25.4, 1);
      expect(DEVICE_SCREEN_MM['ipad-13']).toBeCloseTo(2064 / 264 * 25.4, 1);
      const ratio = DEVICE_SCREEN_MM.phone / DEVICE_SCREEN_MM['ipad-11'];
      expect(ratio).toBeGreaterThan(0.4);
      expect(ratio).toBeLessThan(0.42);
    });

    it('the class: named, from a catalog slug, or (device = true / an unknown name) from the slot\'s shape', () => {
      expect(deviceKind('phone', 834, 1194)).toBe('phone');
      expect(deviceKind('ipad-11', 190, 413)).toBe('ipad-11');
      expect(deviceKind('ipad-13', 100, 100)).toBe('ipad-13');
      expect(deviceKind('device-phone-flat-portrait', 300, 300)).toBe('phone');
      expect(deviceKind('device-phone-realistic-portrait', 300, 300)).toBe('phone');
      expect(deviceKind('apple-ipad-pro-11-space-gray-landscape', 300, 300)).toBe('ipad-11');
      expect(deviceKind('apple-ipad-pro-13-space-gray-portrait', 300, 300)).toBe('ipad-13');
      expect(deviceKind('apple-ipad-pro-13-space-gray-landscape', 300, 300)).toBe('ipad-13');
      // true: a phone-shaped slot (long ≥ 1.8 × short, short / long ≤ 0.556) is a phone, else the 11-inch iPad
      expect(deviceKind(true, PHONE.W, PHONE.H)).toBe('phone');
      expect(deviceKind(true, PHONE.H, PHONE.W)).toBe('phone');
      expect(deviceKind(true, TABLET.W, TABLET.H)).toBe('ipad-11');
      expect(deviceKind(true, 320, 200)).toBe('ipad-11');
      expect(deviceKind('some-laptop', TABLET.W, TABLET.H)).toBe('ipad-11');
      expect(deviceKind(false, PHONE.W, PHONE.H)).toBeNull();
      expect(deviceKind(undefined, PHONE.W, PHONE.H)).toBeNull();
    });

    // Every catalog mockup at its PNG size and at a 432 tile (the mockup ~300 px on its long side). The logical long
    // side comes from the slot's own aspect, so it lands on the real device's within 0.5 %.
    it.each([
      ['apple-ipad-pro-11-space-gray-portrait', 4136, 5576, { w: 0.8079, h: 0.8574 }, 'ipad-11', 834, 1194],
      ['apple-ipad-pro-11-space-gray-landscape', 5576, 4136, { w: 0.8574, h: 0.8079 }, 'ipad-11', 1194, 834],
      ['apple-ipad-pro-13-space-gray-portrait', 4896, 6264, { w: 0.8375, h: 0.873 }, 'ipad-13', 1032, 1376],
      ['apple-ipad-pro-13-space-gray-landscape', 6264, 4896, { w: 0.873, h: 0.8375 }, 'ipad-13', 1376, 1032],
      ['device-phone-flat-portrait', 543, 1118, { w: 0.9076, h: 0.957 }, 'phone', 390, 844],
      ['device-phone-realistic-portrait', 556, 1122, { w: 0.8858, h: 0.9531 }, 'phone', 390, 844],
    ] as const)('%s: the viewport is the device\'s points, scaled by slot / logical into exactly the slot', (slug, pngW, pngH, slot, kind, realW, realH) => {
      for (const k of [1, 300 / Math.max(pngW, pngH)]) {
        const w = slot.w * pngW * k, h = slot.h * pngH * k;
        // device = true infers phone or the default 11-inch tablet from the slot's shape: the named slug is exact
        const inferred = kind === 'phone' ? 'phone' : 'ipad-11';
        expect(deviceViewport(w, h, true).kind).toBe(inferred);
        expect(deviceViewport(w, h, true).scale).toBeCloseTo(Math.min(w, h) / DEVICE_LOGICAL_SHORT[inferred], 9);
        for (const device of [slug, kind] as const) {
          const v = deviceViewport(w, h, device);
          expect(v.kind).toBe(kind);
          expect(Math.min(v.width, v.height)).toBeCloseTo(DEVICE_LOGICAL_SHORT[kind], 6);
          expect(v.width / realW).toBeGreaterThan(0.995);
          expect(v.width / realW).toBeLessThan(1.005);
          expect(v.height / realH).toBeGreaterThan(0.995);
          expect(v.height / realH).toBeLessThan(1.005);
          expect(v.scale).toBeCloseTo(Math.min(w, h) / DEVICE_LOGICAL_SHORT[kind], 9);
          // the element: the viewport's box in points, one uniform scale from the top-left: exactly the slot
          const { viewport, screen } = parts(w, h, { device });
          const s = style(viewport);
          expect(s).toMatchObject({ transformOrigin: '0 0', boxSizing: 'border-box' });
          expect(s.position).toBeUndefined();
          expect(s.left).toBeUndefined();
          expect(s.top).toBeUndefined();
          expect(s.margin).toBeUndefined();
          expect(scaleOf(viewport)).toBeCloseTo(v.scale, 9);
          expect((s.width as number) * scaleOf(viewport)).toBeCloseTo(w, 6);
          expect((s.height as number) * scaleOf(viewport)).toBeCloseTo(h, 6);
          expect(style(screen)).toMatchObject({ width: w, height: h });
        }
      }
    });

    it('the bar is a 56 pt app bar in points: the name at 17 pt, the wordmark 15 pt high, logo and name on one baseline', () => {
      for (const { W, H } of [TABLET, PHONE]) {
        const { bar } = parts(W, H);
        const s = style(bar);
        const top = (s.height as number) - 56;
        expect(top).toBeGreaterThanOrEqual(0);
        expect(s).toMatchObject({ alignItems: 'baseline', boxSizing: 'border-box', paddingLeft: 16, paddingRight: 16 });
        const mark = walk(bar).find((n) => n.type === FlatIcon)!;
        expect(mark.props).toMatchObject({ height: 15, colour: '#FFFFFF' });
        expect(mark.props.size as number).toBeCloseTo(15 * 37.7 / 11, 6); // the sheet's 37.7 × 11 wordmark
        const name = walk(bar).find((n) => n.props.children === 'Frontdesk')!;
        const t = style(name);
        expect(t).toMatchObject({ fontWeight: 600, fontSize: 17, lineHeight: '24px', overflow: 'hidden', textOverflow: 'ellipsis' });
        // Chromium rounds Overpass 17 px to ascent 15 / descent 7; a 24 px line splits 2 px of leading: 16 above the
        // baseline. The name reaches higher than the 15 pt logo, so the shared baseline is padding + 16: the logo's
        // bottom when the logo is centred in the 56 pt bar ((56 + 15) / 2 = 35.5 below the inset).
        const asc = Math.round(1766 / 2000 * 17), desc = Math.round(766 / 2000 * 17);
        const above = asc + (24 - asc - desc) / 2;
        expect(above).toBe(16);
        expect((s.paddingTop as number) - top + above).toBeCloseTo((56 + 15) / 2, 9);
        expect(above).toBeGreaterThanOrEqual(1842 / 2000 * 17); // É
        expect(24 - above).toBeGreaterThanOrEqual(426 / 2000 * 17); // g
        expect((s.paddingTop as number) - top + 24).toBeLessThanOrEqual(56);
      }
    });

    it('the body fills the rest by construction: a flex column whose one content box grows to the bottom and never shrinks its rows', () => {
      for (const { W, H } of [TABLET, PHONE]) {
        const { viewport, body } = parts(W, H);
        expect(kids(viewport)).toHaveLength(2); // bar, body: no footer unless asked
        expect(style(body)).toMatchObject({
          flex: '1 1 0', minHeight: 0, display: 'flex', flexDirection: 'column', justifyContent: 'flex-start', boxSizing: 'border-box',
          backgroundColor: SURFACE_BASE,
        });
        const [content] = kids(body);
        expect(kids(body)).toHaveLength(1);
        // grows to fill (a dashboard's flex: 1 / height: 100 % tiles the screen), never shrinks (rows keep their height
        // and run on past the bottom, cut there)
        expect(style(content)).toMatchObject({ flex: '1 0 auto', display: 'flex', flexDirection: 'column' });
        expect(walk(content).some((n) => n.props.id === 'x')).toBe(true);
      }
    });

    it('a footer (any) is pinned below the body, its white running to the bottom edge', () => {
      const foot = createElement('span', { id: 'foot' });
      for (const { W, H } of [TABLET, PHONE]) {
        const { viewport, body, footer } = parts(W, H, { footer: foot });
        expect(kids(viewport)).toHaveLength(3);
        expect(style(footer)).toMatchObject({ flexShrink: 0, backgroundColor: SURFACE_BASE });
        expect(walk(footer).some((n) => n.props.id === 'foot')).toBe(true);
        expect(style(body).paddingBottom).toBe(0); // the footer keeps the bottom safe area, not the body
      }
    });

    describe('layout="chat"', () => {
      const self1 = createElement(ChatBubble, { from: 'self', text: 'Haben Sie samstags geöffnet?' });
      const ai1 = createElement(ChatBubble, { from: 'ai', text: 'Ja, 9–14 Uhr.' });
      const self2 = createElement(ChatBubble, { from: 'self' });
      const chat = (W: number, H: number, more: Partial<Props> = {}) =>
        parts(W, H, { layout: 'chat', children: [self1, ai1, self2], ...more });

      it('the messages stack from the bottom up, oldest first, above the input bar; a long chat runs off under the bar at the top', () => {
        for (const { W, H } of [TABLET, PHONE]) {
          const { viewport, body, footer } = chat(W, H);
          expect(kids(viewport)).toHaveLength(3); // bar, messages, input bar
          // justify-content flex-end: messages sit on the body's bottom; with more than fit, they overflow at its TOP
          // (under the bar), the newest staying just above the input bar
          expect(style(body)).toMatchObject({ flex: '1 1 0', minHeight: 0, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', overflow: 'hidden' });
          const [stack] = kids(body);
          expect(kids(body)).toHaveLength(1);
          expect(style(stack)).toMatchObject({ flex: '0 0 auto', display: 'flex', flexDirection: 'column' });
          expect(style(stack).gap).toBe(8);
          expect(style(stack).padding).toBe('12px 16px');
          // order kept: the last child is the newest, at the bottom
          const order = walk(stack).filter((n) => n.type === ChatBubble).map((n) => n.props);
          expect(order).toEqual([self1.props, ai1.props, self2.props]);
          expect(footer).toBeDefined();
        }
      });

      it('the AI reply sits on the right, the person\'s message on the left (a child\'s `from`)', () => {
        const { body } = chat(PHONE.W, PHONE.H);
        const items = kids(kids(body)[0]!);
        expect(items).toHaveLength(3);
        // the AI bubble is wrapped to the right edge; the self ones stay as given (fit-content, at the left). Children.map
        // re-keys the elements, so compare type and props.
        const same = (a: StyledEl | undefined, b: StyledEl) => { expect(a!.type).toBe(b.type); expect(a!.props).toEqual(b.props); };
        same(items[0], self1 as StyledEl);
        expect(style(items[1]!)).toMatchObject({ alignSelf: 'flex-end' });
        same(kids(items[1]!)[0], ai1 as StyledEl);
        same(items[2], self2 as StyledEl);
      });

      it('the input bar: a filled field (the given placeholder, else a skeleton bar) and a blue send button, 16 pt in', () => {
        const withText = chat(PHONE.W, PHONE.H, { input: 'Nachricht schreiben' }).footer;
        expect(text(withText)).toBe('Nachricht schreiben');
        const plain = chat(PHONE.W, PHONE.H).footer;
        expect(text(plain)).toBe('');
        expect(walk(plain).some((n) => n.props.style?.backgroundColor === SKELETON)).toBe(true);
        for (const f of [withText, plain]) {
          const [bar] = kids(f);
          expect(style(bar)).toMatchObject({ display: 'flex', alignItems: 'center', padding: '8px 16px' });
          const [field, send] = kids(bar);
          expect(style(field)).toMatchObject({ height: 40, borderRadius: 20, backgroundColor: SURFACE_SUBTLE });
          expect(style(send)).toMatchObject({ width: 40, height: 40, borderRadius: 20, backgroundColor: BUTTON_BLUE });
          expect(walk(send).find((n) => n.type === FlatIcon)!.props).toMatchObject({ svg: SEND_SVG['paper-plane'], colour: '#FFFFFF' });
        }
        // a footer given replaces the input bar
        const foot = createElement('span', { id: 'foot' });
        expect(walk(chat(PHONE.W, PHONE.H, { footer: foot }).footer).some((n) => n.props.id === 'foot')).toBe(true);
      });

      it('a chat in the floating window (no device) stacks the same way at the sheet\'s scale', () => {
        const win = AppWindow({ productName: 'a', width: 360, height: 260, layout: 'chat', children: [self1, ai1] }) as StyledEl;
        const [bar, body, footer] = kids(win);
        expect(style(bar).height).toBe(30);
        expect(style(body)).toMatchObject({ flex: '1 1 0', justifyContent: 'flex-end' });
        expect(footer).toBeDefined();
        expect(style(footer).paddingBottom).toBe(0);
      });
    });
  });

  // R11 (user 2026-11-30): "avoid the rounded corner cutting out the headline or head bar"; then "the safe area can be
  // much small, just for ensuring none logo or texts been clipped". R21: in the logical viewport everything scales with
  // the slot, so the clearance is one share of the short side at every size (R11's fixed 16 px padding was not).
  describe('a phone\'s safe areas (R11, in points since R21)', () => {
    const L = 390;

    it('a phone keeps DEVICE_VIEWPORT_SAFE_TOP above the bar\'s row and DEVICE_VIEWPORT_SAFE_BOTTOM below the content; a tablet none', () => {
      const p = parts(PHONE.W, PHONE.H);
      const top = DEVICE_VIEWPORT_SAFE_TOP * L, bottom = DEVICE_VIEWPORT_SAFE_BOTTOM * L;
      expect(top).toBeGreaterThan(0);
      expect(style(p.bar).height).toBeCloseTo(top + 56, 6);
      expect(style(p.bar).paddingTop).toBeCloseTo(top + 19.5, 6);
      // the body's background runs to the bottom edge (no white strip under a grey screen); its content box ends the
      // safe area above it, so a row that fits never meets the corners' curve (one cut by the edge runs on, as cut)
      expect(style(p.body).paddingBottom).toBeCloseTo(bottom, 6);
      const t = parts(TABLET.W, TABLET.H);
      expect(style(t.bar).height).toBe(56);
      expect(style(t.body).paddingBottom).toBe(0);
      // the input bar keeps it below its own padding
      const c = parts(PHONE.W, PHONE.H, { layout: 'chat' });
      expect(style(c.footer).paddingBottom).toBeCloseTo(bottom, 6);
      expect(style(c.body).paddingBottom).toBe(0);
      expect(style(parts(TABLET.W, TABLET.H, { layout: 'chat' }).footer).paddingBottom).toBe(0);
    });

    it('the bar\'s blue still reaches the slot\'s top edge: no gap above it, under the corners and the bleed', () => {
      const p = parts(PHONE.W, PHONE.H);
      expect(kids(p.viewport)[0]).toBe(p.bar);
      expect(style(p.viewport).paddingTop).toBeUndefined();
      expect(style(p.screen).paddingTop).toBeUndefined();
      expect(style(p.bar)).toMatchObject({ backgroundColor: ACCENT, boxSizing: 'border-box' });
      expect(style(p.bar).marginTop).toBeUndefined();
      const b = DEVICE_BLEED * PHONE.W;
      expect(style(p.bleed).top).toBeCloseTo(-b, 6);
      const strips = kids(p.bleed);
      expect(strips).toHaveLength(1);
      expect(style(strips[0]!).position).toBeUndefined();
      expect(style(strips[0]!)).toMatchObject({ backgroundColor: ACCENT });
    });

    // Measured on both phone PNGs' alpha at their own size (scratchpad r21/need-logical.py), in points of the 390 pt
    // viewport: how far from the slot's top / bottom edge a box corner d pt in from the side must sit to clear every
    // bezel pixel by 2 pt (the larger of the alpha and the fitted circle). The bar's logo box sits 20.5 pt below its
    // row's top, 16 pt in; the name's 24 pt line 19.5 pt below, its right end 16 pt in; the input bar's field and send
    // button 16 pt in, 8 pt above the safe area; a row 16 pt in (or 12.5) ends at the safe area.
    it.each([
      ['device-phone-flat-portrait (837:19635)', 543, 1118, { w: 0.9076, h: 0.957 }, { tl16: 23.35, tr16: 21.65, b16: 22.56, b12: 28.16 }],
      ['device-phone-realistic-portrait (837:19627)', 556, 1122, { w: 0.8858, h: 0.9531 }, { tl16: 17.2, tr16: 15.94, b16: 17.11, b12: 21.9 }],
    ] as const)('%s: logo, name, rows and the input bar clear the glass by 2 pt at every size', (_slug, pngW, pngH, slot, need) => {
      for (const k of [200 / pngW, 300 / pngW, 1, 2]) {
        const W = slot.w * pngW * k, H = slot.h * pngH * k;
        const p = parts(W, H);
        expect(deviceViewport(W, H).width).toBeCloseTo(L, 6);
        const s = style(p.bar);
        expect(s).toMatchObject({ paddingLeft: 16, paddingRight: 16 });
        const rowTop = (s.height as number) - 56;
        expect(rowTop + 20.5).toBeGreaterThanOrEqual(need.tl16); // the logo box
        expect((s.paddingTop as number)).toBeGreaterThanOrEqual(need.tr16); // the name's line box
        expect(style(p.body).paddingBottom as number).toBeGreaterThanOrEqual(need.b16);
        const c = parts(W, H, { layout: 'chat' });
        expect((style(c.footer).paddingBottom as number) + 8).toBeGreaterThanOrEqual(need.b16);
        // a row only 12 pt in still clears the curve (without the 2 pt margin: 2 pt less)
        expect(style(p.body).paddingBottom as number).toBeGreaterThanOrEqual(need.b12 - 2);
      }
    });

    it('the safe areas are the measured worst cases: top ≥ 2.85 pt (0.73 %), bottom ≥ 22.6 pt (5.8 %), neither a status bar', () => {
      expect(DEVICE_VIEWPORT_SAFE_TOP * L).toBeGreaterThanOrEqual(23.35 - 20.5);
      expect(DEVICE_VIEWPORT_SAFE_TOP).toBeLessThanOrEqual(0.03);
      expect(DEVICE_VIEWPORT_SAFE_BOTTOM * L).toBeGreaterThanOrEqual(22.56);
      expect(DEVICE_VIEWPORT_SAFE_BOTTOM).toBeLessThanOrEqual(0.09);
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
  ] as const)('%s: its measured slot takes its device\'s corners', (slug, pngW, pngH, slot, device) => {
    const w = slot.w * pngW, h = slot.h * pngH;
    for (const d of [true, slug.split(' ')[0]!] as const) {
      const radius = style(parts(w, h, { device: d }).screen).borderRadius as number;
      if (device === 'tablet') expect(radius).toBe(0);
      else expect(radius).toBeCloseTo(DEVICE_PHONE_RADIUS * Math.min(w, h), 6);
    }
  });

  // The R8 probe (`raster.py`) rasterised the bleed box against both phone PNGs at full size: with the 1.5 % bleed a phone
  // is clean (no glass uncovered, nothing past the body) for a corner radius of 7–14 % of the slot's short side. A
  // design bound on the constant, as DEVICE_BLEED's above, not a per-mockup measurement.
  it('DEVICE_PHONE_RADIUS sits inside the probe\'s clean band (7–14 % of the short side) with 2 points of margin', () => {
    expect(DEVICE_PHONE_RADIUS).toBeGreaterThanOrEqual(0.09);
    expect(DEVICE_PHONE_RADIUS).toBeLessThanOrEqual(0.12);
  });

  it('narrow, empty and extreme slots clamp sanely: finite sizes, one scale, nothing negative', () => {
    const finite = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && n >= 0;
    for (const [W, H] of [[0, 0], [0, 400], [300, 0], [-5, 200], [1000, 10], [10, 1000], [2, 3], [4000, 6000]] as const) {
      const v = deviceViewport(W, H);
      expect(finite(v.width) && finite(v.height) && finite(v.scale)).toBe(true);
      expect(v.scale).toBeGreaterThan(0);
      const p = parts(W, H);
      const s = style(p.viewport);
      expect(finite(s.width) && finite(s.height)).toBe(true);
      expect(finite(scaleOf(p.viewport))).toBe(true);
      expect(finite(style(p.bleed).width) && finite(style(p.bleed).height)).toBe(true);
      expect(finite(style(kids(p.bleed)[0]!).height)).toBe(true);
      // the body takes what is left (flex), never a negative height of its own
      expect(style(p.body).height).toBeUndefined();
      expect(style(p.body).minHeight).toBe(0);
    }
    // a slot larger than the device scales up the same way
    const big = deviceViewport(780, 1688, 'phone');
    expect(big.scale).toBeCloseTo(2, 9);
    expect(big.height).toBeCloseTo(844, 9);
  });

  it('the viewport is opt-in: device={true} alone is the pre-R21 layout; a named class or slug, a layout or a footer turn it on', () => {
    const json = (e: unknown) => JSON.stringify(e, (k, v) => (k === '_owner' || k === '_store' ? undefined : v));
    const tree = (W: number, H: number, more: Partial<Props>) =>
      json(AppWindow({ productName: 'F', width: W, height: H, children: child, ...more }));
    const isViewport = (W: number, H: number, more: Partial<Props>) => {
      const [, screen] = kids(AppWindow({ productName: 'F', width: W, height: H, children: child, ...more }) as StyledEl);
      return kids(screen).length === 1; // the viewport (either fidelity); the pre-R21 screen holds the bar and the body
    };
    for (const [W, H, kind] of [[PHONE.W, PHONE.H, 'phone'], [TABLET.W, TABLET.H, 'ipad-11']] as const) {
      expect(isViewport(W, H, { device: true })).toBe(false);
      expect(isViewport(W, H, { device: kind })).toBe(true);
      expect(isViewport(W, H, { device: true, layout: 'fill' })).toBe(true);
      expect(isViewport(W, H, { device: true, layout: 'chat' })).toBe(true);
      expect(isViewport(W, H, { device: true, footer: createElement('span') })).toBe(true);
      // with an opt-in, true is the class its slot implies
      expect(tree(W, H, { device: true, layout: 'fill' })).toBe(tree(W, H, { device: kind, layout: 'fill' }));
      expect(tree(W, H, { device: kind })).toBe(tree(W, H, { device: kind, layout: 'fill' }));
    }
    for (const slug of ['device-phone-flat-portrait', 'apple-ipad-pro-11-space-gray-landscape', 'apple-ipad-pro-13-space-gray-portrait']) {
      expect(isViewport(PHONE.W, PHONE.H, { device: slug })).toBe(true);
    }
    // a named class sets the points, not the corners: those follow the slot's shape
    const ipadInPhone = parts(PHONE.W, PHONE.H, { device: 'ipad-11' });
    expect(style(ipadInPhone.screen).borderRadius).toBeCloseTo(DEVICE_PHONE_RADIUS * PHONE.W, 6);
    expect(deviceViewport(PHONE.W, PHONE.H, 'ipad-11').width).toBeCloseTo(834, 6);
  });

  // R21b (R21 concern 2): a phone the canvas edge cuts would hide a bottom-anchored chat. `visibleHeight` (slot px: how
  // much of the screen, from its top, the canvas shows) lifts the stack so its newest message sits just above that line;
  // older skeleton bubbles fill above; the input bar stays at the screen's physical bottom (cut away, as when scrolled).
  describe('layout="chat" with visibleHeight (a phone the canvas edge cuts)', () => {
    const self1 = createElement(ChatBubble, { from: 'self', text: 'Haben Sie samstags geöffnet?' });
    const ai1 = createElement(ChatBubble, { from: 'ai', text: 'Ja, 9–14 Uhr.' });
    const cut = (visibleHeight?: number, W = PHONE.W, H = PHONE.H) =>
      parts(W, H, { layout: 'chat', children: [self1, ai1], visibleHeight });
    const logical = (W: number, H: number) => deviceViewport(W, H, deviceKind(true, W, H)!);
    // the input bar's height in points: 8 + 40 + 8 and the safe area below it
    const footerPt = (W: number, H: number) => 56 + (deviceKind(true, W, H) === 'phone' ? DEVICE_VIEWPORT_SAFE_BOTTOM * 390 : 0);

    // the bar's bottom in points: the 56 pt bar under the phone's top safe area
    const barPt = 56 + DEVICE_VIEWPORT_SAFE_TOP * 390;
    it('the newest message ends CHAT_VISIBLE_MARGIN above the visible line; the input bar stays at the physical bottom', () => {
      const v = logical(PHONE.W, PHONE.H);
      for (const visible of [0.45 * PHONE.H, 0.6 * PHONE.H, 0.8 * PHONE.H]) {
        const p = cut(visible);
        const lineY = visible / v.scale; // the visible line, in points from the screen's top
        const stack = kids(p.body)[0]!;
        // the body stacks from its top; the stack is a box from there down to the anchor, its messages at its bottom
        expect(style(p.body).justifyContent).toBe('flex-start');
        expect(style(p.body).paddingBottom).toBe(0);
        expect(style(stack)).toMatchObject({ justifyContent: 'flex-end', maxHeight: '100%', boxSizing: 'border-box', padding: '12px 16px' });
        // its bottom padding (12) ends at the anchor, so the newest bubble ends CHAT_VISIBLE_MARGIN above the line
        const bubbleBottom = barPt + (style(stack).height as number) - 12;
        expect(bubbleBottom).toBeCloseTo(lineY - CHAT_VISIBLE_MARGIN, 6);
        // ...and inside the body: above the input bar at the physical bottom
        expect(bubbleBottom).toBeLessThan(v.height - footerPt(PHONE.W, PHONE.H));
        expect(kids(p.viewport)).toHaveLength(3);
        expect(walk(p.footer).some((n) => n.props.style?.backgroundColor === BUTTON_BLUE)).toBe(true);
      }
      expect(CHAT_VISIBLE_MARGIN).toBeGreaterThanOrEqual(8);
      expect(CHAT_VISIBLE_MARGIN).toBeLessThanOrEqual(24);
    });

    it('older skeleton bubbles fill the stack above the given messages, alternating, the newest filler unlike the first message', () => {
      const v = logical(PHONE.W, PHONE.H);
      const visible = 0.6 * PHONE.H;
      const stack = kids(cut(visible).body)[0]!;
      const barPt = 56 + DEVICE_VIEWPORT_SAFE_TOP * 390;
      const items = kids(stack);
      const fillers = items.slice(0, items.length - 2);
      // enough 46 pt skeleton bubbles (+ 8 pt gaps) to fill the stack's box from the bar down: the surplus runs off at the top
      expect(fillers.length).toBeGreaterThanOrEqual(Math.ceil((style(stack).height as number) / (46 + 8)));
      expect(fillers.length * (46 + 8)).toBeGreaterThan((visible / v.scale) - barPt);
      fillers.forEach((f, i) => expect(f.props['data-filler']).toBe(['self', 'ai'][(fillers.length - i) % 2]));
      // the given messages keep their order, last
      expect(items[items.length - 2]!.props).toEqual(self1.props);
      expect(kids(items[items.length - 1]!)[0]!.props).toEqual(ai1.props);
      // a filler is the R8 skeleton bubble: no words, 12 / 16 padding, the tail corner, two bars
      const ai = fillers.find((f) => f.props['data-filler'] === 'ai')!;
      const self = fillers.find((f) => f.props['data-filler'] === 'self')!;
      // R21d: the AI side's history is the self bubble's grey on the right (its tail corner), never the AI gradient, so the
      // one real AI reply stands out
      expect(style(ai)).toMatchObject({ alignSelf: 'flex-end', padding: '12px 16px', borderRadius: '16px 16px 4px 16px', backgroundColor: SURFACE_SUBTLE });
      expect(style(ai).background).toBeUndefined();
      for (const f of fillers) expect(aiColoured(f)).toBe(false);
      expect(style(self)).toMatchObject({ alignSelf: 'flex-start', padding: '12px 16px', borderRadius: '16px 16px 16px 4px', backgroundColor: SURFACE_SUBTLE });
      expect(text(ai) + text(self)).toBe('');
      expect(kids(ai)).toHaveLength(2);
    });

    it('without visibleHeight the chat is R21\'s (no lift, no fillers); the whole screen visible anchors the same; clamped', () => {
      const plain = cut(undefined);
      expect(style(plain.body)).toMatchObject({ justifyContent: 'flex-end', paddingBottom: 0 });
      expect(style(kids(plain.body)[0]!).height).toBeUndefined();
      expect(kids(kids(plain.body)[0]!)).toHaveLength(2);
      const v = logical(PHONE.W, PHONE.H);
      const bodyPt = v.height - barPt - footerPt(PHONE.W, PHONE.H);
      // the whole screen visible (or more: clamped): the anchor is at or past the body's bottom, so the stack's
      // maxHeight (100 %) caps it there, as without a cut
      for (const visible of [PHONE.H, PHONE.H * 3]) {
        expect(style(kids(cut(visible).body)[0]!).height as number).toBeGreaterThanOrEqual(bodyPt);
        expect(style(kids(cut(visible).body)[0]!).height as number).toBeCloseTo(v.height - barPt - CHAT_VISIBLE_MARGIN + 12, 6);
      }
      // below the bar (or negative): an empty anchor, the stack runs off at the top
      expect(style(kids(cut(-50).body)[0]!).height).toBe(0);
      expect(style(kids(cut(10).body)[0]!).height).toBe(0);
      // only a chat reads it
      const fill = parts(PHONE.W, PHONE.H, { layout: 'fill', visibleHeight: 0.5 * PHONE.H });
      expect(style(fill.body).paddingBottom as number).toBeCloseTo(DEVICE_VIEWPORT_SAFE_BOTTOM * 390, 6);
      expect(style(kids(fill.body)[0]!)).toMatchObject({ flex: '1 0 auto' });
    });
  });

  // R21d (R25 e2e: r25-tablet 3 tiny rows and ~60 % of the iPad empty; r25-ipad-dash the lower ~45 % empty): at an
  // iPad's real size codegen cannot be relied on to author enough content, so the list and the dashboard fill by
  // construction, as the chat's history does. Fillers are plain skeleton, never AI-coloured.
  describe('layout="list" and layout="dashboard" fill the screen (R21d)', () => {
    const SIX = [
      ['device-phone-flat-portrait', 543, 1118, { w: 0.9076, h: 0.957 }],
      ['device-phone-realistic-portrait', 556, 1122, { w: 0.8858, h: 0.9531 }],
      ['apple-ipad-pro-11-space-gray-portrait', 4136, 5576, { w: 0.8079, h: 0.8574 }],
      ['apple-ipad-pro-11-space-gray-landscape', 5576, 4136, { w: 0.8574, h: 0.8079 }],
      ['apple-ipad-pro-13-space-gray-portrait', 4896, 6264, { w: 0.8375, h: 0.873 }],
      ['apple-ipad-pro-13-space-gray-landscape', 6264, 4896, { w: 0.873, h: 0.8375 }],
    ] as const;
    const three = [0, 1, 2].map((i) => createElement('div', { key: `c${i}`, id: `c${i}`, style: { height: 40 } }));
    const at = (slug: string, pngW: number, pngH: number, slot: { w: number; h: number }, k: number, layout: 'list' | 'dashboard', kids3: ReactElement[] = three) => {
      const W = slot.w * pngW * k, H = slot.h * pngH * k;
      const dev = AppWindow({ productName: 'A', width: W, height: H, device: slug, layout, fidelity: 'high', children: kids3 }) as StyledEl;
      const screen = kids(dev)[1]!;
      const viewport = kids(screen)[0]!;
      const [bar, body] = kids(viewport);
      return { W, H, v: deviceViewport(W, H, slug), viewport, bar: bar!, body: body! };
    };
    const ROW = (v: { kind: string }) => (v.kind === 'phone' ? 72 : 76);

    it.each(SIX)('%s: layout="list": the given rows first, then skeleton rows past the screen\'s bottom', (slug, pngW, pngH, slot) => {
      for (const k of [300 / Math.max(pngW, pngH), 1]) {
        const { v, bar, body } = at(slug, pngW, pngH, slot, k, 'list');
        const box = kids(body)[0]!;
        expect(style(box)).toMatchObject({ flex: '1 0 auto', display: 'flex', flexDirection: 'column' });
        const items = kids(box);
        expect(items.slice(0, 3).map((n) => n.props.id)).toEqual(['c0', 'c1', 'c2']); // codegen's children first
        const fillers = items.slice(3);
        expect(fillers.every((f) => f.props['data-filler'] === 'row')).toBe(true);
        // even with nothing given, the fillers alone reach past the body's bottom: no empty band at any size
        const bodyPt = v.height - (style(bar).height as number);
        expect(fillers.length * ROW(v)).toBeGreaterThan(bodyPt);
        for (const f of fillers) {
          expect(style(f)).toMatchObject({ height: ROW(v), flexShrink: 0, display: 'flex', alignItems: 'center' });
          expect(aiColoured(f)).toBe(false);
          expect(text(f)).toBe('');
        }
        // the IONOS row: an icon disc, two bars, a trailing meta bar
        const [disc, lines, meta] = kids(fillers[0]!);
        expect(style(disc!)).toMatchObject({ borderRadius: '50%', backgroundColor: SURFACE_SUBTLEST });
        expect(kids(lines!)).toHaveLength(2);
        expect(style(meta!)).toMatchObject({ backgroundColor: SKELETON });
      }
    });

    it.each(SIX)('%s: layout="dashboard": a grid filling the screen, the given cards in its first cells, skeleton in the rest', (slug, pngW, pngH, slot) => {
      for (const k of [300 / Math.max(pngW, pngH), 1]) {
        const { v, body } = at(slug, pngW, pngH, slot, k, 'dashboard');
        const grid = kids(body)[0]!;
        // the grid takes the whole body: its last row is a fraction of the height, so it reaches the bottom
        expect(style(grid)).toMatchObject({ flex: '1 1 0', minHeight: 0, display: 'grid', boxSizing: 'border-box', backgroundColor: SURFACE_SUBTLE });
        expect(String(style(grid).gridTemplateRows)).toMatch(/1fr$/);
        const landscapeTablet = v.kind !== 'phone' && v.width > v.height;
        const cols = landscapeTablet ? 4 : 2;
        expect(style(grid).gridTemplateColumns).toBe(`repeat(${cols}, minmax(0, 1fr))`);
        const cells = kids(grid);
        // the stat row, the main chart and the side list
        expect(cells).toHaveLength(cols + 2);
        expect(cells.map((c) => c.props['data-cell'])).toEqual([...Array(cols).fill('stat'), 'main', 'side']);
        // the given cards in order: the stats first, the LAST given one (the chart, the moment) in the main cell; each
        // cell stretches its child to the cell's height
        const ids = cells.map((c) => kids(c)[0]!.props.id);
        expect([ids[0], ids[1], ids[cols]]).toEqual(['c0', 'c1', 'c2']);
        // R21e: a cell is a flex column, its child grows to the cell's height (and, in the main cell, its chart inside)
        for (const c of cells) {
          expect(style(c)).toMatchObject({ display: 'flex', flexDirection: 'column', minHeight: 0, minWidth: 0 });
          expect(style(kids(c)[0]!).flex).toBe('1 1 auto');
        }
        // the rest is skeleton of the cell's kind (stat cards, the chart, the list), never AI-coloured, no words
        const filled = { stat: 'stat', main: 'chart', side: 'side' } as Record<string, string>;
        for (const c of cells.filter((_, i) => i >= 2 && i !== cols)) {
          const f = kids(c)[0]!;
          expect(f.props['data-filler']).toBe(filled[c.props['data-cell'] as string]);
          expect(aiColoured(f)).toBe(false);
          expect(text(f)).toBe('');
        }
        expect(kids(cells[cols + 1]!)[0]!.props['data-filler']).toBe('side');
        // the main and side cells span what the stat row leaves; their rows take the height
        const main = cells[cols]!, side = cells[cols + 1]!;
        expect(style(main).gridColumn).toBe(landscapeTablet ? 'span 3' : `span ${cols}`);
        expect(style(side).gridColumn).toBe(landscapeTablet ? 'span 1' : `span ${cols}`);
      }
    });

    it('dashboard: more cards than cells run on in the grid, in order', () => {
      const [slug, pngW, pngH, slot] = SIX[3];
      const many = Array.from({ length: 8 }, (_, i) => createElement('div', { key: `m${i}`, id: `m${i}` }));
      const lots = kids(kids(at(slug, pngW, pngH, slot, 0.05, 'dashboard', many).body)[0]!);
      expect(lots.map((c) => kids(c)[0]!.props.id)).toEqual(many.map((m) => m.props.id));
    });

    // R21e (R28 e2e r28-ipad-dash: codegen wrote two ROWS, the KPI cards and [chart card | side card], its chart a
    // fixed 88 px box: R21d put the KPI row in one small stat cell and left the main cell's card mostly empty; r25 wrote
    // ONE wrapper with a 118 px chart box). Codegen's own layout is kept, and the path down to its chart (a flex row
    // aligned to the bottom with four or more bars) grows to the screen's bottom: no empty band inside any card.
    describe('the dashboard grows codegen\'s chart to the bottom (R21e)', () => {
      const el = (style: Record<string, unknown>, ...k: unknown[]) => createElement('div', { style }, ...(k as never[]));
      const bars = (h: number | string) => el({ height: h, display: 'flex', alignItems: 'flex-end', gap: 8 },
        ...[30, 50, 40, 70, 60, 90, 80].map((p) => el({ flex: 1, height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }, el({ height: `${p}%` }))));
      /** r28-ipad-dash's children: a KPI row of three cards, then a row of the chart card (title, an 88 px bars box)
       *  and a side card spreading its items (space-between). */
      const r28 = () => [
        createElement('div', { key: 'kpi', id: 'kpi', style: { display: 'flex', gap: 8, width: '100%', opacity: 1 } },
          ...[0, 1, 2].map((i) => el({ flex: 1, minWidth: 0, padding: 12, display: 'flex', flexDirection: 'column', gap: 6 }, el({ height: 14 }), el({ height: 6 })))),
        createElement('div', { key: 'bottom', id: 'bottom', style: { display: 'flex', gap: 8, width: '100%' } },
          createElement('div', { key: 'chart', id: 'chart', style: { flex: 1.7, padding: 12, display: 'flex', flexDirection: 'column', gap: 12 } },
            el({ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }, el({ height: 9 }), el({ height: 6 })),
            createElement('div', { key: 'area', id: 'area', style: { height: 88, display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 8 } },
              ...[30, 50, 40, 70, 60, 90, 80].map((p, i) => el({ flex: 1, height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }, el({ height: `${p}%` }), i)))),
          createElement('div', { key: 'side', id: 'side', style: { flex: 1, padding: 12, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 8 } },
            el({ height: 9 }), el({ height: 7 }), el({ height: 7 }), el({ height: 7 }))),
      ];
      /** r25-ipad-dash's one wrapper (a column at height 100 %): a header card, the chart card (a 118 px box holding a
       *  100 px bars area) and metric rows. */
      const r25 = () => [
        createElement('div', { key: 'wrap', id: 'wrap', style: { display: 'flex', flexDirection: 'column', gap: 12, padding: 12, height: '100%', boxSizing: 'border-box' } },
          createElement('div', { key: 'head', id: 'head', style: { display: 'flex', alignItems: 'center', padding: 8 } }, el({ height: 28, width: 28 })),
          createElement('div', { key: 'card', id: 'card', style: { padding: 12, display: 'flex', flexDirection: 'column', gap: 8 } },
            el({ height: 18 }),
            createElement('div', { key: 'box', id: 'box', style: { height: 118, padding: 8 } },
              createElement('div', { key: 'bars', id: 'bars', style: { height: 100, display: 'flex', alignItems: 'flex-end', gap: 8 } },
                ...[30, 50, 40, 70, 60, 90].map((p, i) => el({ flex: 1, height: `${p}%` }, i))))),
          createElement('div', { key: 'rows', id: 'rows', style: { display: 'flex', flexDirection: 'column', gap: 8 } }, el({ height: 24 }), el({ height: 24 }))),
      ];
      const find = (root: unknown, id: string) => walk(root).find((n) => n.props.id === id)!;

      it.each(SIX)('%s: r28\'s rows: kept full width; the bottom row, the chart card and its bars box grow to the bottom', (slug, pngW, pngH, slot) => {
        for (const k of [300 / Math.max(pngW, pngH), 1]) {
          const { body } = at(slug, pngW, pngH, slot, k, 'dashboard', r28());
          const col = kids(body)[0]!;
          expect(col.props['data-dashboard']).toBe('rows');
          expect(style(col)).toMatchObject({ flex: '1 1 0', minHeight: 0, display: 'flex', flexDirection: 'column', backgroundColor: SURFACE_SUBTLE });
          expect(kids(col).map((c) => c.props.id)).toEqual(['kpi', 'bottom']); // no grid cells, no fillers: codegen's layout
          // the KPI row keeps its height and style (never shrunk)
          expect(style(find(col, 'kpi'))).toMatchObject({ display: 'flex', gap: 8, width: '100%', opacity: 1, flexShrink: 0 });
          // the path to the chart grows: the bottom row takes the rest of the height...
          expect(style(find(col, 'bottom'))).toMatchObject({ flex: '1 1 auto', minHeight: 0 });
          // ...its cards stretch to it (the side card keeps spreading its items)...
          expect(style(find(col, 'chart'))).toMatchObject({ alignSelf: 'stretch', flex: 1.7, display: 'flex', flexDirection: 'column' });
          expect(style(find(col, 'side'))).toMatchObject({ alignSelf: 'stretch', justifyContent: 'space-between' });
          // ...and the 88 px bars box becomes the card's growing part (88 is its least); its bars (100 %) follow
          const area = style(find(col, 'area'));
          expect(area).toMatchObject({ flex: '1 1 auto', minHeight: 88, alignItems: 'flex-end' });
          expect(area.height).toBeUndefined();
          for (const b of kids(find(col, 'area'))) expect(style(b).height).toBe('100%');
        }
      });

      it.each(SIX)('%s: r25\'s one wrapper: it fills the body, its chart card and the boxes down to the bars grow', (slug, pngW, pngH, slot) => {
        for (const k of [300 / Math.max(pngW, pngH), 1]) {
          const { body } = at(slug, pngW, pngH, slot, k, 'dashboard', r25());
          const col = kids(body)[0]!;
          expect(col.props['data-dashboard']).toBe('rows');
          const wrap = style(find(col, 'wrap'));
          expect(wrap).toMatchObject({ flex: '1 1 auto', minHeight: 0, display: 'flex', flexDirection: 'column' });
          expect(wrap.height).toBeUndefined(); // its 100 % gives way to the flex
          expect(style(find(col, 'card'))).toMatchObject({ flex: '1 1 auto', minHeight: 0 });
          // the 118 px box is a block: it becomes a column (its child stacks as before) and grows, 118 its least
          const box = style(find(col, 'box'));
          expect(box).toMatchObject({ flex: '1 1 auto', minHeight: 118, display: 'flex', flexDirection: 'column' });
          expect(box.height).toBeUndefined();
          const bars = style(find(col, 'bars'));
          expect(bars).toMatchObject({ flex: '1 1 auto', minHeight: 100, alignItems: 'flex-end' });
          expect(bars.height).toBeUndefined();
          // the siblings off the path keep their size
          expect(style(find(col, 'head'))).toMatchObject({ display: 'flex', alignItems: 'center', padding: 8 });
          expect(style(find(col, 'head')).flex).toBeUndefined();
          expect(style(find(col, 'rows')).flex).toBeUndefined();
        }
      });

      // r25's real chart stage: a relative 118 px column (its bands spread by space-between) with the bars layer
      // ABSOLUTE in it (bottom 10, height 100), its bar columns bottom-aligned and its bars in px (animated).
      it('an absolute bars layer scales with its stage (height as a share of the stage\'s), and px bars become shares of the chart', () => {
        const [slug, pngW, pngH, slot] = SIX[3];
        const stage = createElement('div', { key: 'stage', id: 'stage', style: { position: 'relative', height: 118, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', boxSizing: 'border-box' } },
          ...[0, 1, 2].map((b) => el({ width: '100%', height: 18 }, b)),
          createElement('div', { key: 'layer', id: 'layer', style: { position: 'absolute', left: 16, right: 16, bottom: 10, height: 100, display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' } },
            ...[42, 68, 54, 88, 74].map((h, i) => createElement('div', { key: i, style: { flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', height: '100%' } },
              createElement('div', { key: 'bar', id: `bar${i}`, style: { width: '100%', maxWidth: 26, height: h } }),
              createElement('span', { key: 'label', id: `label${i}`, style: { height: 5 } })))));
        const wrap = createElement('div', { key: 'wrap', id: 'wrap', style: { display: 'flex', flexDirection: 'column', height: '100%' } },
          createElement('div', { key: 'card', id: 'card', style: { display: 'flex', flexDirection: 'column' } }, el({ height: 18 }), stage));
        const col = kids(at(slug, pngW, pngH, slot, 0.1, 'dashboard', [wrap]).body)[0]!;
        expect(style(find(col, 'stage'))).toMatchObject({ flex: '1 1 auto', minHeight: 118, position: 'relative' });
        // the absolute layer keeps its place and takes 100 / 118 of the stage, however tall the stage grows
        const layer = style(find(col, 'layer'));
        expect(layer).toMatchObject({ position: 'absolute', bottom: 10, alignItems: 'flex-end' });
        expect(layer.height).toBe(`${(100 / 118) * 100}%`);
        expect(layer.flex).toBeUndefined();
        // its px bars are shares of the layer's 100 px, so they grow with it; the labels (not bars) keep their size
        [42, 68, 54, 88, 74].forEach((h, i) => {
          expect(style(find(col, `bar${i}`)).height).toBe(`${h}%`);
          expect(style(find(col, `label${i}`)).height).toBe(5);
        });
      });

      it('rows with no chart: kept, and a skeleton chart takes the rest of the height', () => {
        const [slug, pngW, pngH, slot] = SIX[3];
        const kpi = r28()[0]!;
        const { body } = at(slug, pngW, pngH, slot, 0.1, 'dashboard', [kpi]);
        const col = kids(body)[0]!;
        expect(kids(col).map((c) => c.props.id ?? c.props['data-filler'])).toEqual(['kpi', 'chart']);
        const filler = kids(col)[1]!;
        expect(style(filler)).toMatchObject({ flex: '1 1 auto', minHeight: 0 });
        expect(aiColoured(filler)).toBe(false);
        // a single wrapper with no chart drops its 100 % so the skeleton chart gets the rest
        const wrapNoChart = createElement('div', { key: 'w', id: 'w', style: { display: 'flex', flexDirection: 'column', height: '100%' } }, el({ height: 40 }));
        const c2 = kids(at(slug, pngW, pngH, slot, 0.1, 'dashboard', [wrapNoChart]).body)[0]!;
        expect(style(find(c2, 'w')).height).toBeUndefined();
        expect(kids(c2)[1]!.props['data-filler']).toBe('chart');
      });

      it('cards (no row, more than one): R21d\'s grid; the main cell\'s card grows its chart too', () => {
        const [slug, pngW, pngH, slot] = SIX[3];
        const card = (id: string) => createElement('div', { key: id, id, style: { padding: 12 } }, el({ height: 14 }));
        const chartCard = createElement('div', { key: 'c', id: 'c', style: { padding: 12, display: 'flex', flexDirection: 'column' } }, el({ height: 9 }),
          createElement('div', { key: 'cb', id: 'cb', style: { height: 60, display: 'flex', alignItems: 'flex-end' } }, ...[1, 2, 3, 4, 5].map((i) => el({ flex: 1, height: `${i * 15}%` }, i))));
        const grid = kids(at(slug, pngW, pngH, slot, 0.1, 'dashboard', [card('a'), card('b'), chartCard]).body)[0]!;
        expect(style(grid).display).toBe('grid');
        const main = kids(grid)[4]!;
        expect(find(main, 'c')).toBeDefined();
        expect(style(find(main, 'c'))).toMatchObject({ flex: '1 1 auto' });
        expect(style(find(main, 'cb'))).toMatchObject({ flex: '1 1 auto', minHeight: 60 });
        expect(style(find(main, 'cb')).height).toBeUndefined();
      });

      it('a chart is a flex row aligned to the bottom with four or more children; components are not looked into', () => {
        const [slug, pngW, pngH, slot] = SIX[3];
        // three bars only, or not bottom-aligned: no chart, so a skeleton chart fills below
        for (const area of [
          createElement('div', { key: 'a', style: { height: 50, display: 'flex', alignItems: 'flex-end' } }, el({}), el({}), el({})),
          createElement('div', { key: 'a', style: { height: 50, display: 'flex', alignItems: 'center' } }, el({}), el({}), el({}), el({}), el({})),
        ]) {
          const row = createElement('div', { key: 'r', id: 'r', style: { display: 'flex' } }, area, el({}));
          const col = kids(at(slug, pngW, pngH, slot, 0.1, 'dashboard', [row]).body)[0]!;
          expect(kids(col)[1]!.props['data-filler']).toBe('chart');
        }
        // a chart inside a component (its own layout) is not reached into
        const Card = ({ children }: { children?: unknown }) => createElement('section', null, children as never);
        const comp = createElement(Card, { key: 'k' }, bars(40));
        const col = kids(at(slug, pngW, pngH, slot, 0.1, 'dashboard', [createElement('div', { key: 'r', id: 'r', style: { display: 'flex' } }, comp, el({}))]).body)[0]!;
        expect(kids(col)[1]!.props['data-filler']).toBe('chart');
      });
    });

    it('a cut screen runs on to the physical bottom (the canvas edge cuts the rows or the chart); only a chat reads visibleHeight', () => {
      const [slug, pngW, pngH, slot] = SIX[0];
      const W = slot.w * pngW * 0.56, H = slot.h * pngH * 0.56;
      const a = AppWindow({ productName: 'A', width: W, height: H, device: slug, layout: 'list', fidelity: 'high', children: three }) as StyledEl;
      const b = AppWindow({ productName: 'A', width: W, height: H, device: slug, layout: 'list', fidelity: 'high', visibleHeight: H * 0.5, children: three }) as StyledEl;
      const json = (e: unknown) => JSON.stringify(e, (k, val) => (k === '_owner' || k === '_store' ? undefined : val));
      expect(json(b)).toBe(json(a));
    });

    it('the floating window (no device) fills the same way at the sheet\'s scale; without a layout it is unchanged', () => {
      const list = AppWindow({ productName: 'a', width: 360, height: 260, layout: 'list', children: three }) as StyledEl;
      const box = kids(kids(list)[1]!)[0]!;
      // the floating window is the sheet (template scale): low-fidelity rows, 48 px cards in 8 px gutters
      expect(kids(box).slice(3).length * 56).toBeGreaterThan(230);
      const dash = AppWindow({ productName: 'a', width: 360, height: 260, layout: 'dashboard', children: three }) as StyledEl;
      expect(style(kids(kids(dash)[1]!)[0]!).display).toBe('grid');
    });
  });

  it('device omitted is today\'s floating window, byte for byte', () => {
    const win = AppWindow({ productName: 'a', width: 255, height: 365, children: child }) as StyledEl;
    expect(style(win)).toEqual({
      width: 255, height: 365, boxSizing: 'border-box', display: 'flex', flexDirection: 'column',
      borderRadius: RADIUS_WINDOW, backgroundColor: SURFACE_BASE, boxShadow: IONOS_FLOAT_SHADOW, overflow: 'hidden',
    });
    const [bar, body] = kids(win);
    expect(kids(win)).toHaveLength(2);
    // the raw children too: no empty third slot (R21 had a `null` footer slot there, invisible but not byte-identical)
    expect(win.props.children).toHaveLength(2);
    expect(style(bar)).toEqual({
      height: 30, flexShrink: 0, boxSizing: 'border-box', display: 'flex', alignItems: 'baseline',
      paddingTop: 8.5, paddingLeft: 16, paddingRight: 16, gap: 10, backgroundColor: ACCENT, overflow: 'hidden',
    });
    const [mark, name] = kids(bar);
    expect(mark!.props).toEqual({ svg: mark!.props.svg, size: 37.7, height: 11, colour: '#FFFFFF' });
    expect(style(name!)).toEqual({
      fontFamily: 'Overpass', fontWeight: 600, fontSize: 12.5, lineHeight: '18px',
      color: '#FFFFFF', whiteSpace: 'nowrap', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis',
    });
    expect(style(body)).toEqual({ height: 335, flexShrink: 0, position: 'relative', overflow: 'hidden', backgroundColor: SURFACE_BASE });
    expect(body.props.children).toBe(child);
  });
});

// R21f (user 2026-12-01: "The screen content on mockup should in an abstract styles same as the templates based on
// dimension size, including the ipad" — "for low fidelity"): the default, low fidelity, draws a device's screen at the
// TEMPLATE scale (the slot's own box units, the 432 design box's) with the sheet's bar and abstract template pieces; the
// real-point viewport (R21–R21e) is high fidelity (`fidelity="high"`).
describe('AppWindow device screen, low fidelity: template scale, abstract (R21f)', () => {
  const SIX = [
    ['device-phone-flat-portrait', 543, 1118, { w: 0.9076, h: 0.957 }],
    ['device-phone-realistic-portrait', 556, 1122, { w: 0.8858, h: 0.9531 }],
    ['apple-ipad-pro-11-space-gray-portrait', 4136, 5576, { w: 0.8079, h: 0.8574 }],
    ['apple-ipad-pro-11-space-gray-landscape', 5576, 4136, { w: 0.8574, h: 0.8079 }],
    ['apple-ipad-pro-13-space-gray-portrait', 4896, 6264, { w: 0.8375, h: 0.873 }],
    ['apple-ipad-pro-13-space-gray-landscape', 6264, 4896, { w: 0.873, h: 0.8375 }],
  ] as const;
  type Props = Parameters<typeof AppWindow>[0];
  const three = [0, 1, 2].map((i) => createElement('div', { key: `c${i}`, id: `c${i}`, style: { height: 40 } }));
  /** each mockup's slot at 600 and 900 px on its long side (at or above the least template width; smaller: below) */
  const slots = (pngW: number, pngH: number, slot: { w: number; h: number }) =>
    [600, 900].map((long) => ({ W: slot.w * pngW * long / Math.max(pngW, pngH), H: slot.h * pngH * long / Math.max(pngW, pngH) }));
  const open = (W: number, H: number, more: Partial<Props>) => {
    const dev = AppWindow({ productName: 'Termine', width: W, height: H, children: three, ...more } as Props) as StyledEl;
    const [bleed, screen] = kids(dev);
    const viewport = kids(screen!)[0]!;
    const [bar, body, footer] = kids(viewport);
    return { dev, bleed: bleed!, screen: screen!, viewport, bar: bar!, body: body!, footer };
  };
  const isPhone = (slug: string) => slug.includes('phone');

  it.each(SIX)('%s: the default is low fidelity: the slot\'s own units (no scale), the sheet\'s bar, R11\'s safe areas in px', (slug, pngW, pngH, slot) => {
    for (const { W, H } of slots(pngW, pngH, slot)) {
      const { viewport, bar, body, bleed } = open(W, H, { device: slug });
      expect(style(viewport)).toMatchObject({ width: W, height: H, display: 'flex', flexDirection: 'column' });
      expect(style(viewport).transform).toBeUndefined();
      const short = Math.min(W, H);
      const top = isPhone(slug) ? short * DEVICE_PHONE_SAFE_TOP : 0;
      const bottom = isPhone(slug) ? short * DEVICE_PHONE_SAFE_BOTTOM : 0;
      // the sheet's 30 px bar (logo 37.7 × 11, name 12.5), under R11's inset on a phone
      expect(style(bar).height as number).toBeCloseTo(top + 30, 9);
      expect(style(bar).paddingTop as number).toBeCloseTo(top + 8.5, 9);
      const mark = walk(bar).find((n) => n.type === FlatIcon)!;
      expect(mark.props).toMatchObject({ size: 37.7, height: 11 });
      expect(style(walk(bar).find((n) => n.props.children === 'Termine')!)).toMatchObject({ fontSize: 12.5 });
      expect(style(body).paddingBottom as number).toBeCloseTo(bottom, 9);
      expect(style(kids(bleed)[0]!).height as number).toBeCloseTo(DEVICE_BLEED * short + top + 30, 9);
      // a high-fidelity screen is the device's points, scaled
      expect(typeof style(open(W, H, { device: slug, fidelity: 'high' }).viewport).transform).toBe('string');
    }
  });

  it.each(SIX)('%s: layout="list": the given rows, then abstract template rows (48 px subtle cards) past the bottom, the same size on any device', (slug, pngW, pngH, slot) => {
    for (const { W, H } of slots(pngW, pngH, slot)) {
      const { bar, body } = open(W, H, { device: slug, layout: 'list' });
      const items = kids(kids(body)[0]!);
      expect(items.slice(0, 3).map((n) => n.props.id)).toEqual(['c0', 'c1', 'c2']);
      const fillers = items.slice(3);
      expect(fillers.length).toBeGreaterThan(0);
      for (const f of fillers) {
        expect(f.props['data-filler']).toBe('row');
        expect(aiColoured(f)).toBe(false);
        expect(text(f)).toBe('');
        const card = kids(f)[0]!;
        // template scale: the card is 48 px in every device and size (it does not grow with the device)
        expect(style(card)).toMatchObject({ height: 48, borderRadius: 12, backgroundColor: SURFACE_SUBTLE });
        const [disc, lines] = kids(card);
        expect(style(disc!)).toMatchObject({ width: 24, height: 24, borderRadius: '50%', backgroundColor: SURFACE_SUBTLEST });
        expect(kids(lines!)).toHaveLength(2);
      }
      // enough of them to pass the body's bottom from its top (each 48 + 8)
      expect(fillers.length * 56).toBeGreaterThan(H - (style(bar).height as number));
    }
  });

  it.each(SIX)('%s: layout="dashboard": a few big abstract cards: a stat-tile row, the chart (skeleton bars filling its card), a side list', (slug, pngW, pngH, slot) => {
    for (const { W, H } of slots(pngW, pngH, slot)) {
      const { body } = open(W, H, { device: slug, layout: 'dashboard' });
      const grid = kids(body)[0]!;
      const landscapeTablet = !isPhone(slug) && W > H;
      const cols = landscapeTablet ? 3 : 2;
      expect(style(grid)).toMatchObject({ display: 'grid', gap: 8, padding: 12, gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, backgroundColor: SURFACE_SUBTLE });
      expect(String(style(grid).gridTemplateRows)).toMatch(/1fr$/);
      const cells = kids(grid);
      expect(cells.map((c) => c.props['data-cell'])).toEqual([...Array(cols).fill('stat'), 'main', 'side']);
      // the given cards: the stats first, the last one in the main cell
      expect([kids(cells[0]!)[0]!.props.id, kids(cells[1]!)[0]!.props.id, kids(cells[cols]!)[0]!.props.id]).toEqual(['c0', 'c1', 'c2']);
      expect(style(cells[cols]!).gridColumn).toBe(landscapeTablet ? 'span 2' : `span ${cols}`);
      for (const c of cells.filter((_, i) => i >= 2 && i !== cols)) {
        const f = kids(c)[0]!;
        expect(['stat', 'side']).toContain(f.props['data-filler']);
        expect(aiColoured(f)).toBe(false);
        expect(text(f)).toBe('');
        expect(style(f)).toMatchObject({ flex: '1 1 auto', borderRadius: 12, padding: 12 });
      }
    }
  });

  it('dashboard with nothing given: the chart\'s skeleton bars fill its card (a flex box of % bars), every cell a card', () => {
    const [slug, pngW, pngH, slot] = SIX[3];
    const [{ W, H }] = slots(pngW, pngH, slot);
    const { body } = open(W, H, { device: slug, layout: 'dashboard', children: undefined });
    const cells = kids(kids(body)[0]!);
    const chart = kids(cells[3]!)[0]!;
    expect(chart.props['data-filler']).toBe('chart');
    const area = kids(chart)[1]!;
    expect(style(area)).toMatchObject({ flex: '1 1 0', display: 'flex', alignItems: 'flex-end' });
    for (const b of kids(area)) expect(String(style(b).height)).toMatch(/%$/);
    expect(aiColoured(chart)).toBe(false);
  });

  it('codegen\'s r28-like rows grow their chart to the bottom at low fidelity too', () => {
    const [slug, pngW, pngH, slot] = SIX[3];
    const [{ W, H }] = slots(pngW, pngH, slot);
    const area = createElement('div', { key: 'area', id: 'area', style: { height: 88, display: 'flex', alignItems: 'flex-end' } },
      ...[1, 2, 3, 4, 5].map((i) => createElement('div', { key: i, style: { flex: 1, height: `${i * 18}%` } })));
    const rows = [
      createElement('div', { key: 'kpi', id: 'kpi', style: { display: 'flex', gap: 8 } }, createElement('div', { key: 'a' }), createElement('div', { key: 'b' })),
      createElement('div', { key: 'bottom', id: 'bottom', style: { display: 'flex', gap: 8 } },
        createElement('div', { key: 'chart', id: 'chart', style: { flex: 2, display: 'flex', flexDirection: 'column' } }, createElement('div', { key: 't', style: { height: 9 } }), area),
        createElement('div', { key: 'side', id: 'side' })),
    ];
    const col = kids(open(W, H, { device: slug, layout: 'dashboard', children: rows }).body)[0]!;
    expect(col.props['data-dashboard']).toBe('rows');
    const find = (id: string) => walk(col).find((n) => n.props.id === id)!;
    expect(style(find('bottom'))).toMatchObject({ flex: '1 1 auto' });
    expect(style(find('area'))).toMatchObject({ flex: '1 1 auto', minHeight: 88 });
  });

  it('chat at low fidelity: the template pieces as they are; the grey history; a cut phone lifts its newest messages', () => {
    const [slug, pngW, pngH, slot] = SIX[0];
    const [{ W, H }] = slots(pngW, pngH, slot);
    const msgs = [createElement(ChatBubble, { key: 's', from: 'self', text: 'Hallo?' }), createElement(ChatBubble, { key: 'a', from: 'ai', text: 'Ja.' })];
    const { body, footer } = open(W, H, { device: slug, layout: 'chat', visibleHeight: H * 0.6, children: msgs });
    const stack = kids(body)[0]!;
    const top = Math.min(W, H) * DEVICE_PHONE_SAFE_TOP;
    // the newest message ends CHAT_VISIBLE_MARGIN above the visible line, in the slot's own px
    expect((top + 30) + (style(stack).height as number) - 12).toBeCloseTo(H * 0.6 - CHAT_VISIBLE_MARGIN, 6);
    const fillers = kids(stack).filter((n) => n.props['data-filler']);
    expect(fillers.length).toBeGreaterThan(0);
    for (const f of fillers) { expect(style(f).backgroundColor).toBe(SURFACE_SUBTLE); expect(aiColoured(f)).toBe(false); }
    expect(footer).toBeDefined();
  });

  // R21f: a phone kept at its physical proportion beside an iPad has a slot of ~120 px; template pieces squeezed into it
  // wrap to three lines and the input field shows "N.". Below a least template width (phone 240, iPad 180 on the short
  // side) the low screen lays out at that width and scales down whole; at or above it, the slot's own units.
  it('low fidelity keeps a least template width: a smaller screen is laid out at it and scaled down whole', () => {
    expect(LOW_FIDELITY_MIN_SHORT).toEqual({ phone: 240, tablet: 180 });
    for (const [slug, W, H, min] of [['device-phone-flat-portrait', 120, 260, 240], ['device-phone-flat-portrait', 185, 401, 240], ['apple-ipad-pro-11-space-gray-landscape', 230, 160, 180]] as const) {
      const { viewport } = open(W, H, { device: slug });
      const s = Math.min(W, H) / min;
      expect(style(viewport).transform).toBe(`scale(${s})`);
      expect(style(viewport).transformOrigin).toBe('0 0');
      expect(style(viewport).width as number).toBeCloseTo(W / s, 9);
      expect(style(viewport).height as number).toBeCloseTo(H / s, 9);
    }
    // at or above it: the slot's own units, no transform (r16's 276 px phone, a 432 tile's iPads)
    for (const [slug, W, H] of [['device-phone-flat-portrait', 276, 599], ['apple-ipad-pro-11-space-gray-landscape', 367, 256]] as const) {
      const { viewport } = open(W, H, { device: slug });
      expect(style(viewport).transform).toBeUndefined();
      expect(style(viewport)).toMatchObject({ width: W, height: H });
    }
  });

  it('device={true} alone stays the pre-R21 layout; with a layout it is the low-fidelity screen of the class its slot implies', () => {
    const [slug, pngW, pngH, slot] = SIX[3];
    const [{ W, H }] = slots(pngW, pngH, slot);
    const json = (e: unknown) => JSON.stringify(e, (k, v) => (k === '_owner' || k === '_store' ? undefined : v));
    expect(json(AppWindow({ productName: 'F', width: W, height: H, device: true, layout: 'list', children: three })))
      .toBe(json(AppWindow({ productName: 'F', width: W, height: H, device: 'ipad-11', layout: 'list', children: three })));
    const legacy = AppWindow({ productName: 'F', width: W, height: H, device: true, children: three }) as StyledEl;
    expect(kids(kids(legacy)[1]!)).toHaveLength(2); // bar + body, no viewport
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
