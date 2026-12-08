import { readFileSync } from 'fs';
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
    only(html, allowed, ['x', ...Array.from({ length: 21 }, (_, i) => String(i + 11))]); // day numbers are digits, not words
    expect(html.split('>15<').length).toBe(2);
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

/** Minimal markup tree: the ancestors of a node, from the root down. */
type N = { tag: string; style: string; parent?: N; kids: N[]; raw: string };
function parse(html: string): N {
  const root: N = { tag: 'root', style: '', kids: [], raw: '' };
  let cur = root;
  for (const m of html.matchAll(/<(\/?)([a-z0-9]+)([^>]*)>/g)) {
    if (m[1]) { cur = cur.parent ?? cur; continue; }
    const n: N = { tag: m[2]!, style: /style="([^"]*)"/.exec(m[3]!)?.[1] ?? '', parent: cur, kids: [], raw: m[0] };
    cur.kids.push(n);
    if (!['img', 'br'].includes(m[2]!)) cur = n;
  }
  return root;
}
const flat = (n: N): N[] => [n, ...n.kids.flatMap(flat)];
const padded = (n: N) => /(^|;)padding(-[a-z]+)?:\s*(?!0)/.test(n.style);
/** Between `node` and the window body (the 12 px padded div) nothing clips or pads. */
function openToBody(node: N) {
  for (let a = node.parent; a; a = a.parent) {
    if (/padding:12px/.test(a.style)) return;
    expect(a.style, 'clips between a Bleed and the window body').not.toContain('overflow:hidden');
    expect(padded(a), 'pads between a Bleed and the window body').toBe(false);
  }
  throw new Error('window body not found');
}

describe('a Bleed reaches the window edges', () => {
  it('SiteHero: nothing between the Bleed and the body clips or pads, and the hero fills the space', () => {
    const tree = parse(inBrowser(h(SiteHero, { name: 'N', headline: 'H', cta: 'C' })));
    const bleed = flat(tree).find((n) => n.style.includes('margin-left:-12px'))!;
    expect(bleed).toBeDefined();
    openToBody(bleed);
    expect(flat(tree).some((n) => n.style.includes('flex:1') && n.kids.includes(bleed))).toBe(true);
  });
  it('ShopGrid: the photo reaches its card edge (no padding between)', () => {
    const tree = parse(inBrowser(h(ShopGrid, { name: 'N', products: [{ name: 'a', price: '1' }] })));
    for (const card of flat(tree).filter((n) => n.raw.includes('data-card'))) {
      const photo = flat(card).find((n) => n.style.includes('linear-gradient'))!;
      for (let a = photo.parent; a && a !== card; a = a.parent) expect(padded(a)).toBe(false);
      expect(padded(card)).toBe(false);
    }
  });
  it('SiteHero: darker fallback gradient and a scrim under the headline, with or without a photo', () => {
    for (const photo of [undefined, 'p.jpg']) {
      const html = inBrowser(h(SiteHero, { name: 'N', headline: 'H', photo }));
      expect(html).toContain('rgba(0,20,50,0.55)');
    }
  });
});

