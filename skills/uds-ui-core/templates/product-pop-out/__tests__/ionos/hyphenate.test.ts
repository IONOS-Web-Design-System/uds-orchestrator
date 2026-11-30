import { readFileSync } from 'node:fs';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// R3 H: German hyphenation for the wrapping IONOS labels. agent-svc renders in Debian's Chromium, launched by
// Remotion with --disable-component-update, so its hyphenation dictionaries never download and CSS `hyphens: auto`
// breaks nothing (verified in the pipeline-agent-svc container, r3-hyph-mockup-report.md H1). The templates insert
// soft hyphens (U+00AD) from the vendored German patterns instead; Chromium honours those everywhere.
// `getInputProps` is stubbed: `inputs` is what the render passes (agent-svc puts the market in every render's props).
const inputs = vi.hoisted(() => ({ props: {} as Record<string, unknown>, throws: false, reads: 0 }));
vi.mock('remotion', async (importOriginal) => ({
  ...(await importOriginal<typeof import('remotion')>()),
  getInputProps: () => {
    inputs.reads++;
    if (inputs.throws) throw new Error('You cannot call `getInputProps()` from a <Player>.');
    return inputs.props;
  },
}));

import { AiThinkingCard } from '../../ionos/AiThinkingCard';
import { AiTile } from '../../ionos/AiTile';
import { AppWindow } from '../../ionos/AppWindow';
import { BrowserWindow } from '../../ionos/BrowserWindow';
import { IllustrationButton } from '../../ionos/IllustrationButton';
import { copyLang, hyphenate, SHY } from '../../ionos/hyphenate';
import { DE_PATTERN_COUNT, DE_PATTERNS } from '../../ionos/hyphenPatternsDe';
import { kids, walk, type StyledEl } from './helpers';

const style = (el: StyledEl) => (el.props.style ?? {}) as Record<string, unknown>;
/** Soft hyphens shown as '-', so an expectation reads like the break points. */
const show = (s: unknown) => String(s).replaceAll(SHY, '-');
const strip = (s: unknown) => String(s).replaceAll(SHY, '');
const textOf = (root: unknown, visible: string) =>
  walk(root).find((n) => typeof n.props.children === 'string' && strip(n.props.children) === visible) as StyledEl;

const g = globalThis as { window?: unknown };
let hadWindow = false;
beforeEach(() => {
  Object.assign(inputs, { props: {}, throws: false, reads: 0 });
  hadWindow = 'window' in g;
});
afterEach(() => { if (!hadWindow) delete g.window; });

