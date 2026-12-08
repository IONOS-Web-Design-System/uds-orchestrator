import { readFileSync } from 'fs';
import { describe, it, expect } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Bleed } from '../../ionos/Bleed';
import { FocusCard } from '../../ionos/FocusCard';
import { BrowserWindow } from '../../ionos/BrowserWindow';
import { AppWindow } from '../../ionos/AppWindow';
import { SkeletonBar } from '../../ionos/parts';
import { BleedInset, WindowInset } from '../../ionos/windowInset';

const b = (top?: boolean) => createElement(Bleed, { top, children: createElement('i') });

describe('Bleed', () => {
  it('in a FocusCard cancels the 20 px padding on both sides', () => {
    const h = renderToStaticMarkup(createElement(FocusCard, { ai: false, width: 300, height: 200 }, b()));
    expect(h).toContain('margin-left:-20px;margin-right:-20px');
    expect(h).toContain('width:calc(100% + 40px)');
    expect(h).not.toContain('margin-top');
  });
  it('top also cancels the top padding', () => {
    expect(renderToStaticMarkup(createElement(FocusCard, { ai: false, width: 300, height: 200 }, b(true)))).toContain('margin-top:-20px');
  });
  it('in a window body under the 12 px inset it cancels 12', () => {
    for (const W of [BrowserWindow, AppWindow] as const) {
      const h = renderToStaticMarkup(createElement(WindowInset.Provider, { value: 12 },
        createElement(W as never, { url: 'x', productName: 'x', width: 300, height: 200 }, b())));
      expect(h).toContain('margin-left:-12px;margin-right:-12px');
      expect(h).toContain('width:calc(100% + 24px)');
    }
  });
  it('in a window without the inset, and outside any provider, margins are 0', () => {
    const h = renderToStaticMarkup(createElement(BrowserWindow, { url: 'x', width: 300, height: 200 }, b(true)));
    expect(h).not.toContain('margin');
    expect(renderToStaticMarkup(b(true))).not.toContain('margin');
    expect(renderToStaticMarkup(createElement(BleedInset.Provider, { value: 0 }, b()))).not.toContain('margin');
  });
});

describe('Bleed resets through nested windows', () => {
  it('a window inside a FocusCard hands a nested Bleed 0', () => {
    for (const W of [BrowserWindow, AppWindow] as const) {
      const h = renderToStaticMarkup(createElement(FocusCard, { ai: false, width: 400, height: 300 },
        createElement(W as never, { url: 'x', productName: 'x', width: 300, height: 200 }, b(true))));
      expect(h.split('margin-left').length - 1, W.name).toBe(0);
      expect(h).not.toContain('margin-top');
    }
  });
  it('a non-sheet AppWindow under the 12 px inset gives Bleed 0, even inside a padded card', () => {
    // Fix wave W10 (ledger 8): the outer BleedInset 20 (a FocusCard's) is what the window must reset; without it the
    // default 0 would pass this test with no reset at all.
    for (const p of [{ layout: 'list' }, { layout: 'chat' }, { footer: createElement('i') }]) {
      const h = renderToStaticMarkup(createElement(BleedInset.Provider, { value: 20 }, createElement(WindowInset.Provider, { value: 12 },
        createElement(AppWindow, { productName: 'x', width: 300, height: 200, ...p } as never, b()))));
      expect(h).not.toContain('margin-left:-');
    }
  });
  it('Bleed top in a window under the inset gets margin-top -12', () => {
    const h = renderToStaticMarkup(createElement(WindowInset.Provider, { value: 12 },
      createElement(BrowserWindow, { url: 'x', width: 300, height: 200 }, b(true))));
    expect(h).toContain('margin-top:-12px');
  });
});

describe('the windows call their hooks unconditionally (fix wave W10, ledger 7)', () => {
  it('no useBleedInset() / useWindowInset() behind ||, && or ?', () => {
    for (const f of ['BrowserWindow', 'AppWindow']) {
      const src = readFileSync(new URL(`../../ionos/${f}.tsx`, import.meta.url), 'utf8');
      expect(src, f).toContain('useBleedInset()');
      expect(src, f).not.toMatch(/(\|\||&&|\?)\s*use(Bleed|Window)Inset\(/);
    }
  });
});

describe('SkeletonBar percent width', () => {
  it('renders a percentage width', () => {
    expect(renderToStaticMarkup(createElement(SkeletonBar, { width: '78%', tone: 'grey' }))).toContain('width:78%');
  });
});