describe('round 2', () => {
  it('PortfolioGallery tiles never use the dark hero gradient; SiteHero does', () => {
    const hero = inBrowser(h(SiteHero, { name: 'N', headline: 'H' }));
    expect(hero).toContain('#6F8FB3');
    const gal = inBrowser(h(PortfolioGallery, { name: 'N' }));
    expect(gal).not.toContain('#6F8FB3');
  });
  it('BookingSplit columns are compact top-aligned groups with a fixed gap, not space-between', () => {
    const html = inBrowser(h(BookingSplit, { services: [{ name: 'S' }], month: 'M', slots: ['1'], cta: 'C' }));
    const anchor = html.indexOf('padding:12px'); // the layout's own markup starts in the window body
    expect(anchor).toBeGreaterThan(-1); // else the slice below is the whole page and the checks go vacuous
    const own = html.slice(anchor);
    expect(own).not.toContain('justify-content:space-between');
    expect(own).not.toMatch(/min-height:0;background-color:#FFFFFF[^"]*flex:1/);
    expect(own).not.toContain('flex:1;min-height:0;background-color'); // service cards are natural height
    expect(html).toContain('gap:7px');
    expect(html).toContain('gap:6px');
  });
  it('the muted day colour comes from tokens', () => {
    expect(readFileSync(new URL('../../ionos/siteLayouts.tsx', import.meta.url), 'utf8')).not.toContain('#B8C4D3');
  });
});

// Fix wave W4 (final review I4): a hybrid on a booking brief keeps its photo — BookingSplit's `photo` is a full-bleed
// header strip across the top of the window body (Bleed top), about a quarter of the body, the two columns below it.
describe('BookingSplit photo (fix wave W4)', () => {
  const booking = (photo?: string) => h(BookingSplit, {
    services: [{ name: 'Schnitt', meta: '45 Min' }], month: 'Mai 2026', slots: ['10:00', '14:30'], selectedSlot: 0, cta: 'Buchen', photo });
  it('no photo: the markup is the two columns as before (no img, no Bleed)', () => {
    const html = inBrowser(booking());
    expect(html).not.toContain('<img');
    expect(html).not.toContain('margin-left:-12px');
  });
  it('a photo: an Img (cover) in a Bleed top, first in the body, nothing between it and the body clips or pads', () => {
    const html = inBrowser(booking('salon.jpg'));
    expect(html).toContain('src="salon.jpg"');
    expect(html).toContain('object-fit:cover');
    const tree = parse(html);
    const bleed = flat(tree).find((n) => n.style.includes('margin-left:-12px'))!;
    expect(bleed).toBeDefined();
    expect(bleed.style).toContain('margin-right:-12px');
    expect(bleed.style).toContain('margin-top:-12px');
    expect(flat(bleed).some((n) => n.raw.includes('src="salon.jpg"'))).toBe(true);
    openToBody(bleed);
    // the strip opens the body: every ancestor up to the body is a first child
    for (let a: N | undefined = bleed; a && !/padding:12px/.test(a.parent?.style ?? ''); a = a.parent) {
      expect(a.parent!.kids[0], 'the strip is the first child up to the body').toBe(a);
    }
    // about a quarter of the body: the strip's wrapper takes 18 % of the content box (+ the 12 px it bleeds up)
    expect(bleed.parent!.style).toContain('height:18%');
    // the columns below it, every word still a prop; two calendar weeks, so the slots and the CTA stay in view
    only(html, ['Schnitt', '45 Min', 'Mai 2026', '10:00', '14:30', 'Buchen'], ['x', ...Array.from({ length: 14 }, (_, i) => String(i + 11))]);
    expect(html).toContain('>24<');
    expect(html).not.toContain('>25<');
    expect(inBrowser(booking())).toContain('>31<'); // without a photo: three weeks, as before
  });
});

// Fix wave W8 (final review M7): a long name in a row with other elements ellipsises instead of running under them.
describe('long names ellipsise in their row (fix wave W8)', () => {
  const LONG = 'Fahrradmanufaktur Müller und Söhne Gesellschaft mit beschränkter Haftung';
  /** The element whose text the name is. */
  const holder = (html: string) => flat(parse(html)).find((n) => n.raw !== '' && html.includes(`${n.raw}${LONG}<`))!;
  const cases: Array<[string, string]> = [
    ['SiteHero nav name', inBrowser(h(SiteHero, { name: LONG, headline: 'H', cta: 'C' }))],
    ['ShopGrid name', inBrowser(h(ShopGrid, { name: LONG, products: [] }))],
    ['AppDashboard title', inApp(h(AppDashboard, { title: LONG, figures: [] }))],
    ['MailPanes subject', inApp(h(MailPanes, { rows: [{ title: 'a' }], subject: LONG }))],
  ];
  it.each(cases)('%s', (_name, html) => {
    const n = holder(html);
    expect(n).toBeDefined();
    for (const d of ['min-width:0', 'overflow:hidden', 'text-overflow:ellipsis', 'white-space:nowrap']) expect(n.style).toContain(d);
  });
});

// Fix wave W10 (ledger 10): the layouts are brand content — no AI token (#095BB1 / AI_START) as a selected accent.
describe('no AI token in the brand layouts (fix wave W10)', () => {
  it('the source imports no AI token and no layout draws its hue', () => {
    const src = readFileSync(new URL('../../ionos/siteLayouts.tsx', import.meta.url), 'utf8');
    expect(src).not.toMatch(/\bAI_(START|END)\b/);
    const html = inBrowser(h(BookingSplit, { services: [{ name: 'S' }], month: 'M', slots: ['1', '2'], selectedSlot: 1, cta: 'C' }))
      + inApp(h(AppDashboard, { title: 'T', figures: [{ label: 'a', value: 'b' }] }))
      + inApp(h(MailPanes, { folders: ['F'], rows: [{ title: 'a' }, { title: 'b' }], selected: 1, subject: 'S' }))
      + inApp(h(MailPanes, { rows: [{ title: 'a' }], subject: 'S' }))
      + inBrowser(h(ShopGrid, { name: 'N', products: [{ name: 'a', price: '1' }] }));
    expect(html).not.toMatch(/#095BB1/i);
    expect(html).toContain('#1474C4'); // BUTTON_BLUE carries the selected accents
  });
});
