import { interpolateColors } from 'remotion';
import { FlatIcon } from '../promptWindow.icons';
import { SkeletonBar } from './parts';
import { ACCENT, BUTTON_BLUE, FONT_FAMILY, INK, IONOS_FLOAT_SHADOW, SURFACE_BASE, SURFACE_SUBTLE, TEXT_INVERT, TEXT_SUBTLE } from './tokens';

/**
 * Round 2 §3.3 interaction pieces: presentational and controlled. Remotion has no CSS animation, so every state is a
 * prop the caller computes from the frame (`useMomentCursor`: `phase.hover > 0.5` -> hover index, `phase.done` ->
 * selected). Indices are -1 for none; `open`, `progress`, `over`, `value`, `press` are 0..1. Every visible word is a
 * prop. Sizes and colours follow the approved preview (`lx-*`), in board px, for a FocusCard's content (<= 295 wide).
 */
export const INTERACTION_CONTENT_W = 295;

/**
 * Fix wave W3 (final review I3): the board px codegen aims the cursor with (a target's centre = its row's top + half its
 * height), pinned here and listed in agent-svc's props block. Every row below has this explicit height and every text
 * line an explicit px line height (size + 4), so nothing depends on the workspace's inherited `line-height: 1.5`.
 * - `chip` (gap `chipGap`): OptionChips; `field`: SelectField; `option` rows under `menuPad` padding: MenuList, opened
 *   `menuGap` below (or above) its field; `more`: MoreButton; `dropZone`, `fileChip`.
 * - `listRow`: ListRows (the picked row opens `listOpen` below it); `accordionRow`: AccordionRows (31 + its 1 px rule; the
 *   open body `accordionOpen`); `checkRow` (gap `checkGap`, its box `checkBox`): CheckRows.
 * - `slider`: `h` high, its track at y `trackY`, from x `trackX` to width − `trackRight` (knob x = trackX + value ×
 *   (width − trackX − trackRight)).
 * - `textField`: TextField (Task 9i R1: the drawn text field of type and search; the kit has no text field).
 */
export const INTERACTION_METRICS = {
  chip: 32, chipGap: 8, field: 36, textField: 40, option: 24, menuPad: 4, menuGap: 4, more: { w: 24, h: 22 },
  listRow: 38, listOpen: 28, accordionRow: 32, accordionOpen: 22, checkRow: 20, checkGap: 10, checkBox: 18,
  dropZone: 60, fileChip: 28, slider: { h: 20, trackY: 10, trackX: 10, trackRight: 82 },
} as const;
const M = INTERACTION_METRICS;
/** The Slider's value label: a fixed width, so the track's end never depends on the label's words. */
const SLIDER_LABEL_W = M.slider.trackRight - M.slider.trackX - 12;

const HOVER_FILL = '#F1F5FA';
const SELECTED_FILL = '#EAF2FC';
const HOVER_EDGE = '#8FB3DC';
const EDGE = '#D7DDE5';
const DASH_EDGE = '#B8C4D3';
const TRACK = '#E4E9EF';
const CHEVRON = '#5B6B80';
const SELECTED_BAR = `inset 3px 0 0 ${BUTTON_BLUE}`;
const clamp01 = (n: number) => (Number.isNaN(n) ? 0 : Math.min(1, Math.max(0, n)));

/** A single-line label that ellipsises inside the card's content width. */
const clip = (extra: Record<string, unknown> = {}) => ({
  whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0, maxWidth: INTERACTION_CONTENT_W, ...extra,
}) as const;
/** Overpass weights stop at 600 (weights.test.ts). */
const WEIGHT = { 400: { fontWeight: 400 }, 500: { fontWeight: 500 }, 600: { fontWeight: 600 } } as const;
/** One text line: its line height pinned (size + 4 px), never the workspace's inherited 1.5. */
const text = (size: number, weight: 400 | 500 | 600, color: string = INK) =>
  ({ fontFamily: FONT_FAMILY, fontSize: size, lineHeight: `${size + 4}px`, ...WEIGHT[weight], color });
