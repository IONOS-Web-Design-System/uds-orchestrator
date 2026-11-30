import type { ReactNode } from 'react';
import { copyLang, hyphenate } from './hyphenate';
import { AI_THINKING_FROM, AiTextLines, BadgeSlot, SkeletonBar, useAiThinking } from './parts';
import {
  FONT_FAMILY, INK, IONOS_AI_GLOW, IONOS_FLOAT_SHADOW, RADIUS_CARD, SURFACE_BASE,
} from './tokens';

/** Sheet §ai-thinking-process-standalone `770:9525` / §ai-thinking-result-standalone `770:9531`. */
const PADDING = 20;
/** Third bar of the result card's grey lines: fixed 150 (capped at the content width). */
const RESULT_SHORT_BAR = 150;

/** The breath's peak: the extra glow layer's opacity mid-breath. A second copy of the sheet glow at 0.35 over it lifts
 *  the glow's alpha by ~17 % where the sheet glow is half opaque (1 − (1 − g)(1 − 0.35·g) at g = 0.5 is 0.59), and
 *  relatively more in its faint outer reach: subtle, and never below the sheet. */
export const AI_GLOW_BREATH = 0.35;

/**
 * The process card's breathing glow (user ruling 2026-11-30): a layer the size of the card carrying a second copy of
 * the sheet glow, its opacity `AI_GLOW_BREATH × breath` on the thinking clock (`useAiThinking`, the card's beat). Only
 * opacity animates, so the vector export keeps it (`shared/motion-choreography.md` §3: never an animated boxShadow);
 * the card's own glow stays the sheet's, and at rest the layer is invisible.
 */
export function AiGlowBreath({ from = AI_THINKING_FROM.card }: { from?: number }) {
  const { breath } = useAiThinking(from);
  return (
    <div style={{
      position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, borderRadius: RADIUS_CARD,
      boxShadow: IONOS_AI_GLOW, pointerEvents: 'none', opacity: AI_GLOW_BREATH * breath,
    }} />
  );
}

/** `state="process"` is the AI thinking card: its lines write themselves on and its AI glow breathes, both on the
 *  template clock (`useAiThinking`, the same as InlineAiThinking): pass no `shimmer`; a number freezes it (`0` = the
 *  sheet: full lines, the still glow). Only a card showing its own thinking lines breathes (no `children`, R5 ruling):
 *  a card holding a control (an AI interaction, 765:5805) or a result stack keeps the sheet glow still. The title wraps
 *  with German hyphenation: soft hyphens from `./hyphenate` (the render's market language, or `lang`). */
export function AiThinkingCard({ state, title, width = 280, badgeSrc, shimmer, lang, children }: {
  state: 'process' | 'result'; title: string; width?: number; badgeSrc?: string; shimmer?: number; lang?: string;
  children?: ReactNode;
}) {
  const language = copyLang(lang);
  const inner = Math.max(0, width - 2 * PADDING);
  const process = state === 'process';
  /** The card shows its own thinking lines: the only state in which its glow breathes. */
  const thinking = process && children == null;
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
      {/* Absolute, after the in-flow content and before the badge: its glow paints outside the card, under the badge. */}
      {thinking && shimmer === undefined ? <AiGlowBreath /> : null}
      {process ? <BadgeSlot src={badgeSrc} size={40} /> : null}
    </div>
  );
}
