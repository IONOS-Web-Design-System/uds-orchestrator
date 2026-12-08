import { describe, it, expect, vi } from 'vitest';
import { createElement as h, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
// <Img> needs a composition to render to markup; a plain <img> keeps its src and style.
vi.mock('remotion', async (importOriginal) => {
  const { createElement } = await import('react');
  return { ...(await importOriginal<typeof import('remotion')>()), Img: (p: Record<string, unknown>) => createElement('img', p) };
});
import { BrowserWindow } from '../../ionos/BrowserWindow';
import { AppWindow } from '../../ionos/AppWindow';
import { WindowInset } from '../../ionos/windowInset';
import {
  SiteHero, ShopGrid, BookingSplit, PortfolioGallery, AppDashboard, MailPanes,
} from '../../ionos/siteLayouts';

const inBrowser = (el: ReactNode) => renderToStaticMarkup(
  h(WindowInset.Provider, { value: 12 }, h(BrowserWindow as never, { url: 'x', width: 240, height: 174 }, el)));
const inApp = (el: ReactNode) => renderToStaticMarkup(
  h(WindowInset.Provider, { value: 12 }, h(AppWindow as never, { productName: 'P', width: 240, height: 174 }, el)));
/** Visible words: the text between tags. */
const words = (html: string) => [...html.matchAll(/>([^<>]+)</g)].map((m) => m[1]!.trim()).filter(Boolean);
const only = (html: string, allowed: string[], skip: string[] = []) => {
  for (const w of words(html)) if (!skip.includes(w)) expect(allowed, `"${w}" is not a prop`).toContain(w);
};

describe('siteLayouts: every word is a prop', () => {
  it('SiteHero', () => {
    const html = inBrowser(h(SiteHero, { name: 'Café Sonne', headline: 'Frühstück bis 14 Uhr', cta: 'Reservieren', photo: 'p.jpg' }));
    const allowed = ['Café Sonne', 'Frühstück bis 14 Uhr', 'Reservieren'];
    for (const w of allowed) expect(html).toContain(w);
    only(html, allowed, ['x']);
    expect(html).toContain('<img');
    expect(html).toContain('object-fit:cover');
  });
  it('SiteHero: hero is a Bleed without top, directly under the nav; no photo gives a gradient', () => {
    const html = inBrowser(h(SiteHero, { name: 'N', headline: 'H' }));
    expect(html).toContain('margin-left:-12px;margin-right:-12px');
    expect(html).not.toContain('margin-top:-12px');
    expect(html).not.toContain('<img');
    expect(html).toContain('linear-gradient');
  });
  it('ShopGrid', () => {
    const products = [{ name: 'Gravel One', price: '1.499 €' }, { name: 'Touring', price: '1.199 €', photo: 'a.jpg' }];
    const html = inBrowser(h(ShopGrid, { name: 'Krämer', chips: ['Alle', 'Gravel'], products }));
    const allowed = ['Krämer', 'Alle', 'Gravel', 'Gravel One', '1.499 €', 'Touring', '1.199 €'];
    for (const w of allowed) expect(html).toContain(w);
    only(html, allowed, ['x']);
  });
  it('ShopGrid: 0 products draw 3 placeholder cards, 6 draw 3', () => {
    const cards = (html: string) => html.split('data-card').length - 1;
    expect(cards(inBrowser(h(ShopGrid, { name: 'N', products: [] })))).toBe(3);
    const six = Array.from({ length: 6 }, (_, i) => ({ name: `P${i}`, price: `${i}` }));
    const html = inBrowser(h(ShopGrid, { name: 'N', products: six }));
    expect(cards(html)).toBe(3);
    expect(html).toContain('P2');
    expect(html).not.toContain('P3');
  });
  it('BookingSplit', () => {
    const html = inBrowser(h(BookingSplit, {
      services: [{ name: 'Schnitt', meta: '45 Min' }, { name: 'Farbe' }], month: 'Mai 2026',
      slots: ['10:00', '14:30'], selectedSlot: 1, cta: 'Termin buchen' }));
    const allowed = ['Schnitt', '45 Min', 'Mai 2026', '10:00', '14:30', 'Termin buchen'];
    for (const w of allowed) expect(html).toContain(w);
    expect(html).not.toContain('Farbe'); // the 2nd service is bars, as in the approved layout
    only(html, allowed, ['x']);
  });
  it('PortfolioGallery', () => {
    const html = inBrowser(h(PortfolioGallery, { name: 'Anna Becker', tagline: 'Fotografie', photos: ['a.jpg', 'b.jpg'] }));
    only(html, ['Anna Becker', 'Fotografie'], ['x']);
    expect(html).toContain('Anna Becker');
    expect(html.split('<img').length - 1).toBe(2);
    expect(html.split('data-col').length - 1).toBe(3);
  });
  it('AppDashboard: three figures at most', () => {
    const figures = Array.from({ length: 5 }, (_, i) => ({ label: `L${i}`, value: `V${i}` }));
    const html = inApp(h(AppDashboard, { title: 'Übersicht', figures }));
    expect(html).toContain('Übersicht');
    expect(html).toContain('V2');
    expect(html).not.toContain('V3');
    only(html, ['Übersicht', 'L0', 'V0', 'L1', 'V1', 'L2', 'V2'], ['P']);
  });
  it('MailPanes: renders with one folder and with none', () => {
    const el = (folders?: string[]) => h(MailPanes, { folders, rows: [{ title: 'Markus' }, { title: 'Sophie' }], selected: 1, subject: 'Rückfrage' });
    const html = inApp(el(['Posteingang']));
    for (const w of ['Posteingang', 'Markus', 'Sophie', 'Rückfrage']) expect(html).toContain(w);
    only(html, ['Posteingang', 'Markus', 'Sophie', 'Rückfrage'], ['P']);
    expect(() => inApp(el())).not.toThrow();
  });
  it('no font weight above 600', () => {
    const html = inBrowser(h(SiteHero, { name: 'N', headline: 'H', cta: 'C' })) + inApp(h(AppDashboard, { title: 'T', figures: [{ label: 'a', value: 'b' }] }));
    for (const m of html.matchAll(/font-weight:(\d+)/g)) expect(Number(m[1])).toBeLessThanOrEqual(600);
  });
});
