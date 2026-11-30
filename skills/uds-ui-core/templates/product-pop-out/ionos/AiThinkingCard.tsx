import { Children, isValidElement, type ReactNode } from 'react';
import { copyLang, hyphenate } from './hyphenate';
import { AI_THINKING_FROM, AiTextLines, AnimatedAiTextLines, BadgeSlot, SkeletonBar, useAiThinking } from './parts';
import {
  FONT_FAMILY, INK, IONOS_AI_GLOW, IONOS_FLOAT_SHADOW, RADIUS_CARD, SURFACE_BASE,
} from './tokens';

/** Sheet §ai-thinking-process-standalone `770:9525` / §ai-thinking-result-standalone `770:9531`. */
const PADDING = 20;
/** Third bar of the result card's grey lines: fixed 150 (capped at the content width). */
const RESULT_SHORT_BAR = 150;
/** The title's line: Overpass 18 at Figma's line height auto, 23 px (770:9525: the card is 135 tall, not 139). */
const TITLE_LINE = 23;
/**
 * Chromium sets Overpass 18 with ascent 16 + descent 7 = 23, so the 23 px line has no leading and German capitals'
 * accents rise above it (É 16.58, Ä 16.34 px over the baseline). The clamp therefore does not clip: a box around it
 * does, reaching `TITLE_HEADROOM` above line 1 and ending `TITLE_TRIM` above line 2's end. Line 2's descenders end
 * ≥ 2.6 px above that, and the clamped line 3's accents (0.58 px over its top) stay below it. Margins cancel both, so
 * the title takes exactly its lines.
 */
const TITLE_HEADROOM = 2;
const TITLE_TRIM = 1;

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

/** How deep `showsThinkingLines` looks into `children`: codegen nests the lines in a cross-fade wrapper or two. */
const THINKING_SEARCH_DEPTH = 6;

/** Whether an `AiTextLines` (or its animated variant) sits anywhere in `node`'s element tree, to a depth limit. */
function holdsThinkingLines(node: ReactNode, depth: number): boolean {
  if (depth < 0) return false;
  return Children.toArray(node).some((child) => {
    if (!isValidElement(child)) return false;
    if (child.type === AiTextLines || child.type === AnimatedAiTextLines) return true;
    return holdsThinkingLines((child.props as { children?: ReactNode }).children, depth - 1);
  });
}

/** `state="process"` is the AI thinking card: its lines write themselves on and its AI glow breathes, both on the
 *  template clock (`useAiThinking`, the same as InlineAiThinking): pass no `shimmer`; a number freezes it (`0` = the
 *  sheet: full lines, the still glow). Only a card showing thinking lines breathes: its own (no `children`) or an `AiTextLines`
 *  anywhere in its `children` (codegen's cross-fade wrapper, a depth-limited search): a card holding a control (an AI interaction, 765:5805) or a result stack keeps the sheet glow still. The title wraps
 *  with German hyphenation: soft hyphens from `./hyphenate` (the render's market language, or `lang`). */
export function AiThinkingCard({ state, title, width = 280, badgeSrc, shimmer, lang, children }: {
  state: 'process' | 'result'; title: string; width?: number; badgeSrc?: string; shimmer?: number; lang?: string;
  children?: ReactNode;
}) {
  const language = copyLang(lang);
  const inner = Math.max(0, width - 2 * PADDING);
  const process = state === 'process';
  /** The card shows thinking lines, its own or an `AiTextLines` among its children: the only state in which its glow
   *  breathes. */
  const thinking = process && (children == null || holdsThinkingLines(children, THINKING_SEARCH_DEPTH));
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
      <div style={{
        maxWidth: '100%', overflow: 'hidden', paddingTop: TITLE_HEADROOM, marginTop: -TITLE_HEADROOM,
        marginBottom: TITLE_TRIM,
      }}>
        <div lang={language} style={{
          fontFamily: FONT_FAMILY, fontWeight: 600, fontSize: 18, lineHeight: `${TITLE_LINE}px`, color: INK,
          letterSpacing: 0, maxWidth: '100%', display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: 2,
          textOverflow: 'ellipsis', hyphens: 'manual', overflowWrap: 'anywhere', marginBottom: -TITLE_TRIM,
        }}>{hyphenate(title, language)}</div>
      </div>
      <div style={{ width: inner, overflow: 'hidden' }}>{body}</div>
      {/* Absolute, after the in-flow content and before the badge: its glow paints outside the card, under the badge. */}
      {thinking && shimmer === undefined ? <AiGlowBreath /> : null}
      {process ? <BadgeSlot src={badgeSrc} size={40} /> : null}
    </div>
  );
}
