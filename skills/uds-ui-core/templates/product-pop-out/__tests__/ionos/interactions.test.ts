import { describe, it, expect } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  AccordionRows, DropZone, FileChip, ListRows, MenuList, MoreButton, OptionChips, SelectField, Slider,
  INTERACTION_CONTENT_W,
} from '../../ionos/interactions';
import { SkeletonBar } from '../../ionos/parts';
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
  it('accordion: open row title turns blue by open', () => {
    const rows = [{ title: 'a', body: 'x' }, { title: 'b', body: 'y' }];
    expect(style(holding(AccordionRows({ rows, openIndex: 1, open: 1 }), 'b')).color).toBe('rgba(9, 91, 177, 1)');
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
