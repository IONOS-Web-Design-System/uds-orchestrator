import { createElement } from 'react';
import type { MomentLayout, MomentBox } from '../../ionos/MomentLayout';
import type { MomentKind } from '../../ionos/momentGeometry';

type Props = Parameters<typeof MomentLayout>[0];
export type MomentCase = { name: string; props: Props; frame: number; width: number; height: number; durationInFrames: number };

/** MomentLayout as every caller drew it before the round-2 cursor (no `cursor` prop): the cursor must leave each one's
 *  markup byte for byte as before (fixture `fixtures/momentLayout-pre-cursor.json`, rendered at 6db3880, before the
 *  prop existed). Badge-less: remotion's `<Img>` needs a composition to render to markup. */
export function MOMENT_LAYOUT_CASES(): MomentCase[] {
  const sized = (id: string) => (b: MomentBox) => createElement('div', { id, style: { width: b.w, height: b.h } }, id);
  const cases: MomentCase[] = [];
  const kinds: MomentKind[] = ['floating', 'frame', 'phone', 'prompt'];
  const variants: [string, Partial<Props>, number][] = [
    ['f0', {}, 0], ['f30', {}, 30], ['f75', {}, 75], ['f120', {}, 120], ['f149', {}, 149],
    ['still', { still: true }, 7], ['loop', { loop: true }, 140], ['transparent', { transparent: true }, 75],
    ['noFocus', { focus: undefined }, 149], ['markerNone', { marker: 'none' }, 60],
  ];
  for (const [width, height] of [[1280, 960], [650, 632], [1600, 600], [720, 1080]] as const) {
    for (const layout of kinds) {
      for (const [v, extra, frame] of variants) {
        cases.push({
          name: `${layout} ${width}x${height} ${v}`, frame, width, height, durationInFrames: 150,
          props: {
            layout, context: sized('context'), focus: sized('focus'), result: sized('result'),
            prompt: { text: 'Erstelle eine Website für mein Café' }, marker: 'badge', ...extra,
          },
        });
      }
    }
  }
  return cases;
}