const rowFill = (i: number, hover: number, selected: number) =>
  (i === selected ? { backgroundColor: SELECTED_FILL, boxShadow: SELECTED_BAR } : i === hover ? { backgroundColor: HOVER_FILL } : { backgroundColor: 'transparent' });

/** A drawn chevron (no glyph character), turned `open` * 180 degrees. */
const chevron = (open: number) => (
  <div style={{ width: 14, height: 14, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `rotate(${open * 180}deg)` }}>
    <div style={{ width: 6, height: 6, borderRight: `1.5px solid ${CHEVRON}`, borderBottom: `1.5px solid ${CHEVRON}`, transform: 'translateY(-2px) rotate(45deg)' }} />
  </div>
);

/** `lx-slot`: option chips in a row; hover pale blue, selected BUTTON_BLUE with white text. */
export function OptionChips({ options, hover = -1, selected = -1 }: { options: string[]; hover?: number; selected?: number }) {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: M.chipGap, maxWidth: INTERACTION_CONTENT_W }}>
      {options.map((o, i) => {
        const sel = i === selected;
        const hov = i === hover && !sel;
        return (
          <div key={i} style={{
            boxSizing: 'border-box', height: M.chip, display: 'flex', alignItems: 'center', justifyContent: 'center',
            padding: '0 14px', borderRadius: 8, minWidth: 0, maxWidth: INTERACTION_CONTENT_W, overflow: 'hidden',
            border: `1.5px solid ${sel ? BUTTON_BLUE : hov ? HOVER_EDGE : EDGE}`,
            backgroundColor: sel ? BUTTON_BLUE : hov ? HOVER_FILL : SURFACE_BASE,
          }}>
            <div style={{ ...text(12, 600, sel ? TEXT_INVERT : TEXT_SUBTLE), ...clip({ textAlign: 'center' }) }}>{o}</div>
          </div>
        );
      })}
    </div>
  );
}

type MenuOption = string | { label: string; icon?: string; note?: string };
/** `lx-menu`: the dropdown list. `open` 0..1 = opacity, a 4 px slide and scaleY .92 -> 1 from the edge at its field:
 *  `from` 'top' (below the field, the default) or 'bottom' (opened upward, above it). The caller places it. */
export function MenuList({ options, hover = -1, selected = -1, open, from = 'top' }: {
  options: MenuOption[]; hover?: number; selected?: number; open: number; from?: 'top' | 'bottom';
}) {
  const o = clamp01(open);
  return (
    <div style={{
      boxSizing: 'border-box', width: '100%', maxWidth: INTERACTION_CONTENT_W, padding: M.menuPad, borderRadius: 10, backgroundColor: SURFACE_BASE,
      boxShadow: '0 10px 24px rgba(0,10,40,0.22), 0 0 0 1px #E4E9EF',
      opacity: o, transform: `translateY(${(from === 'bottom' ? 4 : -4) * (1 - o)}px) scaleY(${0.92 + 0.08 * o})`, transformOrigin: from,
    }}>
      {options.map((opt, i) => {
        const item = typeof opt === 'string' ? { label: opt } : opt;
        return (
          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, boxSizing: 'border-box', height: M.option, padding: '0 10px', borderRadius: 7, ...rowFill(i, hover, selected) }}>
            {item.icon ? <FlatIcon svg={item.icon} size={14} colour={i === selected ? BUTTON_BLUE : CHEVRON} /> : null}
            <div style={{ ...text(12, 500, i === selected ? BUTTON_BLUE : INK), ...clip({ flex: 1 }) }}>{item.label}</div>
            {item.note ? <div style={{ ...text(11, 400, CHEVRON), ...clip({ flexShrink: 0, maxWidth: 90 }) }}>{item.note}</div> : null}
          </div>
        );
      })}
    </div>
  );
}

/** `lx-field`: a closed select. The border turns blue when focused; the chevron turns 180 degrees with `open`. */
export function SelectField({ value, open, focused = false }: { value: string; open: number; focused?: boolean }) {
  return (
    <div style={{
      boxSizing: 'border-box', width: '100%', maxWidth: INTERACTION_CONTENT_W, height: M.field, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8,
      padding: '0 12px', borderRadius: 10, backgroundColor: SURFACE_BASE, border: `1.5px solid ${focused ? BUTTON_BLUE : EDGE}`,
    }}>
      <div style={{ ...text(13, 600), ...clip({ flex: 1 }) }}>{value}</div>
      {chevron(clamp01(open))}
    </div>
  );
}

