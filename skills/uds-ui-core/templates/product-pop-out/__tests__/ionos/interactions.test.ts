import { describe, it, expect } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  AccordionRows, CheckRows, DropZone, FileChip, ListRows, MenuList, MoreButton, OptionChips, SelectField, Slider, TextField,
  INTERACTION_CONTENT_W, INTERACTION_METRICS,
} from '../../ionos/interactions';
import { SkeletonBar } from '../../ionos/parts';
import { MOMENT_ARRANGEMENTS, MOMENT_FAMILIES } from '../../ionos/momentGeometry';
import { BUTTON_BLUE } from '../../ionos/tokens';
import { walk, type StyledEl } from './helpers';

// Round 2 §3.3: controlled interaction pieces. Every state is a prop; every visible word is a prop.
const style = (el: StyledEl) => (el.props.style ?? {}) as Record<string, unknown>;
const holding = (root: unknown, text: string) =>
  walk(root).find((n) => typeof n.props.children === 'string' && n.props.children === text) as StyledEl;
/** The deepest styled ancestor-or-self whose style satisfies `pred`, searching from the text node's row up. */
const rowOf = (root: unknown, text: string, key: string) =>
  walk(root).filter((n) => style(n)[key] !== undefined && walk(n).includes(holding(root, text))).at(-1) as StyledEl;
const words = (el: unknown) => renderToStaticMarkup(el as never).replace(/<[^>]*>/g, '|').split('|').map((s) => s.trim()).filter(Boolean);
const LONG_DE = 'Datenschutzgrundverordnung und Rechnungsstellung';

describe('words are props', () => {
  it('OptionChips', () => expect(words(createElement(OptionChips, { options: ['A', 'B'] }))).toEqual(['A', 'B']));
  it('MenuList', () => expect(words(createElement(MenuList, { options: ['A', { label: 'B', note: 'n' }], open: 1 }))).toEqual(['A', 'B', 'n']));
  it('SelectField', () => expect(words(createElement(SelectField, { value: 'V', open: 0 }))).toEqual(['V']));
  it('MoreButton', () => expect(words(createElement(MoreButton, { hover: 0, press: 0 }))).toEqual([]));
  it('DropZone + FileChip', () => {
    expect(words(createElement(DropZone, { label: 'L', file: 'f.pdf', over: 0, progress: 0.5 }))).toEqual(['L', 'f.pdf']);
    expect(words(createElement(FileChip, { name: 'f.pdf' }))).toEqual(['f.pdf']);
  });
  it('ListRows', () => expect(words(createElement(ListRows, { rows: [{ title: 'T', line: 'l', meta: 'm', initials: 'AB' }] }))).toEqual(['AB', 'T', 'l', 'm']));
  it('Slider', () => expect(words(createElement(Slider, { value: 0.5, valueLabel: '50' }))).toEqual(['50']));
  it('AccordionRows', () => expect(words(createElement(AccordionRows, { rows: [{ title: 'T', body: 'B' }], openIndex: 0, open: 1 }))).toEqual(['T', 'B']));
});

describe('hover and selected styles', () => {
  it('chips: hover surface, selected BUTTON_BLUE with white text', () => {
    const t = OptionChips({ options: ['a', 'b', 'c'], hover: 1, selected: 2 }) as StyledEl;
    const chip = (s: string) => rowOf(t, s, 'backgroundColor');
    expect(style(chip('b')).backgroundColor).toBe('#F1F5FA');
    expect(style(chip('c')).backgroundColor).toBe(BUTTON_BLUE);
    expect(style(holding(t, 'c')).color).toBe('#FFFFFF');
    expect(style(chip('a')).backgroundColor).toBe('#FFFFFF');
  });
  it('menu options: selected = #EAF2FC + 3px inset bar', () => {
    const t = MenuList({ options: ['a', 'b'], hover: 0, selected: 1, open: 1 }) as StyledEl;
    expect(style(rowOf(t, 'a', 'backgroundColor')).backgroundColor).toBe('#F1F5FA');
    const sel = style(rowOf(t, 'b', 'backgroundColor'));
    expect(sel.backgroundColor).toBe('#EAF2FC');
    expect(sel.boxShadow).toBe(`inset 3px 0 0 ${BUTTON_BLUE}`);
  });
  it('list rows: selected accent bar, hover surface, open reveals two bars', () => {
    const rows = [{ title: 'a', line: 'x' }, { title: 'b', line: 'y' }];
    const t = ListRows({ rows, hover: 0, selected: 1, open: 1 }) as StyledEl;
    expect(style(rowOf(t, 'a', 'backgroundColor')).backgroundColor).toBe('#F1F5FA');
    expect(style(rowOf(t, 'b', 'backgroundColor')).boxShadow).toBe(`inset 3px 0 0 ${BUTTON_BLUE}`);
    const closed = ListRows({ rows, selected: 1, open: 0 }) as StyledEl;
    const reveal = (e: StyledEl) => walk(e).find((n) => style(n).maxHeight !== undefined) as StyledEl;
    expect(style(reveal(t)).opacity).toBe(1);
    expect(style(reveal(closed)).opacity).toBe(0);
    expect(walk(reveal(t)).filter((n) => n.type === SkeletonBar)).toHaveLength(2);
  });
});

