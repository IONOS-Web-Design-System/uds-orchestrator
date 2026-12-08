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

describe('SkeletonBar percent width', () => {
  it('renders a percentage width', () => {
    expect(renderToStaticMarkup(createElement(SkeletonBar, { width: '78%', tone: 'grey' }))).toContain('width:78%');
  });
});
