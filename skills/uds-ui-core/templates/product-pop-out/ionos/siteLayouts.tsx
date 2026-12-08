/**
 * Six condensed layouts for the window behind the focused card (large format, main-frame arrangement). Each fills its
 * parent box (a window body of about 240 x 174 board px) and draws the kind of site or app the brief is about:
 * headings and key labels are props, everything else is a bar. No template hardcodes a word in any language.
 * Sizes are the approved preview's 2x zooms halved. `SiteHero`, `ShopGrid`, `BookingSplit` and `PortfolioGallery`
 * go in a `BrowserWindow`; `AppDashboard` and `MailPanes` go in an `AppWindow` plain-sheet body (no layout, no footer).
 */
import type { CSSProperties, ReactNode } from 'react';
import { Img } from 'remotion';
import { Bleed } from './Bleed';
import { SkeletonBar } from './parts';
import {
  BORDER_BASE, BUTTON_BLUE, FONT_FAMILY, INK, SKELETON, SURFACE_BASE, SURFACE_SUBTLE, SURFACE_SUBTLEST, AI_START,
  RADIUS_BUTTON, TEXT_SUBTLE,
} from './tokens';

const ROOT: CSSProperties = {
  display: 'flex', flexDirection: 'column', width: '100%', height: '100%', minHeight: 0, overflow: 'hidden',
  fontFamily: FONT_FAMILY, color: INK, boxSizing: 'border-box',
};
const GRADIENTS = [
  'linear-gradient(135deg, #DBEDF8 0%, #9CC3E6 100%)',
  'linear-gradient(135deg, #E3E9F0 0%, #A9B7C9 100%)',
  'linear-gradient(135deg, #D6EEE6 0%, #9ACBB9 100%)',
];
const name = (size = 7): CSSProperties => ({ fontSize: size, fontWeight: 600, lineHeight: 1.2, whiteSpace: 'nowrap' });
const label = (size = 5): CSSProperties => ({ fontSize: size, fontWeight: 400, lineHeight: 1.2, color: TEXT_SUBTLE });

/** A photo (`Img`, cover) or, with none, a neutral gradient block that fills its parent. */
function Photo({ src, tone = 0, children }: { src?: string; tone?: number; children?: ReactNode }) {
  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden', background: GRADIENTS[tone % 3] }}>
      {src ? <Img src={src} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} /> : null}
      {children}
    </div>
  );
}
/** A thin text stand-in. */
const Line = ({ w, h = 4, tone = SKELETON }: { w: number | `${number}%`; h?: number; tone?: string }) => (
  <div style={{ width: w, height: h, borderRadius: 999, backgroundColor: tone, flexShrink: 0 }} />
);
const Pill = ({ children, fill, ink }: { children: ReactNode; fill: string; ink: string }) => (
  <span style={{ ...label(5), backgroundColor: fill, color: ink, borderRadius: 999, padding: '2px 5px', whiteSpace: 'nowrap', flexShrink: 0 }}>{children}</span>
);
const Disc = ({ size = 11, fill = SURFACE_SUBTLEST }: { size?: number; fill?: string }) => (
  <div style={{ width: size, height: size, borderRadius: '50%', backgroundColor: fill, flexShrink: 0 }} />
);