describe('continuous states', () => {
  it('menu open 0 -> opacity 0, 1 -> 1 with drop and scaleY', () => {
    const at = (open: number) => style(MenuList({ options: ['a'], open }) as StyledEl);
    expect(at(0).opacity).toBe(0);
    expect(at(0).transform).toBe('translateY(-4px) scaleY(0.92)');
    expect(at(1).opacity).toBe(1);
    expect(at(1).transform).toBe('translateY(0px) scaleY(1)');
    expect(at(1).transformOrigin).toBe('top');
  });
  it('select chevron turns 180deg with open; focus draws the blue border', () => {
    const t = SelectField({ value: 'v', open: 1, focused: true }) as StyledEl;
    expect(walk(t).some((n) => String(style(n).transform ?? '').includes('rotate(180deg)'))).toBe(true);
    expect(String(style(t).border)).toContain(BUTTON_BLUE);
    const u = SelectField({ value: 'v', open: 0 }) as StyledEl;
    expect(walk(u).some((n) => String(style(n).transform ?? '').includes('rotate(0deg)'))).toBe(true);
    expect(String(style(u).border)).not.toContain(BUTTON_BLUE);
  });
  it('more button: ghost, transparent at rest, grey on hover, darker pressed to .92, dark dots', () => {
    const rest = style(MoreButton({ hover: 0, press: 0 }) as StyledEl);
    expect(rest.backgroundColor).toBe('rgba(228, 233, 239, 0)');
    expect(rest.transform).toBe('scale(1)');
    expect(rest.width).toBe(24);
    expect(rest.height).toBe(22);
    expect(rest.borderRadius).toBe(6);
    expect(style(MoreButton({ hover: 1, press: 0 }) as StyledEl).backgroundColor).toBe('rgba(228, 233, 239, 1)');
    const down = style(MoreButton({ hover: 1, press: 1 }) as StyledEl);
    expect(down.backgroundColor).toBe('rgba(215, 221, 229, 1)');
    expect(down.transform).toBe('scale(0.92)');
    const dots = walk(MoreButton({ hover: 0, press: 0 })).filter((n) => style(n).width === 3);
    expect(dots).toHaveLength(3);
    expect(style(dots[0]).backgroundColor).toBe('#2E4360');
  });
  it('hover === selected: selected wins', () => {
    const t = MenuList({ options: ['a'], hover: 0, selected: 0, open: 1 }) as StyledEl;
    expect(style(rowOf(t, 'a', 'backgroundColor')).backgroundColor).toBe('#EAF2FC');
    const c = OptionChips({ options: ['a'], hover: 0, selected: 0 }) as StyledEl;
    expect(style(rowOf(c, 'a', 'backgroundColor')).backgroundColor).toBe(BUTTON_BLUE);
  });
  it('out-of-range indices and values clamp without crashing', () => {
    expect(() => OptionChips({ options: ['a'], hover: 9, selected: -5 })).not.toThrow();
    expect(style(MenuList({ options: ['a'], open: 7 }) as StyledEl).opacity).toBe(1);
    expect(style(MenuList({ options: ['a'], open: -3 }) as StyledEl).opacity).toBe(0);
    expect(style(MenuList({ options: ['a'], open: NaN }) as StyledEl).opacity).toBe(0);
    expect(() => ListRows({ rows: [{ title: 'a', line: 'b' }], selected: 5, open: 2 })).not.toThrow();
    expect(walk(Slider({ value: 3, valueLabel: 'x' })).some((n) => style(n).width === '100%' && style(n).height === 6 && style(n).left === 0)).toBe(true);
    expect(walk(Slider({ value: NaN, valueLabel: 'x' })).some((n) => style(n).left === '0%')).toBe(true);
    expect(() => AccordionRows({ rows: [{ title: 'a', body: 'b' }], openIndex: 9, open: 5 })).not.toThrow();
    expect(style(MoreButton({ hover: 5, press: 5 }) as StyledEl).transform).toBe('scale(0.92)');
  });
  it('accordion: open row title turns the brand\'s button blue by open (never the AI token)', () => {
    const rows = [{ title: 'a', body: 'x' }, { title: 'b', body: 'y' }];
    expect(style(holding(AccordionRows({ rows, openIndex: 1, open: 1 }), 'b')).color).toBe('rgba(20, 116, 196, 1)'); // BUTTON_BLUE
    expect(style(holding(AccordionRows({ rows, openIndex: 1, open: 1 }), 'a')).color).toBe('rgba(0, 27, 65, 1)');
    expect(style(holding(AccordionRows({ rows, openIndex: 1, open: 0 }), 'b')).color).toBe('rgba(0, 27, 65, 1)');
  });
  it('drop zone: progress width and over highlight', () => {
    const t = DropZone({ label: 'L', file: 'f', over: 1, progress: 0.4 }) as StyledEl;
    expect(style(t).borderColor).toBe('rgba(20, 116, 196, 1)'); // BUTTON_BLUE
    expect(style(DropZone({ label: 'L', over: 0, progress: 0 }) as StyledEl).borderColor).toBe('rgba(184, 196, 211, 1)');
    expect(walk(t).some((n) => style(n).width === '40%')).toBe(true);
  });
  it('slider: fill and knob at value', () => {
    const t = Slider({ value: 0.85, valueLabel: '85' }) as StyledEl;
    expect(walk(t).filter((n) => style(n).left === '85%' || style(n).width === '85%').length).toBe(2);
  });
  it('accordion: open row reveals its body, others stay closed', () => {
    const t = AccordionRows({ rows: [{ title: 'a', body: 'x' }, { title: 'b', body: 'y' }], openIndex: 1, open: 1 }) as StyledEl;
    const body = (s: string) => rowOf(t, s, 'maxHeight');
    expect(style(body('y')).opacity).toBe(1);
    expect(style(body('x')).opacity).toBe(0);
  });
});

