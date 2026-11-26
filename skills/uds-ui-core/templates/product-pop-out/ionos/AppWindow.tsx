import type { ReactNode } from 'react';
import { svgData as ionosMark } from '@ionos-web-design-system/icon/brandmark/ionos-mono-dark';
import {
  ACCENT, FONT_FAMILY, IONOS_FLOAT_SHADOW, RADIUS_WINDOW, SURFACE_BASE, TEXT_INVERT,
} from './tokens';

/** Sheet §app-window `770:9486`. The wordmark is the white mono brandmark, drawn as a mask. */
const BAR_HEIGHT = 30;

export function AppWindow({ productName, width, height, children }: {
  productName: string; width: number; height: number; children?: ReactNode;
}) {
  return (
    <div style={{
      width, height, boxSizing: 'border-box', display: 'flex', flexDirection: 'column',
      borderRadius: RADIUS_WINDOW, backgroundColor: SURFACE_BASE, boxShadow: IONOS_FLOAT_SHADOW, overflow: 'hidden',
    }}>
      <div style={{
        height: BAR_HEIGHT, flexShrink: 0, boxSizing: 'border-box', display: 'flex', alignItems: 'center',
        paddingLeft: 16, paddingRight: 16, gap: 10, backgroundColor: ACCENT, overflow: 'hidden',
      }}>
        <div style={{
          width: 37.7, height: 11, flexShrink: 0, backgroundColor: TEXT_INVERT,
          WebkitMaskImage: `url(${ionosMark})`, maskImage: `url(${ionosMark})`,
          WebkitMaskSize: 'contain', maskSize: 'contain', WebkitMaskRepeat: 'no-repeat', maskRepeat: 'no-repeat',
          WebkitMaskPosition: 'center', maskPosition: 'center',
        }} />
        <div style={{
          fontFamily: FONT_FAMILY, fontWeight: 700, fontSize: 12.5, lineHeight: '12.5px',
          color: TEXT_INVERT, whiteSpace: 'nowrap',
        }}>{productName}</div>
      </div>
      <div style={{
        height: height - BAR_HEIGHT, flexShrink: 0, position: 'relative', overflow: 'hidden', backgroundColor: SURFACE_BASE,
      }}>{children}</div>
    </div>
  );
}
