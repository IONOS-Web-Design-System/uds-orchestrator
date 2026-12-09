import type { ReactNode } from 'react';
import { Img, staticFile } from 'remotion';
import { AppWindow } from './AppWindow';

/**
 * A listed device mockup with its app on its screen (R21c). It owns all of the device's physics, so a composition
 * writes no device geometry: copy the catalog row's values and place the box.
 * - `file`, `size`, `screen`: the row's file name (`apple-ipad-pro-11-space-gray-landscape.png`; Task 9i R4: one already
 *   passed through `staticFile()` is used as is, never prefixed twice), its `size=`
 *   (`5576×4136 rgba`) and its `screen=` (`7.2%,9.7%,85.7%,80.8%`), copied as printed. T12 F9: the printed numbers as
 *   an object or array work too (`{ w: 5576, h: 4136 }`, `{ x: 7.2, y: 9.7, w: 85.7, h: 80.8 }`, `[7.2, 9.7, 85.7, 80.8]`;
 *   the screen in percent as printed, or shares when its w and h are both ≤ 1): codegen's first draft wrote them so.
 * - `left`, `top`, `width` (or `height`): the box on the canvas, its other side from the PNG's aspect (one scale factor);
 *   neither: the PNG's own pixels.
 * - `canvasHeight`: the canvas's height in the same units, so a chat the canvas edge cuts keeps its newest messages in
 *   view (`visibleHeight` = canvas height − (top + the slot's top)).
 * - `productName`, `layout` (`'chat'`, `'list'`, `'dashboard'`: filled by construction), `input`, `footer`, `children`: the app
 *   (`AppWindow`'s).
 * - `fidelity` (R21f): `'low'` (the default; the wireframe direction) draws the screen at the TEMPLATE scale (the canvas's
 *   design-box units, the sheet's bar) with abstract template pieces; `'high'` (a real product interface) at the
 *   device's real points (iPhone 390, iPad 834 / 1032 on the short side), scaled into the slot.
 *
 * It draws the PNG at its own aspect (never stretched, cropped or cover-fitted), `<AppWindow device={slug}>` exactly at
 * the slot (its corners, bleed and safe areas), the PNG above it, and the box as its own
 * stacking context (`zIndex: 0`): a device in front covers one behind whole (Chromium and agent-svc's SVG capture
 * agree). Floating pieces (ai-tile, pill, result card) are its siblings, later or with a higher `zIndex`, so they sit
 * above the PNG.
 */
export function DeviceApp({ file, size, screen, left = 0, top = 0, width, height, canvasHeight, src, fidelity = 'low', productName, layout, input, footer, children }: {
  file: string; size: DeviceSize; screen: DeviceScreen;
  left?: number; top?: number; width?: number; height?: number; canvasHeight?: number; src?: string; fidelity?: 'low' | 'high';
  productName: string; layout?: 'fill' | 'chat' | 'list' | 'dashboard'; input?: string; footer?: ReactNode; children?: ReactNode;
}) {
  const png = parseSize(size);
  const slot = parseScreen(screen);
  const w = width ?? (height !== undefined ? height * png.width / png.height : png.width);
  const h = width !== undefined ? width * png.height / png.width : height ?? png.height;
  const slug = file.replace(/^.*\//, '').replace(/\.[a-z0-9]+$/i, '');
  const visibleHeight = layout === 'chat' && canvasHeight !== undefined ? canvasHeight - (top + slot.y * h) : undefined;
  return (
    <div style={{ position: 'absolute', left, top, width: w, height: h, zIndex: 0 }}>
      <div style={{ position: 'absolute', left: slot.x * w, top: slot.y * h }}>
        <AppWindow productName={productName} width={slot.w * w} height={slot.h * h} device={slug} layout={layout}
          input={input} footer={footer} visibleHeight={visibleHeight} fidelity={fidelity}>
          {children}
        </AppWindow>
      </div>
      <Img src={src ?? deviceSrc(file)} style={{
        position: 'absolute', left: 0, top: 0, width: w, height: h, maxWidth: 'none', zIndex: 1, pointerEvents: 'none',
      }} />
    </div>
  );
}

/** Task 9i R4 (lg3 e2e mob-960 / mob-650: the still gate crashed 2/2): codegen wrapped the catalog name in `staticFile()`
 *  and this component called it again, which Remotion refuses inside a render ("already prefixed with the static base").
 *  A `file` that already starts with the render's static base is the URL; any other is the catalog name, as before. */
function deviceSrc(file: string): string {
  const base = typeof window === 'undefined' ? undefined : (window as { remotion_staticBase?: string }).remotion_staticBase;
  return base && file.startsWith(`${base}/`) ? file : staticFile(file);
}

/** The row's `size=`: the printed string, or its two numbers (T12 F9). */
export type DeviceSize = string | { w: number; h: number } | { width: number; height: number } | readonly [number, number];
/** The row's `screen=`: the printed string, or its four numbers in percent as printed (T12 F9). */
export type DeviceScreen = string | { x: number; y: number; w: number; h: number }
  | { x: number; y: number; width: number; height: number } | readonly [number, number, number, number];

/** A number form's values in order (an array as is, an object by its keys), or null when it is not that shape. */
function numbersOf(v: unknown, keys: readonly (readonly string[])[]): number[] | null {
  if (Array.isArray(v)) return v.length === keys.length ? v.map(Number) : null;
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  for (const names of [keys.map((k) => k[0]!), keys.map((k) => k[k.length - 1]!)]) {
    if (names.every((k) => k in o)) return names.map((k) => Number(o[k]));
  }
  return null;
}

/** A catalog row's `size=` (`5576×4136 rgba`; × or x) as numbers. */
export function parseSize(size: DeviceSize): { width: number; height: number } {
  const bad = () => new Error(`DeviceApp: size= must be the catalog row's "W×H" (got ${JSON.stringify(size)})`);
  if (typeof size !== 'string') {
    const n = numbersOf(size, [['w', 'width'], ['h', 'height']]);
    if (!n || n.some((v) => !Number.isFinite(v))) throw bad();
    return { width: n[0]!, height: n[1]! };
  }
  const m = /^\s*(\d+(?:\.\d+)?)\s*[×xX]\s*(\d+(?:\.\d+)?)/.exec(size);
  if (!m) throw bad();
  return { width: Number(m[1]), height: Number(m[2]) };
}

/** A catalog row's `screen=` (`7.2%,9.7%,85.7%,80.8%`: x, y, w, h in % of the box) as shares. */
export function parseScreen(screen: DeviceScreen): { x: number; y: number; w: number; h: number } {
  const bad = () => new Error(`DeviceApp: screen= must be the catalog row's "x%,y%,w%,h%" (got ${JSON.stringify(screen)})`);
  if (typeof screen !== 'string') {
    const n = numbersOf(screen, [['x'], ['y'], ['w', 'width'], ['h', 'height']]);
    if (!n || n.some((v) => !Number.isFinite(v))) throw bad();
    // percent as printed; a screen of shares (w and h both ≤ 1: no phone or iPad screen is 1 % of its PNG) as is
    const div = n[2]! <= 1 && n[3]! <= 1 ? 1 : 100;
    const [x, y, w, hh] = n.map((v) => v / div) as [number, number, number, number];
    return { x, y, w, h: hh };
  }
  const n = screen.split(',').map((v) => Number(v.trim().replace(/%$/, '')));
  if (n.length !== 4 || n.some((v) => !Number.isFinite(v))) throw bad();
  const [x, y, w, hh] = n.map((v) => v / 100) as [number, number, number, number];
  return { x, y, w, h: hh };
}
