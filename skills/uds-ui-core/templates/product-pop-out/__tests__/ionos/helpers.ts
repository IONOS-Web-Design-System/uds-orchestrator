import type { ReactElement } from 'react';

/** `ReactElement`'s P defaults to `unknown` in @types/react 19; name the props shape the tests read. */
export type StyledEl = ReactElement<{
  style?: Record<string, unknown>;
  children?: unknown;
  [k: string]: unknown;
}>;

/** Depth-first walk of a returned element tree. Child COMPONENTS appear unexpanded. */
export function walk(el: unknown, out: StyledEl[] = []): StyledEl[] {
  if (Array.isArray(el)) { el.forEach((k) => walk(k, out)); return out; } // a nested children array (a mapped list beside siblings)
  if (!el || typeof el !== 'object') return out;
  const node = el as StyledEl;
  if (node.props) out.push(node);
  const c = node.props?.children;
  if (Array.isArray(c)) c.forEach((k) => walk(k, out));
  else if (c) walk(c, out);
  return out;
}

/** The direct children of an element, flattened, non-elements dropped. */
export function kids(el: StyledEl): StyledEl[] {
  const c = el.props?.children;
  return (Array.isArray(c) ? c : [c]).filter(
    (k): k is StyledEl => !!k && typeof k === 'object',
  );
}

/** The text a reader sees: the wrapping labels carry soft hyphens (U+00AD, `ionos/hyphenate`), invisible unless a
 *  line breaks there, so "verbatim" compares the copy without them. */
export const visible = (s: unknown): string => String(s).replaceAll('\u00AD', '');

/** One flex item on the main axis: its flex base size, factors and min/max (CSS Flexbox §9.2–9.7). */
export type FlexItem = { base: number; grow: number; shrink: number; min?: number; max?: number };
/**
 * The main sizes CSS Flexbox §9.7 ("Resolving Flexible Lengths") gives `items` in a single-line container whose inner main
 * size is `inner`: grow or shrink by the factors (shrink weighted by factor × base size), then clamp to min/max, freeze
 * the violators of the total's sign and loop. Task 9j J1's tests read MomentLayout's focus band (a column of a spacer,
 * the box that hugs the card and a spacer) through it, so the card's top is computed from the markup, not assumed.
 */
export function resolveFlex(inner: number, items: readonly FlexItem[]): number[] {
  const lo = (i: FlexItem) => i.min ?? 0;
  const hi = (i: FlexItem) => i.max ?? Infinity;
  const clampTo = (i: FlexItem, v: number) => Math.min(hi(i), Math.max(lo(i), v));
  const hypo = items.map((i) => clampTo(i, i.base));
  const growing = hypo.reduce((a, b) => a + b, 0) < inner;
  const target = items.map((i) => i.base);
  const frozen = items.map((i, k) => (growing ? i.grow : i.shrink) === 0 || (growing ? i.base > hypo[k]! : i.base < hypo[k]!));
  frozen.forEach((f, k) => { if (f) target[k] = hypo[k]!; });
  for (let guard = 0; guard < 100 && !frozen.every(Boolean); guard++) {
    const open = items.map((_, k) => k).filter((k) => !frozen[k]);
    let free = inner - items.reduce((a, i, k) => a + (frozen[k] ? target[k]! : i.base), 0);
    const factors = open.reduce((a, k) => a + (growing ? items[k]!.grow : items[k]!.shrink), 0);
    if (factors < 1) {
      const initial = inner - items.reduce((a, i, k) => a + (frozen[k] ? hypo[k]! : i.base), 0);
      if (Math.abs(initial * factors) < Math.abs(free)) free = initial * factors;
    }
    if (growing) {
      const g = open.reduce((a, k) => a + items[k]!.grow, 0);
      for (const k of open) target[k] = items[k]!.base + (g > 0 ? (free * items[k]!.grow) / g : 0);
    } else {
      const scaled = open.map((k) => items[k]!.shrink * items[k]!.base);
      const s = scaled.reduce((a, b) => a + b, 0);
      open.forEach((k, j) => { target[k] = items[k]!.base - (s > 0 ? (Math.abs(free) * scaled[j]!) / s : 0); });
    }
    let total = 0;
    const violation = new Map<number, number>();
    for (const k of open) {
      const c = clampTo(items[k]!, target[k]!);
      violation.set(k, c - target[k]!);
      total += c - target[k]!;
      target[k] = c;
    }
    if (total === 0) break;
    for (const k of open) {
      const v = violation.get(k)!;
      if ((total > 0 && v > 0) || (total < 0 && v < 0)) frozen[k] = true;
    }
  }
  return target;
}