describe('long German copy clips inside the card content width', () => {
  const clipped = (el: unknown) => walk(el).filter((n) => n.props.children === LONG_DE);
  const check = (el: unknown) => {
    const hits = clipped(el);
    expect(hits.length).toBeGreaterThan(0);
    for (const n of hits) {
      const s = style(n);
      expect(s.whiteSpace).toBe('nowrap');
      expect(s.overflow).toBe('hidden');
      expect(s.textOverflow).toBe('ellipsis');
      expect(s.maxWidth as number).toBeLessThanOrEqual(335 - 40);
    }
  };
  it('content width is the 335 card minus padding', () => expect(INTERACTION_CONTENT_W).toBe(295));
  it('OptionChips', () => check(OptionChips({ options: [LONG_DE] })));
  it('MenuList', () => check(MenuList({ options: [LONG_DE], open: 1 })));
  it('SelectField', () => check(SelectField({ value: LONG_DE, open: 0 })));
  it('ListRows', () => check(ListRows({ rows: [{ title: LONG_DE, line: 'x' }] })));
});

// Fix wave W3 (final review I3): the pieces' row heights never depend on inherited CSS (the workspace's Tailwind preflight
// sets `line-height: 1.5`): every text line has an explicit px line height and every row an explicit height, and the
// numbers codegen aims the cursor with are one exported constant (agent-svc's props block lists them).
const M = INTERACTION_METRICS;
const ALL = () => [
  OptionChips({ options: ['a', 'b'], hover: 0, selected: 1 }),
  MenuList({ options: ['a', { label: 'b', icon: '<svg/>', note: 'n' }], hover: 0, selected: 1, open: 1 }),
  SelectField({ value: 'v', open: 1, focused: true }),
  MoreButton({ hover: 1, press: 0 }),
  DropZone({ label: 'L', file: 'f', over: 1, progress: 0.5 }),
  FileChip({ name: 'f' }),
  ListRows({ rows: [{ title: 't', line: 'l', meta: 'm', initials: 'AB' }, { title: 'u', line: 'k' }], hover: 0, selected: 1, open: 1 }),
  Slider({ value: 0.5, valueLabel: '50' }),
  AccordionRows({ rows: [{ title: 'a', body: 'x' }, { title: 'b', body: 'y' }], openIndex: 1, open: 1 }),
  CheckRows({ rows: ['a', 'b', 'c'], checked: [true, false], hover: 1 }),
  TextField({ value: 'v', placeholder: 'p', caret: true, search: true }),
  TextField({ value: '', placeholder: 'p' }),
];
/** The element whose own style a piece's row has: the nearest styled ancestor of the text with `height`. */
const rowWith = (root: unknown, text: string, key = 'height') => rowOf(root, text, key);

