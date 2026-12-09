import { createElement as h, type ReactElement } from 'react';
import { BrowserWindow } from '../../ionos/BrowserWindow';
import { AppWindow } from '../../ionos/AppWindow';
import { WindowInset } from '../../ionos/windowInset';
import {
  SiteHero, ShopGrid, BookingSplit, PortfolioGallery, AppDashboard, MailPanes,
} from '../../ionos/siteLayouts';

/** The six site layouts in their windows as MomentLayout's context slot draws them (inset 12), with and without photos
 *  (fixture `fixtures/siteLayouts-pre-9j.json`, rendered at 6b69967 before Task 9j J3 made the placeholders neutral). */
export function SITE_LAYOUT_CASES(): [string, ReactElement][] {
  const inBrowser = (el: ReactElement) => h(WindowInset.Provider, { value: 12 }, h(BrowserWindow as never, { url: 'x.de', width: 240, height: 174 }, el));
  const inApp = (el: ReactElement) => h(WindowInset.Provider, { value: 12 }, h(AppWindow as never, { productName: 'P', width: 240, height: 174 }, el));
  const three = (photo: boolean) => ['Gravel One', 'Touring', 'Cargo'].map((name, i) => ({ name, price: `${i + 1},00 €`, ...(photo ? { photo: `p${i}.jpg` } : {}) }));
  return [
    ['SiteHero no photo', inBrowser(h(SiteHero, { name: 'Café Sonne', headline: 'Frühstück bis 14 Uhr', cta: 'Reservieren' }))],
    ['SiteHero photo', inBrowser(h(SiteHero, { name: 'Café Sonne', headline: 'Frühstück bis 14 Uhr', cta: 'Reservieren', photo: 'hero.jpg' }))],
    ['ShopGrid empty', inBrowser(h(ShopGrid, { name: 'Krämer', products: [] }))],
    ['ShopGrid no photos', inBrowser(h(ShopGrid, { name: 'Krämer', chips: ['Alle', 'Gravel'], products: three(false) }))],
    ['ShopGrid photos', inBrowser(h(ShopGrid, { name: 'Krämer', chips: ['Alle', 'Gravel'], products: three(true) }))],
    ['ShopGrid mixed', inBrowser(h(ShopGrid, { name: 'Krämer', products: [three(true)[0]!, three(false)[1]!] }))],
    ['BookingSplit no photo', inBrowser(h(BookingSplit, { services: [{ name: 'Schnitt', meta: '45 Min' }], month: 'Mai 2026', slots: ['10:00', '14:30'], selectedSlot: 1, cta: 'Buchen' }))],
    ['BookingSplit photo', inBrowser(h(BookingSplit, { services: [{ name: 'Schnitt', meta: '45 Min' }], month: 'Mai 2026', slots: ['10:00', '14:30'], selectedSlot: 1, cta: 'Buchen', photo: 'salon.jpg' }))],
    ['PortfolioGallery no photos', inBrowser(h(PortfolioGallery, { name: 'Anna Becker', tagline: 'Fotografie' }))],
    ['PortfolioGallery 2 photos', inBrowser(h(PortfolioGallery, { name: 'Anna Becker', photos: ['a.jpg', 'b.jpg'] }))],
    ['PortfolioGallery 6 photos', inBrowser(h(PortfolioGallery, { name: 'Anna Becker', photos: ['a', 'b', 'c', 'd', 'e', 'f'].map((x) => `${x}.jpg`) }))],
    ['AppDashboard', inApp(h(AppDashboard, { title: 'Übersicht', figures: [{ label: 'Besucher', value: '1.204' }, { label: 'Umsatz', value: '3.410 €' }] }))],
    ['MailPanes folders', inApp(h(MailPanes, { folders: ['Posteingang', 'Gesendet'], rows: [{ title: 'Markus' }, { title: 'Sophie' }], selected: 1, subject: 'Rückfrage' }))],
    ['MailPanes no folders', inApp(h(MailPanes, { rows: [{ title: 'Markus' }], subject: 'Rückfrage' }))],
  ];
}