/** `lx-hoverbtn2`: the ghost "more" button (three drawn dots, 24 x 22): transparent at rest, #E4E9EF on hover,
 *  #D7DDE5 and scale .92 pressed. */
export function MoreButton({ hover, press }: { hover: number; press: number }) {
  const h = clamp01(hover);
  const p = clamp01(press);
  const bg = p > 0
    ? interpolateColors(p, [0, 1], [interpolateColors(h, [0, 1], ['rgba(228,233,239,0)', '#E4E9EF']), '#D7DDE5'])
    : interpolateColors(h, [0, 1], ['rgba(228,233,239,0)', '#E4E9EF']);
  return (
    <div style={{
      width: M.more.w, height: M.more.h, borderRadius: 6, boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 2,
      backgroundColor: bg, transform: `scale(${1 - 0.08 * p})`,
    }}>
      {[0, 1, 2].map((i) => <div key={i} style={{ width: 3, height: 3, borderRadius: 999, backgroundColor: TEXT_SUBTLE }} />)}
    </div>
  );
}

/** `lx-zone`: a dashed drop target. `over` highlights it; `progress` fills the bar and swaps the label for the file. */
export function DropZone({ label, file, over, progress }: { label: string; file?: string; over: number; progress: number }) {
  const ov = clamp01(over);
  const p = clamp01(progress);
  const edge = interpolateColors(ov, [0, 1], [DASH_EDGE, BUTTON_BLUE]);
  return (
    <div style={{
      boxSizing: 'border-box', width: '100%', maxWidth: INTERACTION_CONTENT_W, height: M.dropZone, padding: 12, borderRadius: 10, position: 'relative',
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8,
      borderWidth: 1.5, borderStyle: 'dashed', borderColor: edge, backgroundColor: interpolateColors(ov, [0, 1], [SURFACE_SUBTLE, SELECTED_FILL]),
    }}>
      <div style={{ ...text(12, 600, TEXT_SUBTLE), ...clip({ opacity: p > 0 ? 0 : 1 }) }}>{label}</div>
      {file ? <div style={{ ...text(12, 600), ...clip({ opacity: p > 0 ? 1 : 0, position: 'absolute', top: 12 }) }}>{file}</div> : null}
      <div style={{ width: '70%', height: 6, borderRadius: 3, backgroundColor: TRACK, opacity: p > 0 ? 1 : 0, overflow: 'hidden' }}>
        <div style={{ width: `${p * 100}%`, height: 6, borderRadius: 3, backgroundColor: BUTTON_BLUE }} />
      </div>
    </div>
  );
}

/** `lx-chip`: the file being dragged to a drop zone. */
export function FileChip({ name }: { name: string }) {
  return (
    <div style={{
      display: 'inline-flex', alignItems: 'center', boxSizing: 'border-box', height: M.fileChip, padding: '0 10px', borderRadius: 8, backgroundColor: SURFACE_BASE,
      border: `1px solid ${EDGE}`, boxShadow: IONOS_FLOAT_SHADOW, maxWidth: INTERACTION_CONTENT_W,
    }}>
      <div style={{ ...text(11, 600), ...clip() }}>{name}</div>
    </div>
  );
}

