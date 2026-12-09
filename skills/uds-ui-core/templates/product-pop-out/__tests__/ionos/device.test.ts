import { describe, it, expect, afterEach } from 'vitest';
import { createElement } from 'react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Img, staticFile } from 'remotion';
import { DeviceApp, parseScreen, parseSize } from '../../ionos/DeviceApp';
import { AppWindow, DEVICE_BLEED, deviceKind } from '../../ionos/AppWindow';
import { ChatBubble } from '../../ionos/ChatBubble';
import { kids, walk, type StyledEl } from './helpers';

// R21c (coordinator, after R21b): every e2e so far failed on codegen's device arithmetic (R14: the PNG stretched and
// cropped, the window sized to the canvas cut; R14 / R16: its own bleed, padding and radius; R21b: `visibleHeight`).
// `DeviceApp` owns the physics: codegen copies the catalog row's values (the file, `size=`, `screen=`) and places the
// box; the component draws the PNG at its own aspect, the screen at the slot (AppWindow, the device's points), the PNG
// above it, and the cut chat's visible height.

const style = (el: StyledEl) => el.props.style as Record<string, unknown>;

/** The catalog rows exactly as agent-svc prints them (assetCatalog.ts: `size=${w}×${h}${alpha}`, `screen=` each value
 *  `${+(n * 100).toFixed(1)}%`), from the moderator's stored slots. */
const ROWS = [
  ['device-phone-flat-portrait.png', '543×1118 rgba', '4.4%,2.1%,90.8%,95.7%', 'phone'],
  ['device-phone-realistic-portrait.png', '556×1122 rgba', '5.5%,2.3%,88.6%,95.3%', 'phone'],
  ['apple-ipad-pro-11-space-gray-portrait.png', '4136×5576 rgba', '9.7%,7.2%,80.8%,85.7%', 'ipad-11'],
  ['apple-ipad-pro-11-space-gray-landscape.png', '5576×4136 rgba', '7.2%,9.7%,85.7%,80.8%', 'ipad-11'],
  ['apple-ipad-pro-13-space-gray-portrait.png', '4896×6264 rgba', '8.3%,6.5%,83.8%,87.3%', 'ipad-13'],
  ['apple-ipad-pro-13-space-gray-landscape.png', '6264×4896 rgba', '6.5%,8.3%,87.3%,83.8%', 'ipad-13'],
] as const;
/** The moderator's stored slots (uds-moderator.db), unrounded. */
const STORED: Record<string, [number, number, number, number]> = {
  'device-phone-flat-portrait': [0.0442, 0.0215, 0.9076, 0.957],
  'device-phone-realistic-portrait': [0.0551, 0.0234, 0.8858, 0.9531],
  'apple-ipad-pro-11-space-gray-portrait': [0.0974, 0.0723, 0.8079, 0.8574],
  'apple-ipad-pro-11-space-gray-landscape': [0.0723, 0.0974, 0.8574, 0.8079],
  'apple-ipad-pro-13-space-gray-portrait': [0.0825, 0.0645, 0.8375, 0.873],
  'apple-ipad-pro-13-space-gray-landscape': [0.0645, 0.0825, 0.873, 0.8375],
};

const parts = (el: unknown) => {
  const box = el as StyledEl;
  const [slot, png] = kids(box);
  const win = kids(slot!)[0]!;
  return { box, slot: slot!, png: png!, win };
};