describe('hyphenate: soft hyphens from the German patterns', () => {
  it('the vendored pattern set is complete (hyph-de-1996, 2024-02-28)', () => {
    expect(DE_PATTERNS.trim().split(/\s+/)).toHaveLength(DE_PATTERN_COUNT);
    expect(DE_PATTERN_COUNT).toBe(36709);
  });

  it.each([
    ['Zusammenfassung', 'Zu-sam-men-fas-sung'],
    ['Telefonassistent', 'Te-le-fon-as-sis-tent'],
    ['Kundenkommunikation', 'Kun-den-kom-mu-ni-ka-ti-on'],
    ['Kundenanrufe', 'Kun-den-an-ru-fe'],
    ['Automatische', 'Au-to-ma-ti-sche'],
  ])('%s breaks at its syllable boundaries: %s', (word, expected) => {
    expect(show(hyphenate(word, 'de'))).toBe(expected);
  });

  it('a compound with its own hyphen keeps it and breaks only the long part', () => {
    expect(show(hyphenate('KI-Telefonassistent', 'de'))).toBe('KI-Te-le-fon-as-sis-tent');
    expect(hyphenate('E-Mail', 'de')).toBe('E-Mail');
  });

  it('keeps the case and every character: removing the soft hyphens gives the copy back', () => {
    expect(show(hyphenate('Zusammenfassung aller Anrufe', 'de'))).toBe('Zu-sam-men-fas-sung al-ler An-ru-fe');
    for (const s of ['Automatische Zusammenfassung aller Kundenanrufe', '  Ünïcode <b>& co ', 'Preisliste.pdf', '24/7 Überwachung!', 'Größenänderung 🚀 jetzt']) {
      expect(strip(hyphenate(s, 'de'))).toBe(s);
    }
  });

  it('words under 5 letters stay whole; no break leaves fewer than 2 letters on a side', () => {
    for (const w of ['KI', 'Mail', 'Abo', 'Tool', 'Über']) expect(hyphenate(w, 'de')).toBe(w);
    expect(show(hyphenate('Anruf', 'de'))).toBe('An-ruf');
    for (const w of ['Zusammenfassung', 'Kundenanrufe', 'Automatische', 'aller']) {
      const parts = show(hyphenate(w, 'de')).split('-');
      expect(parts[0]!.length).toBeGreaterThanOrEqual(2);
      expect(parts.at(-1)!.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('German only: any other language, or copy that already carries soft hyphens, is returned unchanged', () => {
    for (const lang of ['de', 'de-DE', 'de-AT', 'DE']) expect(hyphenate('Zusammenfassung', lang)).toContain(SHY);
    for (const lang of ['en', 'en-GB', 'fr', 'nl', 'pl', '']) {
      expect(hyphenate('Internationalization responsibilities', lang)).toBe('Internationalization responsibilities');
      expect(hyphenate('Zusammenfassung', lang)).toBe('Zusammenfassung');
    }
    const own = `Zusam${SHY}menfassung`;
    expect(hyphenate(own, 'de')).toBe(own);
  });
});

// R5 (R3 review minor 5): a soft hyphen inside an acronym, an address or a name would break it where no reader expects
// a break ("IO-NOS", "in-fo@io-nos.de", "Preis-lis-te.pdf"). Such tokens stay whole; ordinary words beside them do not.
describe('hyphenate: protected tokens stay whole', () => {
  const none = (s: string) => expect(hyphenate(s, 'de')).toBe(s);

  it('all-caps words: IONOS, DSGVO, KI, ZUSAMMENFASSUNG', () => {
    for (const w of ['IONOS', 'DSGVO', 'KI', 'ZUSAMMENFASSUNG', 'IONOS-KUNDENSERVICE']) none(w);
    expect(show(hyphenate('IONOS Kundenkommunikation', 'de'))).toBe('IONOS Kun-den-kom-mu-ni-ka-ti-on');
  });

  it('a compound with an acronym keeps the acronym whole; its other part still follows the 5-letter rule', () => {
    expect(show(hyphenate('DSGVO-konform', 'de'))).toBe('DSGVO-kon-form');
    expect(strip(hyphenate('DSGVO-konform', 'de')).startsWith('DSGVO-')).toBe(true);
    expect(hyphenate('DSGVO-konform', 'de').indexOf(SHY)).toBeGreaterThan('DSGVO-'.length);
    expect(show(hyphenate('KI-Telefonassistent', 'de'))).toBe('KI-Te-le-fon-as-sis-tent');
  });

  it('e-mail addresses, URLs, file names: any token touching @ / . _ : inside it', () => {
    for (const t of [
      'info@ionos.de', 'https://ionos.de/hosting', 'ionos.de/hosting', 'www.ionos.de', 'Preisliste.pdf',
      'Rechnungsstellung_final.xlsx', 'Kundenkommunikation/Telefonassistent', 'Kundenanrufe:Zusammenfassung',
      '(Preisliste.pdf)', '/hosting/Kundenkommunikation', '.Zusammenfassung', 'Kundenanrufe@Zusammenfassung',
    ]) none(t);
    expect(show(hyphenate('Preisliste.pdf hochladen', 'de'))).toBe('Preisliste.pdf hoch-la-den');
    expect(show(hyphenate('Kontakt: info@ionos.de Zusammenfassung', 'de'))).toBe('Kon-takt: info@ionos.de Zu-sam-men-fas-sung');
  });

  it('versions: a token with a digit run and dots', () => {
    for (const t of ['Telefonassistent-2.0.1', 'v2.1-Zusammenfassung', 'Rechnungsstellung2.0']) none(t);
    expect(show(hyphenate('Version 2.0 Telefonassistent', 'de'))).toBe('Ver-si-on 2.0 Te-le-fon-as-sis-tent');
  });

  it('sentence punctuation is not an address: a word before a final . : , ! ? … still hyphenates', () => {
    expect(show(hyphenate('Zusammenfassung aller Kundenanrufe.', 'de'))).toBe('Zu-sam-men-fas-sung al-ler Kun-den-an-ru-fe.');
    expect(show(hyphenate('Zusammenfassung: Kundenanrufe!', 'de'))).toBe('Zu-sam-men-fas-sung: Kun-den-an-ru-fe!');
    expect(show(hyphenate('Kundenanrufe... Zusammenfassung?', 'de'))).toBe('Kun-den-an-ru-fe... Zu-sam-men-fas-sung?');
  });

  it('SHY is the escape \\u00AD in the source, never an invisible literal', () => {
    expect(SHY).toBe('\u00AD');
    const src = readFileSync(new URL('../../ionos/hyphenate.ts', import.meta.url), 'utf8');
    expect(src).not.toContain('\u00AD');
    expect(src).toContain("SHY = '\\u00AD'");
  });
});

describe('copyLang: the explicit prop, else the render\'s market, else German', () => {
  it('outside a render (no window): German', () => {
    delete g.window;
    expect(copyLang()).toBe('de');
  });

  it('follows the market agent-svc passes in the render\'s input props (re-renders translate the copy)', () => {
    for (const [market, lang] of [['de', 'de'], ['en', 'en'], ['gb', 'en-GB'], ['fr', 'fr'], ['nl', 'nl'], ['pl', 'pl']]) {
      g.window = {}; // a new page: one render
      inputs.props = { market };
      expect(copyLang()).toBe(lang);
    }
    g.window = {};
    inputs.props = {};
    expect(copyLang()).toBe('de');
  });

  it('reads the market once per page: the input props of a render never change', () => {
    g.window = {};
    inputs.props = { market: 'fr' };
    expect(copyLang()).toBe('fr');
    inputs.props = { market: 'nl' };
    for (let i = 0; i < 5; i++) expect(copyLang()).toBe('fr');
    expect(inputs.reads).toBe(1);
    g.window = {}; // the next page reads its own
    expect(copyLang()).toBe('nl');
    expect(inputs.reads).toBe(2);
    // a <Player> page (getInputProps throws) is German, and is not asked again either
    g.window = {};
    inputs.throws = true;
    expect(copyLang()).toBe('de');
    expect(copyLang()).toBe('de');
    expect(inputs.reads).toBe(3);
  });

  it('a <Player> (getInputProps throws) falls back to German; an explicit lang always wins', () => {
    g.window = {};
    inputs.throws = true;
    expect(copyLang()).toBe('de');
    g.window = {};
    inputs.throws = false;
    inputs.props = { market: 'fr' };
    expect(copyLang('de')).toBe('de');
    expect(copyLang('en')).toBe('en');
  });
});

describe('the wrapping labels hyphenate; the one-line labels stay on ellipsis', () => {
  it('AiTile M: a long German compound breaks with a hyphen at a syllable boundary', () => {
    for (const label of ['Telefonassistent', 'KI-Telefonassistent', 'Zusammenfassung']) {
      const el = AiTile({ size: 'm', label }) as StyledEl;
      const l = kids(el)[1]!;
      expect(strip(l.props.children)).toBe(label);
      expect(show(l.props.children)).toBe(show(hyphenate(label, 'de')));
      expect(String(l.props.children)).toContain(SHY);
      expect(l.props.lang).toBe('de');
      // soft hyphens only (identical on every platform), and `anywhere` stays the last resort
      expect(style(l)).toMatchObject({ hyphens: 'manual', overflowWrap: 'anywhere', WebkitLineClamp: 2 });
    }
    expect(show(kids(AiTile({ size: 'm', label: 'Telefonassistent' }) as StyledEl)[1]!.props.children)).toBe('Te-le-fon-as-sis-tent');
  });

  it('AiTile L (one clamped line) stays unhyphenated: a hyphen there only ends the line before its ellipsis', () => {
    // Container still (r3 report): L "Kundenkommunikation" with soft hyphens put the ellipsis past the tile's label box
    // (its last dot clipped, the line off centre); one line never continues the word, so it gains nothing.
    for (const label of ['Zusammenfassung', 'Kundenkommunikation']) {
      const l = kids(AiTile({ size: 'l', label }) as StyledEl)[1]!;
      expect(l.props.children).toBe(label);
      expect(l.props.lang).toBe('de');
      expect(style(l)).toMatchObject({ overflowWrap: 'anywhere', WebkitLineClamp: 1, textOverflow: 'ellipsis' });
    }
  });

  it('AiThinkingCard title hyphenates its German copy and keeps the 2-line clamp', () => {
    const title = 'Automatische Zusammenfassung aller Kundenanrufe';
    const t = textOf(AiThinkingCard({ state: 'process', title }), title);
    expect(show(t.props.children)).toBe('Au-to-ma-ti-sche Zu-sam-men-fas-sung al-ler Kun-den-an-ru-fe');
    expect(t.props.lang).toBe('de');
    expect(style(t)).toMatchObject({ hyphens: 'manual', overflowWrap: 'anywhere', WebkitLineClamp: 2, textOverflow: 'ellipsis' });
  });

  it('English copy is never hyphenated with the German patterns: by prop, or by the render\'s market', () => {
    const en = 'Internationalization responsibilities';
    const tile = kids(AiTile({ size: 'm', label: en, lang: 'en' }) as StyledEl)[1]!;
    expect(tile.props.children).toBe(en);
    expect(tile.props.lang).toBe('en');
    g.window = {};
    inputs.props = { market: 'gb' };
    const card = textOf(AiThinkingCard({ state: 'result', title: en }), en);
    expect(card.props.children).toBe(en);
    expect(card.props.lang).toBe('en-GB');
    expect(kids(AiTile({ size: 'm', label: 'Zusammenfassung' }) as StyledEl)[1]!.props.children).toBe('Zusammenfassung');
  });

  it('single-line nowrap labels (button, URL, app name) are not hyphenated', () => {
    const word = 'Kundenkommunikationsplattform';
    const html = [
      IllustrationButton({ size: 'm', label: word }),
      BrowserWindow({ url: word, width: 300, height: 200 }),
      AppWindow({ productName: word, width: 300, height: 200 }),
    ];
    for (const root of html) {
      const n = textOf(root, word);
      expect(n.props.children).toBe(word);
      expect(style(n).whiteSpace).toBe('nowrap');
    }
  });
});
