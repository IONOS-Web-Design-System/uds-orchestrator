import { describe, it, expect } from 'vitest';
import { FlatIcon, AI_SVG } from '../../promptWindow.icons';
import { AiTile } from '../../ionos/AiTile';
import { IllustrationButton } from '../../ionos/IllustrationButton';
import { AI_END, AI_START, BUTTON_BLUE, IONOS_AI_GRADIENT, IONOS_FLOAT_SHADOW } from '../../ionos/tokens';
import { kids, visible, walk, type StyledEl } from './helpers';

const style = (el: StyledEl) => el.props.style as Record<string, unknown>;
const ICON = 'data:image/svg+xml,test';
const glyphs = (el: StyledEl) => walk(el).filter((n) => n.type === FlatIcon);

describe('AiTile', () => {
  it('tile M is 120×120 and L is 152×112 with the AI gradient', () => {
    const m = style(AiTile({ size: 'm', label: 'x' }) as StyledEl);
    const l = style(AiTile({ size: 'l', label: 'x' }) as StyledEl);
    expect([m.width, m.height, m.borderRadius]).toEqual([120, 120, 16]);
    expect([l.width, l.height, l.borderRadius]).toEqual([152, 112, 16]);
    expect(m.background).toBe(IONOS_AI_GRADIENT);
    expect(m.background).toContain('59.47deg');
    expect(l.background).toContain('51.32deg');
    for (const s of [m, l]) {
      expect(s.background).toContain(AI_START);
      expect(s.background).toContain(AI_END);
      expect(s.boxShadow).toBe(IONOS_FLOAT_SHADOW);
    }
  });

  it('tile label is the prop, verbatim', () => {
    const el = AiTile({ size: 'm', label: 'E-Mail erstellen' }) as StyledEl;
    const label = kids(el)[1];
    expect(visible(label.props.children)).toBe('E-Mail erstellen');
    expect(style(label)).toMatchObject({ fontWeight: 700, fontSize: 15, lineHeight: 1.2, width: 96 });
    const l = AiTile({ size: 'l', label: 'x' }) as StyledEl;
    expect(style(kids(l)[1]).width).toBe(136);
  });

  it('the glyph is a white mask of the passed icon above the label', () => {
    const el = AiTile({ size: 'l', label: 'x', icon: ICON }) as StyledEl;
    const g = kids(el)[0];
    expect(g.type).toBe(FlatIcon);
    expect(g.props).toMatchObject({ svg: ICON, size: 32, colour: '#FFFFFF' });
    const dflt = kids(AiTile({ size: 'm', label: 'x' }) as StyledEl)[0];
    expect(dflt.props.svg).toBe(AI_SVG['filled-sparkles']);
  });
});

describe('IllustrationButton', () => {
  it('button heights are 28 and 36', () => {
    expect(style(IllustrationButton({ size: 's', label: 'a' }) as StyledEl).height).toBe(28);
    expect(style(IllustrationButton({ size: 'm', label: 'a' }) as StyledEl).height).toBe(36);
    expect(style(IllustrationButton({ size: 'm', label: 'a' }) as StyledEl).borderRadius).toBe(8);
  });

  it('default button is blue, ai button uses the AI gradient', () => {
    const d = style(IllustrationButton({ size: 'm', label: 'a' }) as StyledEl);
    expect(d.backgroundColor).toBe(BUTTON_BLUE);
    expect(d.background).toBeUndefined();
    const a = style(IllustrationButton({ size: 'm', label: 'a', concept: 'ai' }) as StyledEl);
    expect(a.backgroundColor).toBeUndefined();
    expect(String(a.background)).toContain(AI_START);
    expect(String(a.background)).toContain(AI_END);
  });

  it('ai button angle follows the Figma transform per size', () => {
    const bg = (size: 's' | 'm') =>
      String(style(IllustrationButton({ size, label: 'a', concept: 'ai' }) as StyledEl).background);
    expect(bg('s')).toContain('linear-gradient(23.53deg');
    expect(bg('m')).toContain('linear-gradient(24.98deg');
  });

  it('press is clamped to 0..1', () => {
    const t = (press: number) => style(IllustrationButton({ size: 's', label: 'a', press }) as StyledEl).transform;
    expect(t(2)).toBe('scale(0.94)');
    expect(t(-1)).toBe('scale(1)');
  });

  it('press scales the button and nothing else', () => {
    const { transform: t0, ...rest0 } = style(IllustrationButton({ size: 's', label: 'a' }) as StyledEl);
    const { transform: t1, ...rest1 } = style(IllustrationButton({ size: 's', label: 'a', press: 1 }) as StyledEl);
    expect(t0).toBe('scale(1)');
    expect(t1).toBe('scale(0.94)');
    expect(rest1).toEqual(rest0);
    expect(rest1.height).toBe(28);
  });

  it('an icon renders before the label; no icon, no glyph element', () => {
    const withIcon = IllustrationButton({ size: 'm', label: 'Hochladen', icon: ICON }) as StyledEl;
    expect(glyphs(withIcon)).toHaveLength(1);
    const [first, second] = kids(withIcon);
    expect(first.type).toBe(FlatIcon);
    expect(first.props).toMatchObject({ svg: ICON, size: 16, colour: '#FFFFFF' });
    expect(second.props.children).toBe('Hochladen');
    const bare = IllustrationButton({ size: 'm', label: 'Hochladen' }) as StyledEl;
    expect(glyphs(bare)).toHaveLength(0);
    expect(kids(bare)).toHaveLength(1);
  });

  // R2 T2: Overpass in a lineHeight 1.25 box sat ~1.3–1.6 px above centre (Chromium, measured). The sheet trims the
  // text box to cap height ("Leading trim CAP_HEIGHT"), so the cap height is what the button centres.
  it.each(['s', 'm'] as const)('%s label: the text box is trimmed to cap height and centred on both axes', (size) => {
    const root = IllustrationButton({ size, label: 'Verbinden' }) as StyledEl;
    expect(style(root)).toMatchObject({ display: 'inline-flex', alignItems: 'center', justifyContent: 'center' });
    const label = style(kids(root)[0]);
    expect(label.textBoxTrim).toBe('trim-both');
    expect(label.textBoxEdge).toBe('cap alphabetic');
  });

  it.each(['s', 'm'] as const)('%s label: the ellipsis clip keeps room above the cap and below the baseline', (size) => {
    const label = style(kids(IllustrationButton({ size, label: 'gypsy' }) as StyledEl)[0]);
    expect(label).toMatchObject({ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 });
    // The clip is the padding box: padding widens it vertically, the equal negative margin keeps the layout box
    // (what alignItems centres) at cap height. 0.4em clears Overpass descenders (~0.2em) and umlauts on capitals.
    expect(label.paddingBlock).toBe('0.4em');
    expect(label.marginBlock).toBe('-0.4em');
  });
});