/** `lx-rowl`: list rows. Selected = accent bar; `open` 0..1 reveals two skeleton bars under the selected row. */
export function ListRows({ rows, hover = -1, selected = -1, open = 0 }: {
  rows: Array<{ title: string; line: string; meta?: string; initials?: string }>; hover?: number; selected?: number; open?: number;
}) {
  const o = clamp01(open);
  return (
    <div style={{ width: '100%', maxWidth: INTERACTION_CONTENT_W }}>
      {rows.map((r, i) => (
        <div key={i}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, boxSizing: 'border-box', height: M.listRow, padding: '0 8px', borderRadius: 8, ...rowFill(i, hover, selected) }}>
            {r.initials ? (
              <div style={{ ...text(11, 600, ACCENT), width: 28, height: 28, borderRadius: 999, backgroundColor: SURFACE_SUBTLE, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{r.initials}</div>
            ) : null}
            <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
              <div style={{ ...text(13, 600), ...clip() }}>{r.title}</div>
              <div style={{ ...text(11, 400, CHEVRON), ...clip() }}>{r.line}</div>
            </div>
            {r.meta ? <div style={{ ...text(11, 400, CHEVRON), ...clip({ flexShrink: 0, maxWidth: 70 }) }}>{r.meta}</div> : null}
          </div>
          {i === selected ? (
            <div style={{ overflow: 'hidden', boxSizing: 'border-box', maxHeight: M.listOpen * o, opacity: o }}>
              <div style={{ padding: '6px 8px 0', display: 'flex', flexDirection: 'column', gap: 6 }}>
                <SkeletonBar width="90%" tone="grey" />
                <SkeletonBar width="60%" tone="grey" />
              </div>
            </div>
          ) : null}
        </div>
      ))}
    </div>
  );
}

/** `lx-sltrack`: a slider, `value` 0..1; the label shows the value as the caller words it. */
export function Slider({ value, valueLabel }: { value: number; valueLabel: string }) {
  const pct = `${clamp01(value) * 100}%`;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%', maxWidth: INTERACTION_CONTENT_W, height: M.slider.h, boxSizing: 'border-box', paddingInline: M.slider.trackX }}>
      <div style={{ position: 'relative', flex: 1, height: 6, borderRadius: 3, backgroundColor: TRACK }}>
        <div style={{ position: 'absolute', left: 0, top: 0, width: pct, height: 6, borderRadius: 3, backgroundColor: BUTTON_BLUE }} />
        <div style={{
          position: 'absolute', top: -7, left: pct, width: 20, height: 20, marginLeft: -10, boxSizing: 'border-box', borderRadius: 999,
          backgroundColor: SURFACE_BASE, border: `2px solid ${BUTTON_BLUE}`, boxShadow: '0 2px 5px rgba(0,0,0,0.25)',
        }} />
      </div>
      <div style={{ ...text(12, 600), ...clip({ flexShrink: 0, width: SLIDER_LABEL_W, textAlign: 'right' }) }}>{valueLabel}</div>
    </div>
  );
}

