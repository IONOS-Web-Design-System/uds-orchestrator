import { createElement, type ReactElement } from 'react';
import { BrowserWindow } from '../../ionos/BrowserWindow';
import { AppWindow } from '../../ionos/AppWindow';
import { ChatBubble } from '../../ionos/ChatBubble';

/** BrowserWindow and AppWindow as every caller outside MomentLayout draws them (IONOS small, stage-free legs, device
 *  screens): the T12 fix wave's window inset must leave each one's markup byte for byte as before (fixture
 *  `fixtures/windows-pre-t12.json`, rendered by the templates before the inset existed). */
export function WINDOW_CASES(): [string, ReactElement][] {
  const site = createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 8 } },
    createElement('div', { style: { fontSize: 12, fontWeight: 600 } }, 'Café am Markt'),
    createElement('div', { style: { width: 120, height: 60, borderRadius: 8, background: '#ddd' } }));
  const abs = createElement('img', { src: 'photo.png', style: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', objectFit: 'cover' } });
  const bubbles = [createElement(ChatBubble, { key: 'a', from: 'self', text: 'Habt ihr heute offen?', shimmer: 0 }), createElement(ChatBubble, { key: 'b', from: 'ai', text: 'Ja, bis 18 Uhr.', shimmer: 0 })];
  const cases: [string, ReactElement][] = [];
  for (const [w, h] of [[360, 260], [240, 174], [180, 10], [0, 0], [432, 300]] as const) {
    cases.push([`browser ${w}x${h} empty`, createElement(BrowserWindow, { url: 'cafe-am-markt.de', width: w, height: h })]);
    cases.push([`browser ${w}x${h} site`, createElement(BrowserWindow, { url: 'a-very-long-domain-name-for-a-bakery.de', width: w, height: h }, site)]);
    cases.push([`browser ${w}x${h} photo`, createElement(BrowserWindow, { url: 'x.de', width: w, height: h }, abs)]);
    cases.push([`app ${w}x${h} plain`, createElement(AppWindow, { productName: 'Website-Baukasten', width: w, height: h }, site)]);
    cases.push([`app ${w}x${h} fill`, createElement(AppWindow, { productName: 'Mail', width: w, height: h, layout: 'fill' }, site)]);
    cases.push([`app ${w}x${h} chat`, createElement(AppWindow, { productName: 'Chat', width: w, height: h, layout: 'chat' }, bubbles)]);
    cases.push([`app ${w}x${h} list`, createElement(AppWindow, { productName: 'Liste', width: w, height: h, layout: 'list' }, site)]);
    cases.push([`app ${w}x${h} dashboard`, createElement(AppWindow, { productName: 'Dash', width: w, height: h, layout: 'dashboard' }, site)]);
    cases.push([`app ${w}x${h} footer`, createElement(AppWindow, { productName: 'F', width: w, height: h, footer: createElement('span', null, 'f') }, site)]);
  }
  for (const [w, h] of [[190.7, 413.6], [255, 365], [500, 360]] as const) {
    cases.push([`app device=true ${w}x${h}`, createElement(AppWindow, { productName: 'Frontdesk', width: w, height: h, device: true }, site)]);
    cases.push([`app device phone ${w}x${h} chat`, createElement(AppWindow, { productName: 'Chat', width: w, height: h, device: 'device-phone-flat-portrait', layout: 'chat' }, bubbles)]);
    cases.push([`app device ipad ${w}x${h} list high`, createElement(AppWindow, { productName: 'Termine', width: w, height: h, device: 'ipad-11', layout: 'list', fidelity: 'high' }, site)]);
    cases.push([`app device true ${w}x${h} dashboard`, createElement(AppWindow, { productName: 'Dash', width: w, height: h, device: true, layout: 'dashboard' }, site)]);
  }
  return cases;
}