describe('pinned metrics (fix wave W3)', () => {
  it('INTERACTION_METRICS holds the numbers the props block publishes', () => {
    expect(M).toEqual({
      chip: 32, chipGap: 8, field: 36, textField: 40, option: 24, menuPad: 4, menuGap: 4, more: { w: 24, h: 22 },
      listRow: 38, listOpen: 28, accordionRow: 32, accordionOpen: 22, checkRow: 20, checkGap: 10, checkBox: 18,
      dropZone: 60, fileChip: 28, slider: { h: 20, trackY: 10, trackX: 10, trackRight: 82 },
    });
  });
  it('every text line has an explicit px line height (nothing inherits the workspace\'s 1.5)', () => {
    for (const el of ALL()) {
      for (const n of walk(el)) {
        const s = style(n);
        if (s.fontSize === undefined && typeof n.props.children !== 'string') continue;
        expect(String(s.lineHeight), JSON.stringify(s)).toMatch(/^\d+px$/);
      }
    }
  });
  it('rows have the metric heights', () => {
    const chips = OptionChips({ options: ['a', 'b'] }) as StyledEl;
    expect(style(rowWith(chips, 'a')).height).toBe(M.chip);
    expect(style(chips).gap).toBe(M.chipGap);
    const menu = MenuList({ options: ['a', 'b', 'c'], open: 1 }) as StyledEl;
    expect(style(menu).padding).toBe(M.menuPad);
    for (const o of ['a', 'b', 'c']) expect(style(rowWith(menu, o)).height).toBe(M.option);
    expect(style(SelectField({ value: 'v', open: 0 }) as StyledEl).height).toBe(M.field);
    const more = style(MoreButton({ hover: 0, press: 0 }) as StyledEl);
    expect([more.width, more.height]).toEqual([M.more.w, M.more.h]);
    expect(style(DropZone({ label: 'L', over: 0, progress: 0 }) as StyledEl).height).toBe(M.dropZone);
    expect(style(FileChip({ name: 'f' }) as StyledEl).height).toBe(M.fileChip);
    const list = ListRows({ rows: [{ title: 'a', line: 'x' }, { title: 'b', line: 'y', initials: 'AB' }], selected: 1, open: 1 }) as StyledEl;
    for (const t of ['a', 'b']) expect(style(rowWith(list, t)).height).toBe(M.listRow);
    const reveal = walk(list).find((n) => style(n).maxHeight !== undefined)!;
    expect(style(reveal).maxHeight).toBe(M.listOpen);
    expect(style(reveal).boxSizing).toBe('border-box');
    const acc = AccordionRows({ rows: [{ title: 'a', body: 'x' }, { title: 'b', body: 'y' }], openIndex: 1, open: 1 }) as StyledEl;
    for (const t of ['a', 'b']) {
      const head = style(rowWith(acc, t));
      expect(head.height).toBe(M.accordionRow - 1); // + the row's 1 px rule
    }
    const row = walk(acc).find((n) => style(n).borderBottom !== undefined)!;
    expect(style(row).borderBottom).toMatch(/^1px /);
    expect(style(rowOf(acc, 'y', 'maxHeight')).maxHeight).toBe(M.accordionOpen);
    const slider = Slider({ value: 0.5, valueLabel: '50' }) as StyledEl;
    expect(style(slider).height).toBe(M.slider.h);
    expect(style(slider).paddingInline).toBe(M.slider.trackX);
    expect(style(slider).gap).toBe(12);
    // the label is a fixed width, so the track runs from x 10 to width − 82 whatever the label says
    expect(style(holding(slider, '50')).width).toBe(M.slider.trackRight - M.slider.trackX - 12);
  });
});