/** Nav, a full-width hero with the headline over it, a three-item feature row. */
export function SiteHero({ name: siteName, headline, cta, photo, links = 3 }:
  { name: string; headline: string; cta?: string; photo?: string; links?: number }) {
  return (
    <div style={ROOT}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, paddingBottom: 4, flexShrink: 0 }}>
        <span style={name(7)}>{siteName}</span>
        <div style={{ flex: 1 }} />
        {Array.from({ length: Math.max(0, Math.min(links, 5)) }, (_, i) => <SkeletonBar key={i} width={14} tone="grey" />)}
        {cta ? <span style={{ ...label(5), backgroundColor: BUTTON_BLUE, color: SURFACE_BASE, borderRadius: RADIUS_BUTTON, padding: '2px 6px', fontWeight: 600, whiteSpace: 'nowrap' }}>{cta}</span> : null}
      </div>
      <Bleed top={false}>
        <div style={{ height: 70 }}>
          <Photo src={photo}>
            <div style={{ position: 'absolute', left: 12, right: 12, bottom: 8, color: SURFACE_BASE }}>
              <div style={{ ...name(9), whiteSpace: 'normal', textShadow: '0 1px 2px rgba(0,0,0,0.4)' }}>{headline}</div>
              <div style={{ marginTop: 4 }}><Line w={60} h={3} tone="rgba(255,255,255,0.7)" /></div>
            </div>
          </Photo>
        </div>
      </Bleed>
      <div style={{ display: 'flex', gap: 6, paddingTop: 6, flexShrink: 0 }}>
        {[0, 1, 2].map((i) => (
          <div key={i} style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 3, minWidth: 0 }}>
            <Disc /><div style={{ flex: 1 }}><Line w="100%" h={3} /></div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Nav with a search bar shape, category chips, up to three product cards (the photo bleeds inside each card). */
export function ShopGrid({ name: shopName, chips, products }:
  { name: string; chips?: string[]; products: Array<{ name: string; price: string; photo?: string }> }) {
  const cards: Array<{ name: string; price: string; photo?: string } | null> =
    [0, 1, 2].map((i) => products[i] ?? null);
  return (
    <div style={ROOT}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexShrink: 0 }}>
        <span style={name(7)}>{shopName}</span>
        <div style={{ flex: 1, height: 9, borderRadius: 3, backgroundColor: SURFACE_SUBTLE, display: 'flex', alignItems: 'center', padding: '0 4px', gap: 3 }}>
          <Disc size={4} fill={SKELETON} /><Line w={24} h={3} />
        </div>
        <Disc size={7} fill={SKELETON} />
      </div>
      {chips && chips.length > 0 ? (
        <div style={{ display: 'flex', gap: 3, paddingTop: 4, flexShrink: 0 }}>
          {chips.slice(0, 4).map((c, i) => <Pill key={i} fill={i === 0 ? INK : SURFACE_SUBTLE} ink={i === 0 ? SURFACE_BASE : INK}>{c}</Pill>)}
        </div>
      ) : null}
      <div style={{ display: 'flex', gap: 5, paddingTop: 5, flex: 1, minHeight: 0 }}>
        {cards.map((p, i) => (
          <div key={i} data-card="" style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', border: `1px solid ${BORDER_BASE}`, borderRadius: 4, overflow: 'hidden' }}>
            <div style={{ flex: 1, minHeight: 0 }}><Photo src={p?.photo} tone={i} /></div>
            <div style={{ padding: '3px 4px', flexShrink: 0 }}>
              {p ? (
                <>
                  <div style={{ ...label(5), color: INK, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</div>
                  <div style={{ ...label(5), color: AI_START, fontWeight: 600, marginTop: 1 }}>{p.price}</div>
                </>
              ) : (
                <><Line w="70%" h={3} /><div style={{ height: 3 }} /><Line w="40%" h={3} tone={SURFACE_SUBTLEST} /></>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** A third of services (the first selected), two thirds of calendar grid, time slots and the call to action. */
export function BookingSplit({ services, month, slots, selectedSlot, cta }:
  { services: Array<{ name: string; meta?: string }>; month: string; slots: string[]; selectedSlot?: number; cta?: string }) {
  const list = services.slice(0, 3);
  return (
    <div style={{ ...ROOT, flexDirection: 'row', gap: 8 }}>
      <div style={{ width: '33%', flexShrink: 0, backgroundColor: SURFACE_SUBTLE, borderRadius: 4, padding: 5, display: 'flex', flexDirection: 'column', gap: 4, minHeight: 0, overflow: 'hidden' }}>
        {list.map((s, i) => (
          <div key={i} style={{ backgroundColor: i === 0 ? SURFACE_BASE : 'transparent', boxShadow: i === 0 ? `inset 2px 0 0 ${AI_START}` : undefined, borderRadius: 3, padding: '3px 4px' }}>
            {i === 0 ? (
              <>
                <div style={{ ...label(5), color: INK, fontWeight: 600 }}>{s.name}</div>
                {s.meta ? <div style={label(4)}>{s.meta}</div> : null}
              </>
            ) : (
              <><Line w="80%" h={3} /><div style={{ height: 2 }} /><Line w="50%" h={3} /></>
            )}
          </div>
        ))}
      </div>
      <div style={{ flex: 1, minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 5 }}>
        <div style={{ ...name(6), color: INK }}>{month}</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 3, justifyItems: 'center' }}>
          {Array.from({ length: 14 }, (_, i) => (
            i === 4 ? <Disc key={i} size={7} fill={AI_START} /> : <div key={i} style={{ paddingTop: 2 }}><Line w={7} h={3} tone={i % 7 === 6 ? SURFACE_SUBTLEST : SKELETON} /></div>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 3, flexWrap: 'wrap' }}>
          {slots.slice(0, 4).map((t, i) => {
            const on = i === selectedSlot;
            return <span key={i} style={{ ...label(5), border: `1px solid ${on ? AI_START : BORDER_BASE}`, color: on ? AI_START : INK, ...(on ? { fontWeight: 600 } : {}), borderRadius: 3, padding: '1px 4px', whiteSpace: 'nowrap' }}>{t}</span>;
          })}
        </div>
        {cta ? <div><span style={{ ...label(5), backgroundColor: BUTTON_BLUE, color: SURFACE_BASE, fontWeight: 600, borderRadius: RADIUS_BUTTON, padding: '2px 7px', whiteSpace: 'nowrap', display: 'inline-block' }}>{cta}</span></div> : null}
      </div>
    </div>
  );
}

/** A centred name (and tagline) over a three-column masonry gallery. */
export function PortfolioGallery({ name: ownerName, tagline, photos }:
  { name: string; tagline?: string; photos?: string[] }) {
  // heights per column (flex weights), mirrored from the preview: tall/short, short/tall, tallest/short
  const cols = [[11, 7], [7, 11], [13, 5]];
  let n = 0;
  return (
    <div style={ROOT}>
      <div style={{ textAlign: 'center', paddingBottom: 4, flexShrink: 0 }}>
        <div style={{ ...name(8), letterSpacing: 0.3 }}>{ownerName}</div>
        {tagline ? <div style={{ ...label(4), letterSpacing: 1.2, marginTop: 1 }}>{tagline}</div> : null}
      </div>
      <div style={{ display: 'flex', gap: 3, flex: 1, minHeight: 0 }}>
        {cols.map((col, c) => (
          <div key={c} data-col="" style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
            {col.map((weight, r) => {
              const i = n++;
              return <div key={r} style={{ flex: weight, minHeight: 0, borderRadius: 3, overflow: 'hidden' }}><Photo src={photos?.[i]} tone={i} /></div>;
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

/** For an `AppWindow`: icon rail, title, up to three figure tiles, a bar chart with one highlighted bar. */
export function AppDashboard({ title, figures }: { title: string; figures: Array<{ label: string; value: string }> }) {
  const bars = [30, 45, 38, 62, 55, 80, 70];
  return (
    <div style={{ ...ROOT, flexDirection: 'row', gap: 8 }}>
      <div style={{ width: 16, flexShrink: 0, backgroundColor: SURFACE_SUBTLE, borderRadius: 4, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, paddingTop: 6 }}>
        {[0, 1, 2, 3].map((i) => <div key={i} style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: i === 0 ? AI_START : SKELETON }} />)}
      </div>
      <div style={{ flex: 1, minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 5 }}>
        <div style={name(7)}>{title}</div>
        <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
          {figures.slice(0, 3).map((f, i) => (
            <div key={i} style={{ flex: 1, minWidth: 0, backgroundColor: SURFACE_SUBTLE, borderRadius: 4, padding: '3px 4px' }}>
              <div style={{ ...label(4), whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{f.label}</div>
              <div style={{ ...name(7), overflow: 'hidden', textOverflow: 'ellipsis' }}>{f.value}</div>
            </div>
          ))}
        </div>
        <div style={{ flex: 1, minHeight: 0, border: `1px solid ${BORDER_BASE}`, borderRadius: 4, padding: 5, display: 'flex', alignItems: 'flex-end', gap: 4 }}>
          {bars.map((v, i) => <div key={i} style={{ flex: 1, height: `${v}%`, borderRadius: 2, backgroundColor: i === 5 ? AI_START : SURFACE_SUBTLEST }} />)}
        </div>
      </div>
    </div>
  );
}

/** For an `AppWindow`: folder rail, message list (one selected), reading pane with the subject and body bars. */
export function MailPanes({ folders, rows, selected, subject }:
  { folders?: string[]; rows: Array<{ title: string }>; selected?: number; subject: string }) {
  return (
    <div style={{ ...ROOT, flexDirection: 'row', gap: 6 }}>
      <div style={{ width: 38, flexShrink: 0, backgroundColor: SURFACE_SUBTLE, borderRadius: 4, padding: '5px 4px', display: 'flex', flexDirection: 'column', gap: 5, overflow: 'hidden' }}>
        {folders && folders.length > 0
          ? folders.slice(0, 4).map((f, i) => <div key={i} style={{ ...label(5), color: i === 0 ? AI_START : TEXT_SUBTLE, ...(i === 0 ? { fontWeight: 600 } : {}), whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{f}</div>)
          : [0, 1, 2, 3].map((i) => <Line key={i} w={i === 0 ? '80%' : '60%'} h={3} tone={i === 0 ? AI_START : SKELETON} />)}
      </div>
      <div style={{ width: 70, flexShrink: 0, borderRight: `1px solid ${BORDER_BASE}`, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        {rows.slice(0, 4).map((r, i) => (
          <div key={i} style={{ padding: '4px 4px', borderBottom: `1px solid ${SURFACE_SUBTLE}`, backgroundColor: i === selected ? '#EAF2FC' : 'transparent', boxShadow: i === selected ? `inset 2px 0 0 ${AI_START}` : undefined }}>
            <div style={{ ...label(5), color: INK, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.title}</div>
            <div style={{ marginTop: 2 }}><Line w={`${80 - i * 8}%`} h={3} /></div>
          </div>
        ))}
      </div>
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
        <div style={name(6)}>{subject}</div>
        <div style={{ height: 2 }} />
        <Line w="95%" h={3} /><Line w="88%" h={3} /><Line w="70%" h={3} />
        <div style={{ height: 3 }} />
        <Line w="82%" h={3} /><Line w="50%" h={3} />
      </div>
    </div>
  );
}
