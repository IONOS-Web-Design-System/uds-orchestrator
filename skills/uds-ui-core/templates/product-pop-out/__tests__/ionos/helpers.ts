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