// Task 9h H3 (replacing fix wave W2's "the control replaces the head row; menus never leave the card"): menus, option
// lists and suggestion lists open in MomentLayout's `focusOverlay`, past the card's edge when they need to. A menu must
// still stay inside the board: checked in every arrangement against the card it opens from (padding 20, the 36 px head
// row, gap 12, the field), placed as MomentLayout places it (Task 9j J1: centred on its slot, or grown within the band).
// Task 9j J2: the head row stays in EVERY card (no exception for ListRows/AccordionRows in 300 × 150); the card grows to
// fit its head row + one block, so the caps (3 menu options; 3 rows, tick boxes or sections in 335 × 206, 2 when the
// picked row opens; 2 in 300 × 150) are no fit limit: they keep the card compact, and at the caps the card fits the
// smallest band its slot can have (the board family, badge and result card drawn).
describe('the caps fit (Task 9h H3, 9j J2)', () => {
  const menu = (n: number) => 2 * M.menuPad + n * M.option;
  const PAD = 20, HEAD = 36, GAP = 12, BLOCK = PAD + HEAD + GAP; // the block starts at y 68 under the head row
  const ARRANGED = (['floating', 'frame', 'phone'] as const).flatMap((k) =>
    MOMENT_FAMILIES.map((fam) => ({ name: `${k}/${fam}`, a: MOMENT_ARRANGEMENTS[k][fam] })));
  type A = (typeof ARRANGED)[number]['a'];
  /** The band a card may fill (Task 9j J1): the board less 16 px, the badge's 20 px, the result card's hang. */
  const bandOf = (a: A, badge = true) => {
    const f = a.focus!;
    const top = 16 + (badge ? 20 : 0);
    const bottom = a.board.h - 16 - (a.result ? a.result.h + Math.max(a.result.y - (f.y + f.h), -PAD) : 0);
    return { top, bottom, h: bottom - top };
  };
  /** The card's top for content `H` high (Task 9j J1): centred on its slot, kept inside the band. */
  const topOf = (a: A, H: number) => {
    const f = a.focus!, b = bandOf(a);
    return Math.min(Math.max(b.top, f.y + (f.h - H) / 2), b.bottom - Math.min(H, b.h));
  };
  /** The bottom of a menu of `n` rows on the board, opened `menuGap` below a control ending at `controlBottom` (card px)
   *  in a card `cardH` high. */
  const menuBottom = (a: A, cardH: number, controlBottom: number, n: number) => topOf(a, cardH) + controlBottom + M.menuGap + menu(n);
  /** The smallest band a card of this width can get (badge and, floating, the result card drawn). */
  const smallest = (w: number) => Math.min(...ARRANGED.filter(({ a }) => a.focus!.w === w).map(({ a }) => bandOf(a).h));
  it('a menu or suggestion list of 3 under a field, an input or the head row\'s MoreButton stays inside the board', () => {
    for (const { name, a } of ARRANGED) {
      const b = a.board.h;
      expect(menuBottom(a, BLOCK + M.field + PAD, BLOCK + M.field, 3), `${name} select`).toBeLessThanOrEqual(b);
      expect(menuBottom(a, BLOCK + M.textField + PAD, BLOCK + M.textField, 3), `${name} search`).toBeLessThanOrEqual(b);
      // a dropdown: the item is the head row, its MoreButton centred at its end; the card is the head row alone
      const moreBottom = PAD + (HEAD + M.more.h) / 2;
      expect(menuBottom(a, PAD + HEAD + PAD, moreBottom, 3), `${name} dropdown`).toBeLessThanOrEqual(b);
    }
  });
  it('such a menu passes the card\'s edge: why it is drawn over the card, not in it', () => {
    expect(BLOCK + M.field + M.menuGap + menu(3)).toBeGreaterThan(150);
    expect(BLOCK + M.textField + M.menuGap + menu(3)).toBeGreaterThan(BLOCK + M.textField + PAD); // past the hugging card
  });
  it('the smallest bands: 199 for the 300 card (board family, badge + result), 233 for the 335 card', () => {
    expect([smallest(300), smallest(335)]).toEqual([199, 233]);
  });
  it('at the caps, with the head row, every in-card list fits the smallest band of its card', () => {
    const card = (rows: number) => BLOCK + rows + PAD; // head row + the block, card px
    // 335 × 206: 3 rows / sections / tick boxes, 2 rows when the picked one opens
    for (const [what, h] of [
      ['3 list rows', 3 * M.listRow], ['2 list rows, one open', 2 * M.listRow + M.listOpen],
      ['3 sections, one open', 3 * M.accordionRow + M.accordionOpen], ['3 tick boxes', 3 * M.checkRow + 2 * M.checkGap],
    ] as const) expect(card(h), `335: ${what}`).toBeLessThanOrEqual(smallest(335));
    // 300 × 150: 2 of each, the head row above them too (Task 9j J2: no exception left)
    for (const [what, h] of [
      ['2 list rows, one open', 2 * M.listRow + M.listOpen], ['2 sections, one open', 2 * M.accordionRow + M.accordionOpen],
      ['2 tick boxes', 2 * M.checkRow + M.checkGap], ['a drop zone', M.dropZone], ['a slider', M.slider.h],
    ] as const) expect(card(h), `300: ${what}`).toBeLessThanOrEqual(smallest(300));
    // not vacuous: with the head row two list rows and the opened one need more than the 300 card's slot (150): the card
    // grows past its slot, which J1 now allows
    expect(card(2 * M.listRow + M.listOpen)).toBeGreaterThan(150);
  });
});

