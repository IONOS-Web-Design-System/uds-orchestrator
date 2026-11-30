import { describe, it, expect } from 'vitest';
import { AiThinkingCard } from '../../ionos/AiThinkingCard';
import { AiTile } from '../../ionos/AiTile';
import { AppWindow } from '../../ionos/AppWindow';
import { BrowserWindow } from '../../ionos/BrowserWindow';
import { IllustrationButton } from '../../ionos/IllustrationButton';
import { InlineAiThinking } from '../../ionos/InlineAiThinking';
import { SubContentCard } from '../../ionos/SubContentCard';
import { AiTextLines, SkeletonBar } from '../../ionos/parts';
import { FlatIcon } from '../../promptWindow.icons';
import { visible, walk, type StyledEl } from './helpers';

const LONG = 'Automatische Zusammenfassung aller eingehenden Kundenanrufe';
const style = (el: StyledEl) => (el.props.style ?? {}) as Record<string, unknown>;
const holding = (root: unknown, text: string) =>
  walk(root).find((n) => typeof n.props.children === 'string' && visible(n.props.children) === text) as StyledEl;
const bars = (root: unknown) => walk(root).filter((n) => n.type === SkeletonBar);

describe('robustness: long copy stays inside the piece', () => {
  it('AiThinkingCard title wraps to 2 lines with ellipsis', () => {
    const card = AiThinkingCard({ state: 'process', title: LONG });
    const text = holding(card, LONG);
    const t = style(text);
    expect(t.WebkitLineClamp).toBe(2);
    expect(t.display).toBe('-webkit-box');
    expect(t.WebkitBoxOrient).toBe('vertical');
    expect(t.textOverflow).toBe('ellipsis');
    expect(t.maxWidth).toBe('100%');
    // R5: the box around it clips the clamped lines (with headroom for accents; cards.test.ts)
    const clip = walk(card).find((n) => n.props.children === text)!;
    expect(style(clip).overflow).toBe('hidden');
    expect(style(clip).maxWidth).toBe('100%');
  });

  it('AiThinkingCard inner width never goes negative', () => {
    const card = AiThinkingCard({ state: 'result', title: 'x', width: 30 }) as StyledEl;
    for (const b of bars(card)) expect(b.props.width as number).toBeGreaterThanOrEqual(0);
    const lines = walk(AiThinkingCard({ state: 'process', title: 'x', width: 30 })).find((n) => n.type === AiTextLines);
    expect(lines!.props.width as number).toBeGreaterThanOrEqual(0);
    const wrapper = walk(card).find((n) => style(n).overflow === 'hidden' && typeof style(n).width === 'number');
    expect(style(wrapper!).width as number).toBeGreaterThanOrEqual(0);
  });

  it.each([['s', 280], ['m', 320]] as const)('IllustrationButton %s label is one line with ellipsis at maxWidth %i', (size, max) => {
    const root = IllustrationButton({ size, label: LONG }) as StyledEl;
    expect(style(root).maxWidth).toBe(max);
    const l = style(holding(root, LONG));
    expect(l.whiteSpace).toBe('nowrap');
    expect(l.overflow).toBe('hidden');
    expect(l.textOverflow).toBe('ellipsis');
    expect(l.minWidth).toBe(0);
  });

  it('AiTile label clamps to 2 lines (M) and 1 line (L) with ellipsis', () => {
    const m = style(holding(AiTile({ size: 'm', label: LONG }), LONG));
    const l = style(holding(AiTile({ size: 'l', label: LONG }), LONG));
    expect(m.WebkitLineClamp).toBe(2);
    expect(l.WebkitLineClamp).toBe(1);
    for (const s of [m, l]) {
      expect(s.display).toBe('-webkit-box');
      expect(s.overflow).toBe('hidden');
      expect(s.textOverflow).toBe('ellipsis');
    }
  });

  it('BrowserWindow URL ellipsises and the window never has a negative content height', () => {
    const url = 'https://www.ionos.de/' + 'sehr-lange-unterseite/'.repeat(5);
    const root = BrowserWindow({ url, width: 180, height: 10 }) as StyledEl;
    const u = style(holding(root, url));
    expect(u.overflow).toBe('hidden');
    expect(u.textOverflow).toBe('ellipsis');
    expect(u.whiteSpace).toBe('nowrap');
    expect(u.minWidth).toBe(0);
    const content = walk(root).find((n) => n.props.children === undefined && style(n).position === 'relative');
    expect(style(content!).height as number).toBeGreaterThanOrEqual(0);
  });

  it('AppWindow device mode: the name ellipsises and no size goes negative at a tiny slot', () => {
    const root = AppWindow({ productName: LONG, width: 0, height: 10, device: true }) as StyledEl;
    const n = style(holding(root, LONG));
    expect(n.overflow).toBe('hidden');
    expect(n.textOverflow).toBe('ellipsis');
    for (const el of walk(root)) {
      for (const k of ['width', 'height'] as const) {
        const v = style(el)[k];
        if (typeof v === 'number') expect(v, `${k} of ${JSON.stringify(style(el))}`).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('AppWindow product name ellipsises and content height is non-negative', () => {
    const root = AppWindow({ productName: LONG, width: 180, height: 10 }) as StyledEl;
    const n = style(holding(root, LONG));
    expect(n.overflow).toBe('hidden');
    expect(n.textOverflow).toBe('ellipsis');
    expect(n.whiteSpace).toBe('nowrap');
    expect(n.minWidth).toBe(0);
    const content = walk(root).find((x) => style(x).position === 'relative');
    expect(style(content!).height as number).toBeGreaterThanOrEqual(0);
  });

  it('SubContentCard default bars scale with a narrow width', () => {
    const widths = bars(SubContentCard({ tone: 'dark', width: 180 })).map((b) => b.props.width as number);
    expect(widths).toEqual([140, 140, 140, 140]);
    expect(Math.max(...widths)).toBeLessThanOrEqual(180 - 40);
    const tiny = bars(SubContentCard({ tone: 'light', width: 20 })).map((b) => b.props.width as number);
    for (const w of tiny) expect(w).toBeGreaterThanOrEqual(0);
  });

  it('InlineAiThinking inner width is clamped at a tiny width', () => {
    const lines = walk(InlineAiThinking({ focused: false, width: 20 })).find((n) => n.type === AiTextLines);
    expect(lines!.props.width as number).toBeGreaterThanOrEqual(0);
  });

  it('labels leave room for descenders (line box taller than the font)', () => {
    // The button label is trimmed to cap height; its clip (padding box) reaches 0.4em past cap and baseline.
    for (const size of ['s', 'm'] as const) {
      const b = style(holding(IllustrationButton({ size, label: 'Gypj' }), 'Gypj'));
      expect(b.textBoxTrim).toBe('trim-both');
      expect(parseFloat(b.paddingBlock as string)).toBeGreaterThanOrEqual(0.3);
      expect(String(b.paddingBlock).endsWith('em')).toBe(true);
      expect(b.marginBlock).toBe(`-${b.paddingBlock}`);
    }
    const a = style(holding(AppWindow({ productName: 'Gypj', width: 200, height: 100 }), 'Gypj'));
    expect(parseFloat(a.lineHeight as string)).toBeGreaterThanOrEqual(12.5 * 1.2);
  });

  it('siblings of ellipsised text never shrink', () => {
    const icon = (n: StyledEl) => style(FlatIcon(n.props as never) as StyledEl).flexShrink;
    const btn = IllustrationButton({ size: 's', label: LONG, icon: 'x.svg' }) as StyledEl;
    const fi = walk(btn).find((n) => n.type === FlatIcon)!;
    expect(icon(fi)).toBe(0);
    const app = walk(AppWindow({ productName: LONG, width: 180, height: 100 })).find((n) => n.type === FlatIcon)!;
    expect(icon(app)).toBe(0);
    const bw = walk(BrowserWindow({ url: LONG, width: 180, height: 100 }));
    const fixed = bw.filter((n) => style(n).flexShrink === 0);
    expect(fixed.length).toBeGreaterThanOrEqual(4); // 3 dots + spacer
  });
});
