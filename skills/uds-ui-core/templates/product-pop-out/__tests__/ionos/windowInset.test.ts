import { describe, it, expect, vi } from 'vitest';
import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// T12 fix wave F7 (e2e: 19 of 21 frame/prompt runs drew the site's name, photo and bars flush against the window's left
// edge): inside MomentLayout's context slot a BrowserWindow or plain AppWindow insets its content by 12 board px by
// itself; outside MomentLayout both windows render exactly as before. MomentLayout's remotion hooks are stubbed as in
// momentLayout.test.ts.
vi.mock('remotion', async (importOriginal) => ({
  ...(await importOriginal<typeof import('remotion')>()),
  useCurrentFrame: () => 0,
  useVideoConfig: () => ({
    width: 1280, height: 960, fps: 30, durationInFrames: 150, id: 'test', defaultProps: {}, props: {},
    defaultCodec: null, defaultOutName: null, defaultVideoImageFormat: null, defaultPixelFormat: null, defaultProResProfile: null,
  }),
}));

import { BrowserWindow } from '../../ionos/BrowserWindow';
import { AppWindow } from '../../ionos/AppWindow';
import { MomentLayout } from '../../ionos/MomentLayout';
import { MOMENT_WINDOW_INSET, WindowInset, useWindowInset } from '../../ionos/windowInset';
import { WINDOW_CASES } from './windowCases';

const PRE = JSON.parse(readFileSync(join(__dirname, 'fixtures', 'windows-pre-t12.json'), 'utf8')) as Record<string, string>;
const site = createElement('i', { id: 'site' });
/** The window body: the element whose only child is the site. */
const bodyOf = (html: string) => /<div style="([^"]*)"><i id="site"><\/i><\/div>/.exec(html)?.[1] ?? null;
const inMoment = (layout: 'frame' | 'prompt', win: ReactElement) => renderToStaticMarkup(createElement(MomentLayout, {
  layout, still: true, marker: 'none', context: () => win,
  ...(layout === 'prompt' ? { prompt: { text: 'Yogastudio in Freiburg' } } : { focus: () => createElement('b') }),
}));

describe('window inset (T12 F7)', () => {
  it('is 12 board px under MomentLayout, 0 by default', () => {
    expect(MOMENT_WINDOW_INSET).toBe(12);
    const Probe = () => createElement('b', null, String(useWindowInset()));
    expect(renderToStaticMarkup(createElement(Probe))).toBe('<b>0</b>');
  });

  it('outside MomentLayout every window renders its pre-T12 markup, byte for byte', () => {
    const cases = WINDOW_CASES();
    expect(cases.map(([n]) => n)).toEqual(Object.keys(PRE));
    for (const [name, el] of cases) expect(renderToStaticMarkup(el), name).toBe(PRE[name]);
  });

  it('in MomentLayout\'s context slot (frame and prompt) a BrowserWindow pads its body; the body keeps its height and clip', () => {
    for (const layout of ['frame', 'prompt'] as const) {
      const body = bodyOf(inMoment(layout, createElement(BrowserWindow, { url: 'cafe-am-markt.de', width: 240, height: 174 }, site)));
      expect(body, layout).toBe('height:146px;flex-shrink:0;position:relative;overflow:hidden;background-color:#FFFFFF;box-sizing:border-box;padding:12px');
    }
  });

  it('a plain AppWindow pads its body too; a device screen (DeviceApp\'s AppWindow) does not change', () => {
    const plain = bodyOf(inMoment('frame', createElement(AppWindow, { productName: 'Website-Baukasten', width: 240, height: 174 }, site)));
    expect(plain).toBe('height:144px;flex-shrink:0;position:relative;overflow:hidden;background-color:#FFFFFF;box-sizing:border-box;padding:12px');
    const device = createElement(AppWindow, { productName: 'Fotos', width: 140, height: 300, device: 'device-phone-flat-portrait', layout: 'list' }, site);
    const alone = renderToStaticMarkup(device);
    expect(inMoment('frame', device)).toContain(alone);
  });

  it('the provider wraps the context slot only: a window anywhere else in the board is not padded', () => {
    const html = renderToStaticMarkup(createElement(MomentLayout, {
      layout: 'frame', still: true, marker: 'none', context: () => createElement('u'),
      focus: () => createElement(BrowserWindow, { url: 'x.de', width: 335, height: 206 }, site),
    }));
    expect(bodyOf(html)).toBe('height:178px;flex-shrink:0;position:relative;overflow:hidden;background-color:#FFFFFF');
  });

  it('any provided inset pads the body (the windows read the context, not MomentLayout)', () => {
    const html = renderToStaticMarkup(createElement(WindowInset.Provider, { value: 20 },
      createElement(BrowserWindow, { url: 'x.de', width: 200, height: 100 }, site)));
    expect(bodyOf(html)).toContain('box-sizing:border-box;padding:20px');
  });
});

// Task 9i R8 (lg3 e2e ix-list: the product bar read "IONOS IONOS Webmail", the logo beside a productName that repeats the
// brand): in MomentLayout's context slot (IONOS large only) a leading "IONOS " in productName is not drawn beside the
// logo; everywhere else the name is drawn as given (the pre-T12 fixture above holds every other window byte for byte).
describe('the product bar never repeats the brand beside its logo, under MomentLayout only (Task 9i R8)', () => {
  const name = (html: string) => [...html.matchAll(/text-overflow:ellipsis">([^<]*)<\/div>/g)].map((m) => m[1]);
  const app = (productName: string) => createElement(AppWindow, { productName, width: 240, height: 174 }, site);
  it('MomentLayout\'s frame: "IONOS Webmail" reads "Webmail" beside the logo; a name without the brand word is as given', () => {
    expect(name(inMoment('frame', app('IONOS Webmail')))).toEqual(['Webmail']);
    expect(name(inMoment('frame', app('ionos  Cloud Panel')))).toEqual(['Cloud Panel']);
    expect(name(inMoment('frame', app('Managed Nextcloud')))).toEqual(['Managed Nextcloud']);
    expect(name(inMoment('frame', app('IONOS')))).toEqual(['IONOS']); // the brand word alone is the name
    expect(name(inMoment('frame', app('IONOSphere')))).toEqual(['IONOSphere']);
  });
  it('outside MomentLayout the name is drawn as given, byte for byte', () => {
    for (const n of ['IONOS Webmail', 'ionos  Cloud Panel', 'IONOS']) {
      expect(name(renderToStaticMarkup(app(n))), n).toEqual([n]);
    }
  });
});