describe('MenuList opens from its field\'s side (fix wave W2)', () => {
  it('from omitted is from="top", markup for markup', () => {
    for (const open of [0, 0.5, 1]) {
      const opts = { options: ['a', { label: 'b', note: 'n' }], hover: 0, selected: 1, open };
      expect(renderToStaticMarkup(createElement(MenuList, opts))).toBe(renderToStaticMarkup(createElement(MenuList, { ...opts, from: 'top' })));
    }
  });
  it('from="bottom" grows upward from its bottom edge', () => {
    const at = (open: number) => style(MenuList({ options: ['a'], open, from: 'bottom' }) as StyledEl);
    expect(at(0).transform).toBe('translateY(4px) scaleY(0.92)');
    expect(at(0).transformOrigin).toBe('bottom');
    expect(at(1).transform).toBe('translateY(0px) scaleY(1)');
    expect(at(0).opacity).toBe(0);
  });
});

// Coordinator ruling on the fix wave's concern 1: UDS's Checkbox drops KitCheckbox's label (and stretches in a column),
// so IONOS large ticks boxes with its own piece — `CheckRows`, the approved preview's `.lx-ck` rows: an 18 px box
// (radius 5, a 1.5 px #B8C4D3 edge; checked = BUTTON_BLUE with a drawn white check) beside its label, one row each.
describe('CheckRows', () => {
  const ROWS = ['Domain', 'E-Mail-Postfach', 'SSL-Zertifikat'];
  const box = (root: unknown, label: string) => {
    const row = rowOf(root, label, 'height');
    return walk(row).find((n) => style(n).width === M.checkBox) as StyledEl;
  };
  it('every word is a prop; the check is drawn, not a glyph', () => {
    expect(words(createElement(CheckRows, { rows: ROWS, checked: [true, false, true] }))).toEqual(ROWS);
  });
  it('the box: 18 px, radius 5, a 1.5 px edge; checked = BUTTON_BLUE with a white check, unchecked = white', () => {
    const t = CheckRows({ rows: ROWS, checked: [true, false, true] }) as StyledEl;
    for (const l of ROWS) {
      const s = style(box(t, l));
      expect([s.width, s.height, s.borderRadius, s.boxSizing, s.flexShrink]).toEqual([M.checkBox, M.checkBox, 5, 'border-box', 0]);
    }
    expect(style(box(t, 'Domain')).backgroundColor).toBe(BUTTON_BLUE);
    expect(style(box(t, 'Domain')).border).toBe(`1.5px solid ${BUTTON_BLUE}`);
    expect(style(box(t, 'E-Mail-Postfach')).backgroundColor).toBe('#FFFFFF');
    expect(style(box(t, 'E-Mail-Postfach')).border).toBe('1.5px solid #B8C4D3');
    // the check mark: two white strokes, only in a checked box
    const mark = (l: string) => walk(box(t, l)).filter((n) => String(style(n).borderRight ?? '').includes('#FFFFFF'));
    expect(mark('Domain')).toHaveLength(1);
    expect(mark('SSL-Zertifikat')).toHaveLength(1);
    expect(mark('E-Mail-Postfach')).toHaveLength(0);
  });
  it('hover: the unchecked box under the cursor gets the hover edge and fill; a checked one stays blue', () => {
    const t = CheckRows({ rows: ROWS, checked: [true, false, false], hover: 1 }) as StyledEl;
    expect(style(box(t, 'E-Mail-Postfach')).border).toBe('1.5px solid #8FB3DC');
    expect(style(box(t, 'E-Mail-Postfach')).backgroundColor).toBe('#F1F5FA');
    expect(style(box(CheckRows({ rows: ROWS, checked: [true], hover: 0 }), 'Domain')).backgroundColor).toBe(BUTTON_BLUE);
  });
  it('rows: the metric height, the metric gap, box and label in one row', () => {
    const t = CheckRows({ rows: ROWS, checked: [] }) as StyledEl;
    expect(style(t).gap).toBe(M.checkGap);
    expect(style(t).flexDirection).toBe('column');
    for (const l of ROWS) {
      const row = style(rowOf(t, l, 'height'));
      expect(row.height).toBe(M.checkRow);
      expect([row.display, row.alignItems]).toEqual(['flex', 'center']);
    }
  });
  it('missing or out-of-range states read as unchecked; nothing throws', () => {
    expect(() => CheckRows({ rows: ROWS, checked: [], hover: 9 })).not.toThrow();
    const t = CheckRows({ rows: ROWS, checked: [false] }) as StyledEl;
    for (const l of ROWS) expect(style(box(t, l)).backgroundColor).toBe('#FFFFFF');
  });
  it('a long German label clips inside the card content width', () => {
    const hits = walk(CheckRows({ rows: [LONG_DE], checked: [true] })).filter((n) => n.props.children === LONG_DE);
    expect(hits).toHaveLength(1);
    const s = style(hits[0]!);
    expect([s.whiteSpace, s.overflow, s.textOverflow]).toEqual(['nowrap', 'hidden', 'ellipsis']);
  });
});

