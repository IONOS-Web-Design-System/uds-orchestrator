import { useContext, type ReactNode } from 'react';
import { BleedInset } from './windowInset';

/** Full-width content (a hero photo, a banner, a map) inside a padded card or window body: it cancels the padding
 *  (`BleedInset`) on both sides, and on the top with `top`. Outside any padding it is a plain block.
 *  `top` reaches the container's top edge only as its first child. */
export function Bleed({ top, children }: { top?: boolean; children: ReactNode }) {
  const inset = useContext(BleedInset);
  return (
    <div style={inset > 0 ? {
      marginLeft: -inset, marginRight: -inset, ...(top ? { marginTop: -inset } : {}),
      width: `calc(100% + ${inset * 2}px)`, flexShrink: 0,
    } : { flexShrink: 0 }}>{children}</div>
  );
}
