import type { ReactNode } from 'react';
import {
  BROWSER_DOT, BROWSER_URL_TEXT, FONT_FAMILY, IONOS_FLOAT_SHADOW, RADIUS_WINDOW, SURFACE_BASE, SURFACE_SUBTLE,
} from './tokens';
import { BleedInset, useBleedInset, useWindowInset } from './windowInset';

/** Sheet §browser-window `770:9491`. Bar and dots are fixed px; the caller owns width and height. Inside MomentLayout's
 *  context slot the body insets its content (`windowInset.ts`); elsewhere it is the sheet's flush body, unchanged. */
const BAR_HEIGHT = 28;

const dot = (key: string) => (
  <div key={key} style={{ width: 8, height: 8, flexShrink: 0, borderRadius: '50%', backgroundColor: BROWSER_DOT }} />
);

export function BrowserWindow({ url, width, height, children }: {
  url: string; width: number; height: number; children?: ReactNode;
}) {
  const inset = useWindowInset();
  const outer = useBleedInset(); // both hooks on every render (no conditional hook call), as in AppWindow
  // The body provides what it applies; a window with no padding inside a padded card resets the inherited value to 0.
  const reset = inset > 0 || outer !== 0;
  return (
    <div style={{
      width, height, boxSizing: 'border-box', display: 'flex', flexDirection: 'column',
      borderRadius: RADIUS_WINDOW, backgroundColor: SURFACE_BASE, boxShadow: IONOS_FLOAT_SHADOW, overflow: 'hidden',
    }}>
      <div style={{
        height: BAR_HEIGHT, flexShrink: 0, boxSizing: 'border-box', display: 'flex', alignItems: 'center',
        paddingLeft: 14, paddingRight: 14, gap: 6, backgroundColor: SURFACE_SUBTLE, overflow: 'hidden',
      }}>
        {dot('a')}
        {dot('b')}
        {dot('c')}
        <div style={{ width: 4, height: 4, flexShrink: 0 }} />
        <div style={{
          boxSizing: 'border-box', paddingTop: 2, paddingBottom: 2, paddingLeft: 10, paddingRight: 10,
          borderRadius: 999, backgroundColor: SURFACE_BASE,
          fontFamily: FONT_FAMILY, fontWeight: 400, fontSize: 10, lineHeight: '13px',
          color: BROWSER_URL_TEXT, whiteSpace: 'nowrap', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis',
        }}>{url}</div>
      </div>
      <div style={{
        height: Math.max(0, height - BAR_HEIGHT), flexShrink: 0, position: 'relative', overflow: 'hidden', backgroundColor: SURFACE_BASE,
        ...(inset > 0 ? { boxSizing: 'border-box', padding: inset } : {}),
      }}>{reset ? <BleedInset.Provider value={inset}>{children}</BleedInset.Provider> : children}</div>
    </div>
  );
}
