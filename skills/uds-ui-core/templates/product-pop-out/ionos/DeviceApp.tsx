import type { ReactNode } from 'react';
import { Img, staticFile } from 'remotion';
import { AppWindow } from './AppWindow';

/**
 * A listed device mockup with its app on its screen (R21c). It owns all of the device's physics, so a composition
 * writes no device geometry: copy the catalog row's values and place the box.
 * - `file`, `size`, `screen`: the row's file name (`apple-ipad-pro-11-space-gray-landscape.png`), its `size=`
 *   (`5576×4136 rgba`) and its `screen=` (`7.2%,9.7%,85.7%,80.8%`), copied as printed.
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
  file: string; size: string; screen: string;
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
      <Img src={src ?? staticFile(file)} style={{
        position: 'absolute', left: 0, top: 0, width: w, height: h, maxWidth: 'none', zIndex: 1, pointerEvents: 'none',
      }} />
    </div>
  );
}

/** A catalog row's `size=` (`5576×4136 rgba`; × or x) as numbers. */
export function parseSize(size: string): { width: number; height: number } {
  const m = /^\s*(\d+(?:\.\d+)?)\s*[×xX]\s*(\d+(?:\.\d+)?)/.exec(size);
  if (!m) throw new Error(`DeviceApp: size= must be the catalog row's "W×H" (got ${JSON.stringify(size)})`);
  return { width: Number(m[1]), height: Number(m[2]) };
}

/** A catalog row's `screen=` (`7.2%,9.7%,85.7%,80.8%`: x, y, w, h in % of the box) as shares. */
export function parseScreen(screen: string): { x: number; y: number; w: number; h: number } {
  const n = screen.split(',').map((v) => Number(v.trim().replace(/%$/, '')));
  if (n.length !== 4 || n.some((v) => !Number.isFinite(v))) {
    throw new Error(`DeviceApp: screen= must be the catalog row's "x%,y%,w%,h%" (got ${JSON.stringify(screen)})`);
  }
  const [x, y, w, hh] = n.map((v) => v / 100) as [number, number, number, number];
  return { x, y, w, h: hh };
}