describe('DeviceApp: the catalog row\'s values, copied', () => {
  it('parses the row exactly as agent-svc prints it (size=W×H rgba, screen=x%,y%,w%,h%)', () => {
    expect(parseSize('543×1118 rgba')).toEqual({ width: 543, height: 1118 });
    expect(parseSize('5576×4136')).toEqual({ width: 5576, height: 4136 });
    expect(parseSize('5576x4136 rgb')).toEqual({ width: 5576, height: 4136 });
    const near = (a: Record<string, number>, b: Record<string, number>) => { for (const k of Object.keys(b)) expect(a[k]).toBeCloseTo(b[k]!, 12); };
    near(parseScreen('4.4%,2.1%,90.8%,95.7%'), { x: 0.044, y: 0.021, w: 0.908, h: 0.957 });
    near(parseScreen('7.2%, 9.7%, 85.7%, 80.8%'), { x: 0.072, y: 0.097, w: 0.857, h: 0.808 });
    expect(() => parseSize('big')).toThrow(/size=/);
    expect(() => parseScreen('4.4%,2.2%,90.8%')).toThrow(/screen=/);
  });

  it.each(ROWS)('%s: the PNG box keeps the PNG\'s aspect (one scale factor, from width or height)', (file, size, screen) => {
    const { width: pw, height: ph } = parseSize(size);
    for (const w of [204, 304, 428, pw]) {
      const { box, png } = parts(DeviceApp({ file, size, screen, left: 10, top: 20, width: w, productName: 'A' }));
      expect(style(box)).toMatchObject({ position: 'absolute', left: 10, top: 20, width: w });
      expect(style(box).height as number).toBeCloseTo(w * ph / pw, 9);
      // the PNG fills the box exactly: never stretched, cropped or cover-fitted
      expect(png.type).toBe(Img);
      expect(style(png)).toMatchObject({ position: 'absolute', left: 0, top: 0, width: w, maxWidth: 'none' });
      expect(style(png).height as number).toBeCloseTo(w * ph / pw, 9);
      expect(style(png).objectFit).toBeUndefined();
    }
    // placed by height instead: the width follows
    const byH = parts(DeviceApp({ file, size, screen, height: 400, productName: 'A' }));
    expect(style(byH.box).width as number).toBeCloseTo(400 * pw / ph, 9);
    expect(style(byH.box).height).toBe(400);
    // no size given: the PNG's own pixels
    expect(style(parts(DeviceApp({ file, size, screen, productName: 'A' })).box)).toMatchObject({ width: pw, height: ph });
  });

  it.each(ROWS)('%s: the screen sits at the slot (screen= of the box), the class from the slug, the content passed through', (file, size, screen, kind) => {
    const s = parseScreen(screen);
    const w = 300, h = 300 * parseSize(size).height / parseSize(size).width;
    const child = createElement('span', { id: 'kid' });
    const foot = createElement('span', { id: 'foot' });
    const { slot, win } = parts(DeviceApp({
      file, size, screen, width: w, productName: 'Termine', layout: 'fill', input: 'Nachricht', footer: foot, children: child,
    }));
    expect(style(slot)).toMatchObject({ position: 'absolute' });
    expect(style(slot).left as number).toBeCloseTo(s.x * w, 9);
    expect(style(slot).top as number).toBeCloseTo(s.y * h, 9);
    expect(win.type).toBe(AppWindow);
    expect(win.props.width as number).toBeCloseTo(s.w * w, 9);
    expect(win.props.height as number).toBeCloseTo(s.h * h, 9);
    // the slug names the class: the device viewport at the device's points
    const slug = file.replace(/\.png$/, '');
    expect(win.props.device).toBe(slug);
    expect(deviceKind(slug, 1, 1)).toBe(kind);
    expect(win.props).toMatchObject({ productName: 'Termine', layout: 'fill', input: 'Nachricht', footer: foot, children: child });
  });

  it('the screen under the PNG: the box is its own stacking context (zIndex 0), the PNG above the screen', () => {
    const { box, slot, png } = parts(DeviceApp({ file: ROWS[0][0], size: ROWS[0][1], screen: ROWS[0][2], width: 304, left: 64, top: 58, productName: 'A' }));
    expect(style(box).zIndex).toBe(0); // a device in front covers one behind whole (svg-capture agrees with Chromium)
    expect(kids(box)).toEqual([slot, png]); // the screen first, the PNG after it
    expect(style(png).zIndex as number).toBeGreaterThan((style(slot).zIndex as number | undefined) ?? 0);
    expect(style(png).pointerEvents).toBe('none');
  });

  // The placements codegen computed itself in stored compositions (shared-output: r16-phone-chat, r16-ipad-dash,
  // r14-tablet). With the row's rounded values the slot is within 0.1 % of the stored one, which the screen's 1.5 % bleed
  // covers; R14's window, sized to the canvas cut instead of the slot, is not what the component does.
  it.each([
    ['r16-phone-chat (304 at 64, 58)', ROWS[0], 304, 64, 58],
    ['r16-ipad-dash (428 at 22, 54)', ROWS[3], 428, 22, 54],
    ['r14-tablet (315 at 33, 63)', ROWS[3], 315, 33, 63],
  ] as const)('%s: the slot from the row\'s values stays within the bleed of the stored slot', (_run, row, w, left, top) => {
    const [file, size, screen] = row;
    const { width: pw, height: ph } = parseSize(size);
    const h = w * ph / pw;
    const { slot, win } = parts(DeviceApp({ file, size, screen, width: w, left, top, productName: 'A' }));
    const [sx, sy, sw, sh] = STORED[file.replace(/\.png$/, '')]!;
    const b = DEVICE_BLEED * Math.min(win.props.width as number, win.props.height as number);
    const x = style(slot).left as number, y = style(slot).top as number;
    const W = win.props.width as number, H = win.props.height as number;
    // every edge of the component's screen, bleed included, covers the stored slot's edge
    expect(x - b).toBeLessThanOrEqual(sx * w);
    expect(y - b).toBeLessThanOrEqual(sy * h);
    expect(x + W + b).toBeGreaterThanOrEqual((sx + sw) * w);
    expect(y + H + b).toBeGreaterThanOrEqual((sy + sh) * h);
    // and never far past it: at most the bleed beyond (nothing past the bezel)
    for (const d of [sx * w - (x - b), sy * h - (y - b), (x + W + b) - (sx + sw) * w, (y + H + b) - (sy + sh) * h]) {
      expect(d).toBeLessThanOrEqual(2 * b);
    }
    // the screen box is the slot, never the canvas cut (R14's height was 432 − top − slot top)
    expect(H).toBeCloseTo(parseScreen(screen).h * h, 9);
  });

  describe('a chat the canvas cuts', () => {
    const msgs = [createElement(ChatBubble, { key: 'a', from: 'self', text: 'Hallo?' }), createElement(ChatBubble, { key: 'b', from: 'ai', text: 'Ja.' })];
    const [file, size, screen] = ROWS[0];

    it('visibleHeight = canvas height − (top + slot.y × box height), computed by the component', () => {
      for (const [w, top, canvas] of [[304, 58, 432], [304, 120, 432], [204, 8, 432], [300, -40, 500]] as const) {
        const h = w * 1118 / 543;
        const { win } = parts(DeviceApp({ file, size, screen, width: w, left: 0, top, canvasHeight: canvas, productName: 'Chat', layout: 'chat', children: msgs }));
        expect(win.props.visibleHeight as number).toBeCloseTo(canvas - (top + parseScreen(screen).y * h), 9);
      }
    });

    it('cut (r16\'s placement): AppWindow lifts the newest messages above the canvas edge', () => {
      const { win } = parts(DeviceApp({ file, size, screen, width: 304, left: 64, top: 58, canvasHeight: 432, productName: 'Chat', layout: 'chat', children: msgs }));
      const vh = win.props.visibleHeight as number;
      expect(vh).toBeLessThan(win.props.height as number);
      // expand the AppWindow: its chat stack is a box down to the visible line
      const tree = AppWindow(win.props as Parameters<typeof AppWindow>[0]) as StyledEl;
      const stack = walk(tree).find((n) => n.props.style?.maxHeight === '100%');
      expect(stack).toBeDefined();
    });

    it('nothing cut (the whole device in the canvas), or no canvasHeight: the whole-device chat (no lift)', () => {
      const whole = parts(DeviceApp({ file, size, screen, width: 204, left: 114, top: 8, canvasHeight: 432, productName: 'Chat', layout: 'chat', children: msgs }));
      expect(whole.win.props.visibleHeight as number).toBeGreaterThanOrEqual(whole.win.props.height as number);
      const t = AppWindow(whole.win.props as Parameters<typeof AppWindow>[0]) as StyledEl;
      // capped at the body: the stack anchors on the input bar as an uncut chat does
      const stack = walk(t).find((n) => n.props.style?.maxHeight === '100%')!;
      expect(stack.props.style!.height as number).toBeGreaterThan(0);
      const none = parts(DeviceApp({ file, size, screen, width: 304, left: 64, top: 58, productName: 'Chat', layout: 'chat', children: msgs }));
      expect(none.win.props.visibleHeight).toBeUndefined();
      // a non-chat never needs it
      const fill = parts(DeviceApp({ file, size, screen, width: 304, left: 64, top: 58, canvasHeight: 432, productName: 'A' }));
      expect(fill.win.props.visibleHeight).toBeUndefined();
    });
  });

  // R21f (user: "abstract styles same as the templates based on dimension size, including the ipad" — "for low
  // fidelity"): DeviceApp is taught by the low-fidelity pieces rule, so its screen defaults to the template scale; high
  // fidelity (a real product interface) passes fidelity="high" for the device's real points.
  it('fidelity: low (template scale) by default, high on request, passed to the screen', () => {
    const [file, size, screen] = ROWS[3];
    const low = parts(DeviceApp({ file, size, screen, width: 428, productName: 'A', layout: 'dashboard' }));
    expect(low.win.props.fidelity).toBe('low');
    const high = parts(DeviceApp({ file, size, screen, width: 428, productName: 'A', layout: 'dashboard', fidelity: 'high' }));
    expect(high.win.props.fidelity).toBe('high');
    // expanded: the low screen is the slot's own units, the high one the device's points, scaled
    const viewport = (win: StyledEl) => kids(kids(AppWindow(win.props as Parameters<typeof AppWindow>[0]) as StyledEl)[1]!)[0]!;
    expect(style(viewport(low.win)).transform).toBeUndefined();
    expect(String(style(viewport(high.win)).transform)).toMatch(/^scale\(/);
  });

  it('the PNG source is the listed file (staticFile), or an explicit src', () => {
    const [file, size, screen] = ROWS[3];
    expect(String(parts(DeviceApp({ file, size, screen, width: 100, productName: 'A' })).png.props.src)).toMatch(/apple-ipad-pro-11-space-gray-landscape\.png$/);
    expect(parts(DeviceApp({ file, size, screen, width: 100, productName: 'A', src: 'https://cdn.example/x.png' })).png.props.src).toBe('https://cdn.example/x.png');
  });

  it('closed geometry: no style prop', () => {
    // @ts-expect-error style is not a prop
    DeviceApp({ file: ROWS[0][0], size: ROWS[0][1], screen: ROWS[0][2], productName: 'a', style: { top: 1 } });
    expect(true).toBe(true);
  });
});

// T12 fix wave F9 (e2e: 5 of 5 phone runs lost an attempt to tsc): codegen's first draft passes the row's numbers as an
// object (`size={{ w: 543, h: 1118 }}`, `screen={{ x: 4.4, y: 2.1, w: 90.8, h: 95.7 }}`, 4 runs) or an array
// (`size={[543, 1118]}`, `screen={[4.4, 2.1, 90.8, 95.7]}`, 1 run): the printed numbers, the screen in percent. DeviceApp
// takes those forms too; the printed strings take the unchanged path.
describe('DeviceApp: size and screen as numbers too (T12 F9)', () => {
  const [file, size, screen] = ROWS[0]; // the flat phone: 543×1118, 4.4%,2.1%,90.8%,95.7%
  const json = (e: unknown) => JSON.stringify(e, (k, v) => (k === '_owner' || k === '_store' ? undefined : v));
  const asString = json(DeviceApp({ file, size, screen, height: 315, productName: 'Fotos', layout: 'list' }));

  it('an object or an array of the printed numbers draws exactly what the printed strings draw', () => {
    const forms = [
      { size: { w: 543, h: 1118 }, screen: { x: 4.4, y: 2.1, w: 90.8, h: 95.7 } },
      { size: { width: 543, height: 1118 }, screen: { x: 4.4, y: 2.1, width: 90.8, height: 95.7 } },
      { size: [543, 1118] as const, screen: [4.4, 2.1, 90.8, 95.7] as const },
      { size: [543, 1118] as [number, number], screen: [4.4, 2.1, 90.8, 95.7] as [number, number, number, number] },
    ];
    for (const f of forms) {
      expect(json(DeviceApp({ file, ...f, height: 315, productName: 'Fotos', layout: 'list' })), JSON.stringify(f)).toBe(asString);
    }
  });

  it('parses the number forms; a screen of shares (w and h ≤ 1) is read as shares', () => {
    expect(parseSize({ w: 543, h: 1118 })).toEqual({ width: 543, height: 1118 });
    expect(parseSize({ width: 5576, height: 4136 })).toEqual({ width: 5576, height: 4136 });
    expect(parseSize([556, 1122])).toEqual({ width: 556, height: 1122 });
    const near = (a: Record<string, number>, b: Record<string, number>) => { for (const k of Object.keys(b)) expect(a[k]).toBeCloseTo(b[k]!, 12); };
    near(parseScreen({ x: 4.4, y: 2.1, w: 90.8, h: 95.7 }), { x: 0.044, y: 0.021, w: 0.908, h: 0.957 });
    near(parseScreen([7.2, 9.7, 85.7, 80.8]), { x: 0.072, y: 0.097, w: 0.857, h: 0.808 });
    near(parseScreen({ x: 0.044, y: 0.021, w: 0.908, h: 0.957 }), { x: 0.044, y: 0.021, w: 0.908, h: 0.957 });
  });

  it('a malformed number form fails with the same messages as a malformed string', () => {
    expect(() => parseSize({ w: 543 } as never)).toThrow(/size=/);
    expect(() => parseSize([543] as never)).toThrow(/size=/);
    expect(() => parseSize({ w: Number.NaN, h: 1 })).toThrow(/size=/);
    expect(() => parseScreen({ x: 1, y: 2, w: 3 } as never)).toThrow(/screen=/);
    expect(() => parseScreen([1, 2, 3] as never)).toThrow(/screen=/);
  });

  it('the printed strings keep the unchanged path (same results as before)', () => {
    expect(parseSize(size)).toEqual({ width: 543, height: 1118 });
    expect(parseScreen(screen)).toEqual(parseScreen('4.4%,2.1%,90.8%,95.7%'));
    expect(() => parseSize('big')).toThrow(/size=/);
  });
});

// Task 9i R4 (lg3 e2e F5: mob-960 / mob-650 crashed the still gate 2/2): codegen passed `staticFile('device-phone-….png')`
// and DeviceApp prefixed it again, which Remotion refuses inside a render ("already prefixed with the static base"). A
// `file` that already carries the render's static base is used as is; every well-formed `file` (the catalog name) renders
// exactly as before (`fixtures/deviceApp-pre-9i.json`: the element trees at the 9h head 1d4ab14).
describe('DeviceApp file: the catalog name, or already through staticFile (Task 9i R4)', () => {
  const PRE9I = JSON.parse(readFileSync(join(__dirname, 'fixtures', 'deviceApp-pre-9i.json'), 'utf8')) as Record<string, string>;
  const FIX_ROWS = ROWS.filter(([f]) => ['device-phone-flat-portrait.png', 'device-phone-realistic-portrait.png', 'apple-ipad-pro-11-space-gray-landscape.png'].includes(f));
  const ser = (el: unknown): unknown => {
    if (Array.isArray(el)) return el.map(ser);
    if (!el || typeof el !== 'object') return el ?? null;
    const e = el as { type: unknown; props: Record<string, unknown> };
    const { children, ...props } = e.props ?? {};
    const t = typeof e.type === 'string' ? e.type : (e.type as { displayName?: string })?.displayName ?? (e.type as { name?: string })?.name ?? '?';
    return { t, props, children: ser(children) };
  };
  const g = globalThis as { window?: { remotion_staticBase?: string } };
  const had = 'window' in g;
  afterEach(() => { if (!had) delete g.window; else delete g.window!.remotion_staticBase; });
  const src = (file: string) => (parts(DeviceApp({ file, size: '543×1118 rgba', screen: '4.4%,2.1%,90.8%,95.7%', height: 300, productName: 'A' })).png.props as { src: string }).src;

  it('a well-formed file renders exactly as at the 9h head (every fixture case)', () => {
    let n = 0;
    for (const [file, size, screen] of FIX_ROWS) for (const layout of [undefined, 'list', 'chat'] as const) for (const height of [300, 520]) {
      const key = `${file} ${layout ?? 'plain'} h${height}`;
      expect(JSON.stringify(ser(DeviceApp({ file, size, screen, height, productName: 'IONOS Mail', layout, children: createElement('i', { id: 'c' }) }))), key).toBe(PRE9I[key]);
      n++;
    }
    expect(n).toBe(Object.keys(PRE9I).length);
  });

  it('inside a render (a static base): the catalog name goes through staticFile; staticFile(name) is used as is', () => {
    g.window = { ...(g.window ?? {}), remotion_staticBase: '/static-4f1c' };
    expect(src('device-phone-flat-portrait.png')).toBe('/static-4f1c/device-phone-flat-portrait.png');
    expect(() => staticFile(staticFile('device-phone-flat-portrait.png'))).toThrow(/already prefixed/); // why
    expect(src(staticFile('device-phone-flat-portrait.png'))).toBe('/static-4f1c/device-phone-flat-portrait.png');
    // the slug (the app's device class) is the same either way
    const win = (file: string) => parts(DeviceApp({ file, size: '543×1118 rgba', screen: '4.4%,2.1%,90.8%,95.7%', height: 300, productName: 'A' })).win.props as { device: string };
    expect(win(staticFile('device-phone-flat-portrait.png')).device).toBe('device-phone-flat-portrait');
  });

  it('outside a render (no static base) both forms resolve to the same path, as before', () => {
    expect(src('device-phone-flat-portrait.png')).toBe('/device-phone-flat-portrait.png');
    expect(src(staticFile('device-phone-flat-portrait.png'))).toBe('/device-phone-flat-portrait.png');
  });
});
