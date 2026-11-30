import type { ReactNode } from 'react';
import { copyLang, hyphenate } from './hyphenate';
import { AiTextLines, BadgeSlot, SkeletonBar } from './parts';
import {
  FONT_FAMILY, INK, IONOS_AI_GLOW, IONOS_FLOAT_SHADOW, RADIUS_CARD, SURFACE_BASE,
} from './tokens';

/** Sheet §ai-thinking-process-standalone `770:9525` / §ai-thinking-result-standalone `770:9531`. */
const PADDING = 20;
/** Third bar of the result card's grey lines: fixed 150 (capped at the content width). */
const RESULT_SHORT_BAR = 150;

/** `state="process"` draws thinking lines that animate themselves on the template clock (`useAiShimmer`, the same
 *  as InlineAiThinking): pass no `shimmer`; a number freezes them (`0` = the sheet gradient). The title wraps with
 *  German hyphenation: soft hyphens from `./hyphenate` (the render's market language, or `lang`). */
export function AiThinkingCard({ state, title, width = 280, badgeSrc, shimmer, lang, children }: {
  state: 'process' | 'result'; title: string; width?: number; badgeSrc?: string; shimmer?: number; lang?: string;
  children?: ReactNode;
}) {
  const language = copyLang(lang);
  const inner = Math.max(0, width - 2 * PADDING);
  const process = state === 'process';
  const body = children ?? (process ? (
    <AiTextLines width={inner} shimmer={shimmer} />
  ) : (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, width: inner }}>
      {[inner, inner, Math.min(RESULT_SHORT_BAR, inner)].map((w, i) => (
        <SkeletonBar key={i} width={w} tone="grey" />
      ))}
    </div>
  ));
  return (
    <div style={{
      position: 'relative', width, boxSizing: 'border-box', display: 'flex', flexDirection: 'column',
      alignItems: 'flex-start', gap: 12, padding: PADDING, borderRadius: RADIUS_CARD, backgroundColor: SURFACE_BASE,
      boxShadow: process ? IONOS_AI_GLOW : IONOS_FLOAT_SHADOW,
    }}>
      <SkeletonBar width={110} tone="grey" />
      <div lang={language} style={{
        fontFamily: FONT_FAMILY, fontWeight: 600, fontSize: 18, color: INK, letterSpacing: 0,
        maxWidth: '100%', display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: 2,
        overflow: 'hidden', textOverflow: 'ellipsis', hyphens: 'manual', overflowWrap: 'anywhere',
      }}>{hyphenate(title, language)}</div>
      <div style={{ width: inner, overflow: 'hidden' }}>{body}</div>
      {process ? <BadgeSlot src={badgeSrc} size={40} /> : null}
    </div>
  );
}