// Task 9i R1 (lg3 e2e F1 + F2): `KitInput` was removed from the kit on purpose (remotion-starter 1c9ed45: "text fields are
// drawn"), so type and search failed tsc 3/3, and the kit's KitSearchInput draws an `<input>` whose value the SVG capture
// loses. IONOS large draws its text field: `TextField`, the KIT.md recipe, the value and the placeholder as plain text
// nodes (never an `<input>` or a `value=` attribute), the caret a 2 px bar whose opacity the caller blinks.
describe('TextField (Task 9i R1)', () => {
  const field = (p: Parameters<typeof TextField>[0]) => TextField(p) as StyledEl;
  const html = (p: Parameters<typeof TextField>[0]) => renderToStaticMarkup(createElement(TextField, p));
  const caretOf = (t: StyledEl) => walk(t).find((n) => style(n).width === 2) as StyledEl;
  it('the KIT.md recipe: input border and surface tokens, rounded-md, space-2 / space-3 padding, the metric height', () => {
    const s = style(field({ value: 'Ostf' }));
    expect(s.border).toBe('1px solid var(--border-input-default, #718095)');
    expect(s.background).toBe('var(--surface-input-default, #fff)');
    expect(s.borderRadius).toBe('var(--rounded-md)');
    expect(s.padding).toBe('var(--space-2) var(--space-3)');
    expect([s.height, s.boxSizing, s.display, s.alignItems]).toEqual([M.textField, 'border-box', 'flex', 'center']);
    expect(M.textField).toBe(40);
  });
  it('the value and the placeholder are plain text nodes: no <input>, no value attribute', () => {
    for (const p of [{ value: 'Ostfriesentee' }, { value: '', placeholder: 'Sorte suchen' }, { value: 'An', caret: true, search: true }]) {
      const h = html(p);
      expect(h).not.toMatch(/<input|<textarea|\bvalue=/);
    }
    expect(words(createElement(TextField, { value: 'Ostf', placeholder: 'Sorte suchen' }))).toEqual(['Ostf']);
    expect(words(createElement(TextField, { value: '', placeholder: 'Sorte suchen' }))).toEqual(['Sorte suchen']);
    expect(words(createElement(TextField, { value: '' }))).toEqual([]);
  });
  it('every text line has an explicit px line height; the placeholder ellipsises inside the field', () => {
    const t = field({ value: LONG_DE, caret: true, search: true });
    const v = holding(t, LONG_DE);
    expect(String(style(v).lineHeight)).toMatch(/^\d+px$/);
    const ph = holding(field({ value: '', placeholder: LONG_DE }), LONG_DE);
    expect(String(style(ph).lineHeight)).toMatch(/^\d+px$/);
    expect([style(ph).whiteSpace, style(ph).overflow, style(ph).textOverflow]).toEqual(['nowrap', 'hidden', 'ellipsis']);
  });
  // Fix round 1 (review minor 4): a typed value longer than the field keeps the typing head in view — its tail and the
  // caret at the field's end, its start cut off at the left — never an ellipsis at its end with the caret behind it.
  // The row aligns to its end and clips; a growing spacer after the caret keeps a value that fits at the start. (The
  // render measures it in Chromium with a 60-character value: t-2c.png, "type: a 60-character value".)
  it('a long value: its tail and the caret stay in view (no ellipsis at its end); a short one stays at the start', () => {
    const SIXTY = 'Bitte rufen Sie mich zurück, die Dachrinne ist undicht, danke'.slice(0, 60);
    expect(SIXTY).toHaveLength(60);
    const t = field({ value: SIXTY, caret: true });
    const v = holding(t, SIXTY);
    expect(style(v).textOverflow).toBeUndefined();
    expect([style(v).whiteSpace, style(v).flexShrink]).toEqual(['nowrap', 0]);
    const row = walk(t).find((n) => Array.isArray(n.props.children) && (n.props.children as unknown[]).includes(v))!;
    expect([style(row).justifyContent, style(row).overflow, style(row).minWidth]).toEqual(['flex-end', 'hidden', 0]);
    const kids = (row.props.children as StyledEl[]).filter(Boolean);
    expect(kids.indexOf(caretOf(t))).toBe(kids.indexOf(v) + 1);
    // the spacer: last, growing from 0, never shrinking, so free space goes to it while the value fits
    const spacer = kids.at(-1)!;
    expect(style(spacer).flex).toBe('1 0 0');
    expect(kids.indexOf(spacer)).toBeGreaterThan(kids.indexOf(caretOf(t)));
  });
  // Fix round 1 (review minor 5): an unset `texts.*` arrives as undefined (Record<string, string> hides it from tsc).
  it('an undefined or empty value never throws: the placeholder shows', () => {
    for (const value of [undefined, '', null] as unknown as string[]) {
      expect(() => TextField({ value, placeholder: 'Ihre Nachricht', caret: true }), String(value)).not.toThrow();
      expect(words(createElement(TextField, { value, placeholder: 'Ihre Nachricht' })), String(value)).toEqual(['Ihre Nachricht']);
    }
  });
  it('the caret: a 2 px bar right after the value, its opacity from `caret` (the caller blinks it), always in the tree', () => {
    const on = field({ value: 'Ostf', caret: true });
    const off = field({ value: 'Ostf', caret: false });
    const none = field({ value: 'Ostf' });
    expect(style(caretOf(on)).opacity).toBe(1);
    expect(style(caretOf(off)).opacity).toBe(0);
    expect(style(caretOf(none)).opacity).toBe(0);
    // right after the value: the caret is the value's next sibling
    const row = walk(on).find((n) => Array.isArray(n.props.children) && (n.props.children as unknown[]).includes(holding(on, 'Ostf')))!;
    const sib = (row.props.children as StyledEl[]).filter(Boolean);
    expect(sib.indexOf(caretOf(on))).toBe(sib.indexOf(holding(on, 'Ostf')) + 1);
    // the same element tree on and off (only the opacity changes): the SVG capture keeps one node
    expect(renderToStaticMarkup(createElement(TextField, { value: 'Ostf', caret: true })).replace(/opacity:1/, 'opacity:0'))
      .toBe(renderToStaticMarkup(createElement(TextField, { value: 'Ostf', caret: false })));
  });
  it('search: a drawn magnifier leads (a 2 px ring and a handle, no icon import, no glyph); none without it', () => {
    const t = field({ value: 'An', search: true });
    const ring = walk(t).find((n) => String(style(n).border ?? '').startsWith('2px solid') && style(n).borderRadius === '50%');
    expect(ring).toBeDefined();
    expect(walk(field({ value: 'An' })).find((n) => style(n).borderRadius === '50%')).toBeUndefined();
    expect(words(createElement(TextField, { value: 'An', search: true }))).toEqual(['An']);
  });
  it('width: 100 % by default, a number as given, never wider than the card content', () => {
    expect(style(field({ value: 'x' })).width).toBe('100%');
    expect(style(field({ value: 'x', width: 180 })).width).toBe(180);
    expect(style(field({ value: 'x' })).maxWidth).toBe(INTERACTION_CONTENT_W);
  });
});