/** `lx-acc`: accordion rows; the row at `openIndex` turns its chevron and reveals its body by `open` 0..1. */
export function AccordionRows({ rows, openIndex, open }: { rows: Array<{ title: string; body?: string }>; openIndex: number; open: number }) {
  const o = clamp01(open);
  return (
    <div style={{ width: '100%', maxWidth: INTERACTION_CONTENT_W }}>
      {rows.map((r, i) => {
        const k = i === openIndex ? o : 0;
        return (
          <div key={i} style={{ borderBottom: '1px solid #EEF1F5' }}>
            <div style={{ height: M.accordionRow - 1, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <div style={{ ...text(12, 600, interpolateColors(k, [0, 1], [INK, BUTTON_BLUE])), ...clip({ flex: 1 }) }}>{r.title}</div>
              {chevron(k)}
            </div>
            {r.body ? (
              <div style={{ overflow: 'hidden', maxHeight: M.accordionOpen * k, opacity: k }}>
                <div style={{ ...text(11, 400, TEXT_SUBTLE), ...clip({ paddingBottom: M.accordionOpen - 15 }) }}>{r.body}</div>
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

/** `lx-ck`: tick boxes, one row each — an 18 px box (radius 5) beside its label. `checked[i]` ticks row i (BUTTON_BLUE,
 *  a drawn white check; from the row's point's `done`), `hover` the row the cursor rests on. A missing state is
 *  unchecked. IONOS large's tick boxes (coordinator ruling, fix wave): UDS's Checkbox drops `KitCheckbox`'s label. */
export function CheckRows({ rows, checked, hover = -1 }: { rows: readonly string[]; checked: readonly boolean[]; hover?: number }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: M.checkGap, width: '100%', maxWidth: INTERACTION_CONTENT_W }}>
      {rows.map((r, i) => {
        const on = checked[i] === true;
        const hov = i === hover && !on;
        return (
          <div key={i} style={{ height: M.checkRow, display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            <div style={{
              width: M.checkBox, height: M.checkBox, borderRadius: 5, boxSizing: 'border-box', flexShrink: 0,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              border: `1.5px solid ${on ? BUTTON_BLUE : hov ? HOVER_EDGE : DASH_EDGE}`,
              backgroundColor: on ? BUTTON_BLUE : hov ? HOVER_FILL : SURFACE_BASE,
            }}>
              {on ? <div style={{ width: 5, height: 9, borderRight: `2px solid ${TEXT_INVERT}`, borderBottom: `2px solid ${TEXT_INVERT}`, transform: 'translateY(-1px) rotate(45deg)' }} /> : null}
            </div>
            <div style={{ ...text(12, 600), ...clip({ flex: 1 }) }}>{r}</div>
          </div>
        );
      })}
    </div>
  );
}

/** The magnifier of a search field: a drawn 2 px ring and its handle (no icon import, no glyph). */
const magnifier = (
  <div style={{ position: 'relative', width: 14, height: 14, flexShrink: 0 }}>
    <div style={{ position: 'absolute', left: 0, top: 0, width: 10, height: 10, boxSizing: 'border-box', border: `2px solid ${CHEVRON}`, borderRadius: '50%' }} />
    <div style={{ position: 'absolute', left: 8.5, top: 9.5, width: 5.5, height: 2, borderRadius: 1, backgroundColor: CHEVRON, transform: 'rotate(45deg)', transformOrigin: '0 50%' }} />
  </div>
);

/**
 * Task 9i R1 (lg3 e2e F1/F2): the drawn text field of the type and search interactions — the kit has no text field
 * (remotion-starter 1c9ed45: "text fields are drawn"), and the kit's search bars draw an `<input>`, whose value the SVG
 * capture loses. KIT.md's recipe: the input border and surface tokens, `rounded-md`, `space-2` / `space-3` padding, an
 * explicit row height (`textField`) and line height. `value` is what shows now (the caller slices the typed text); the
 * value, or with none the `placeholder`, is a plain text node. `caret`: a 2 px bar right after the value whose opacity the
 * caller blinks (true / false per frame; always in the tree, so the SVG keeps one node). `search` leads with a drawn
 * magnifier. `width`: the card's content width by default. Fix round 1: a value longer than the field keeps the typing
 * head in view, as a real field scrolls: the row aligns to its end and clips, so the value's tail and the caret stay at the
 * field's end and its start is cut at the left (no ellipsis); a growing spacer after the caret keeps a value that fits at
 * the start. An unset value (undefined, empty) shows the placeholder.
 */
export function TextField({ value, placeholder, caret = false, search = false, width = '100%' }: {
  value: string; placeholder?: string; caret?: boolean; search?: boolean; width?: number | '100%';
}) {
  const empty = !value;
  return (
    <div style={{
      boxSizing: 'border-box', width, maxWidth: INTERACTION_CONTENT_W, height: M.textField, display: 'flex', alignItems: 'center', gap: 8,
      border: '1px solid var(--border-input-default, #718095)', background: 'var(--surface-input-default, #fff)',
      borderRadius: 'var(--rounded-md)', padding: 'var(--space-2) var(--space-3)', minWidth: 0,
    }}>
      {search ? magnifier : null}
      <div style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', justifyContent: 'flex-end', overflow: 'hidden' }}>
        {empty ? null : <div style={{ ...text(13, 500), whiteSpace: 'nowrap', flexShrink: 0 }}>{value}</div>}
        <div style={{ width: 2, height: 17, flexShrink: 0, marginLeft: 1, borderRadius: 1, backgroundColor: INK, opacity: caret ? 1 : 0 }} />
        {empty && placeholder ? <div style={{ ...text(13, 400, CHEVRON), ...clip({ flexShrink: 1, marginLeft: 2 }) }}>{placeholder}</div> : null}
        <div style={{ flex: '1 0 0' }} />
      </div>
    </div>
  );
}
