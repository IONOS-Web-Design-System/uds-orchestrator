import { copyLang, hyphenate } from './hyphenate';
import { SkeletonBar } from './parts';
import { aiGradient, FONT_FAMILY, INK, SURFACE_SUBTLE, TEXT_INVERT } from './tokens';

/**
 * Sheet §chat-bubble `834:19622`: `self-chat-bubble` `770:9552` (the person's message) and `ai-chat-bubble` `770:9550`
 * (the AI's reply). Padding 12/16, radius 16 with the tail corner 4 (self: bottom left; ai: bottom right, so a reply
 * sits on the right), no stroke, no effect. Width hugs the text up to `maxWidth`.
 *
 * The AI bubble is AI-generated content, so it carries the AI gradient (spec §5.6a); it is never the one AI marker.
 * Its angle is the shared Figma gradient transform on the sheet's 190 × 43 bubble, atan2(0.629 / 190, 0.371 / 43) =
 * 20.99° (the box hugs its text, so the sheet's reference box is used, as `IllustrationButton` does).
 *
 * Text: Overpass 15, line height auto (19 px: Chromium's rounded ascent 13 + descent 6), self Regular text/base, ai
 * SemiBold white. A long message wraps with German hyphenation (soft hyphens from `./hyphenate`, the render's market
 * language, or `lang`) and clamps to 3 lines. As the AiThinkingCard title, the clamp does not clip: a box around it
 * reaches `HEADROOM` above line 1 (É rises 0.8 px over the 19 px line) and ends `TRIM` above line 3's end, so line 3's
 * descenders stay and the clamped line 4's accents do not show. Its margins cancel both.
 *
 * No `text` (omitted, empty or only whitespace): skeleton bars (the IONOS rule's labels: words the body does not give are
 * skeleton), Visual/Skeleton grey on the self bubble, white at 60 % on the AI gradient (an R8 choice, not in the sheet).
 */
const LINE = 19;
const LINES = 3;
const HEADROOM = 2;
const TRIM = 1;
const PAD_X = 16;
const AI_ANGLE = 20.99;
const BARS = [160, 110] as const;
const AI_BAR = 'rgba(255,255,255,0.6)';

const SPEC = {
  self: { fill: { backgroundColor: SURFACE_SUBTLE }, radius: '16px 16px 16px 4px', type: { fontWeight: 400, color: INK } },
  ai: { fill: { background: aiGradient(AI_ANGLE) }, radius: '16px 16px 4px 16px', type: { fontWeight: 600, color: TEXT_INVERT } },
} as const;

export function ChatBubble({ from, text, maxWidth = 260, lang }: {
  from: 'self' | 'ai'; text?: string; maxWidth?: number; lang?: string;
}) {
  const s = SPEC[from];
  const inner = Math.max(0, maxWidth - 2 * PAD_X);
  const bar = (w: number) => Math.max(0, Math.min(w, inner));
  const language = copyLang(lang);
  return (
    <div style={{
      width: 'fit-content', maxWidth, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 6,
      padding: `12px ${PAD_X}px`, borderRadius: s.radius, ...s.fill,
    }}>
      {!text?.trim() ? (
        BARS.map((w, i) => (from === 'self'
          ? <SkeletonBar key={i} width={bar(w)} tone="grey" />
          : <div key={i} style={{ width: bar(w), height: 8, borderRadius: 999, backgroundColor: AI_BAR, flexShrink: 0 }} />))
      ) : (
        <div style={{ minWidth: 0, overflow: 'hidden', paddingTop: HEADROOM, marginTop: -HEADROOM, marginBottom: TRIM }}>
          <div lang={language} style={{
            fontFamily: FONT_FAMILY, ...s.type, fontSize: 15, lineHeight: `${LINE}px`,
            letterSpacing: 0, display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: LINES,
            textOverflow: 'ellipsis', hyphens: 'manual', overflowWrap: 'anywhere', marginBottom: -TRIM,
          }}>{hyphenate(text, language)}</div>
        </div>
      )}
    </div>
  );
}
