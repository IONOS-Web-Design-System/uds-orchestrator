import { describe, it, expect } from 'vitest';
import { createElement } from 'react';
import { BrowserWindow } from '../../ionos/BrowserWindow';
import { AppWindow, DEVICE_BLEED, DEVICE_PHONE_RADIUS } from '../../ionos/AppWindow';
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
    for (const { W, H } of [TABLET, PHONE]) {
      const b = Math.min(W, H) * DEVICE_BLEED;
      const { bleed } = parts(W, H);
      expect(style(bleed)).toMatchObject({
        position: 'absolute', left: -b, top: -b, width: W + 2 * b, height: H + 2 * b, backgroundColor: SURFACE_BASE, overflow: 'hidden',
      });
      expect(style(kids(bleed)[0])).toMatchObject({ height: b + 30, backgroundColor: ACCENT });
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
    // the iPads (1.43 portrait / landscape) and a 16:10 laptop stay square
    for (const [w, h] of [[3341, 4781], [4781, 3341], [4100, 5469], [320, 200]]) {
      expect(style(parts(w!, h!).screen).borderRadius).toBe(0);
    }
  });

  it('the screen holds the bar and the body at the window\'s own geometry, and clips them to its corners', () => {
    const { screen, bar, body } = parts(PHONE.W, PHONE.H);
    expect(style(screen)).toMatchObject({ position: 'relative', width: PHONE.W, height: PHONE.H, overflow: 'hidden' });
    expect(style(bar)).toMatchObject({ height: 30, backgroundColor: ACCENT });
    expect(text(bar)).toBe('Frontdesk');
    expect(style(body)).toMatchObject({ height: PHONE.H - 30, overflow: 'hidden', position: 'relative' });
    expect(walk(body).some((n) => n.props.id === 'x')).toBe(true);
  });

  // Every device mockup, rasterised at full size (R8 probe `raster.py`, its slot rounded to 0.1 % as agent-svc prints
  // it): the bleed box against the glass (alpha < 24 enclosed by the body, plus its anti-aliased edge) and against the
  // canvas (every not-fully-opaque pixel reachable from the border). At a 1.5 % bleed every iPad is clean with square
  // corners; the phones are clean for a corner radius of 7–14 % of the slot's short side (below it the corners poke out
  // past the rounded body, 76–1163 px; above it glass shows at the corners, 16–247 px). The pass bands are the
  // measurement; the constants must sit inside them with margin.
  // [slot long side / short side in px at the PNG's size, the clean radius band as a share of the short side]
  it.each([
    ['iPad Pro 11 (portrait and landscape)', [4781, 3341], [0, 0]],
    ['iPad Pro 13 (portrait and landscape)', [5469, 4100], [0, 0]],
    ['flat phone 837:19635', [1069.9, 492.8], [0.07, 0.14]],
    ['realistic phone 837:19627', [1069.4, 492.5], [0.07, 0.14]],
  ] as const)('%s: the template\'s corner radius sits inside the measured clean band', (_n, [long, short], [lo, hi]) => {
    const radius = (style(parts(short, long).screen).borderRadius as number) / short;
    if (hi === 0) {
      expect(radius).toBe(0);
    } else {
      expect(radius).toBeGreaterThanOrEqual(lo + 0.02);
      expect(radius).toBeLessThanOrEqual(hi - 0.02);
    }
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
