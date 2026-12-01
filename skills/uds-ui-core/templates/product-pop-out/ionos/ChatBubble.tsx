import { Easing, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { copyLang, hyphenate, SHY } from './hyphenate';
import { AI_THINKING_FROM, aiResultWindow, aiThinkingWindow, SkeletonBar } from './parts';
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
 *
 * R19 (user 2026-12-01): the AI bubble owns the AI's thinking and its reply. On the template clock it thinks (three
 * white dots waving on the gradient, a compact one-line bubble), grows to the reply's box, then streams the reply with a
 * soft trailing edge (`chatReplyAt`); from the Hold on, and on any still, it is exactly the bubble above. The self bubble
 * never moves.
 */
const LINE = 19;
const LINES = 3;
const HEADROOM = 2;
const TRIM = 1;
const PAD_X = 16;
const PAD_Y = 12;
const AI_ANGLE = 20.99;
const BARS = [160, 110] as const;
const AI_BAR = 'rgba(255,255,255,0.6)';

/**
 * `align` (R19c): the bubble places itself, as the sheet and board 765:6210 do by the tail corners: the reply hugs the
 * right of whatever holds it, the visitor's message the left. An auto margin on a `fit-content` box does that in a block,
 * a flex row (even with `justifyContent`), a flex column and a grid parent alike, so a composition's wrapper (r25: a row
 * `div` around the reply, which hid its `from` from AppWindow's chat stack) cannot move it; a shrink-wrapped parent
 * leaves it where the parent is.
 */
const SPEC = {
  self: {
    fill: { backgroundColor: SURFACE_SUBTLE }, radius: '16px 16px 16px 4px', type: { fontWeight: 400, color: INK },
    align: { marginRight: 'auto' },
  },
  ai: {
    fill: { background: aiGradient(AI_ANGLE) }, radius: '16px 16px 4px 16px', type: { fontWeight: 600, color: TEXT_INVERT },
    align: { marginLeft: 'auto' },
  },
} as const;

// ------------------------------------------------------------------------------------------------ the thinking dots

/** Three white dots (the AI text colour), sized from the 15 px type: 6 px, 5 px apart. */
const DOT = 6;
const DOT_GAP = 5;
const DOTS_W = 3 * DOT + 2 * DOT_GAP;
/** A dot between crests is white at this opacity; at its crest it is opaque and lifted `DOT_LIFT` px. */
const DOT_REST = 0.5;
const DOT_LIFT = 2;
/** The compact thinking bubble: the dots row in the sheet's padding, one 19 px line high (a one-line bubble's 43). */
export const CHAT_DOTS_BOX = { width: DOTS_W + 2 * PAD_X, height: LINE + 2 * PAD_Y } as const;
/** In each wave cycle dot j crests over [j·STAGGER, j·STAGGER + PULSE] of it, so the wave ends inside its cycle. */
const STAGGER = 0.15;
const PULSE = 0.5;

/** Wave cycles in a thinking beat of `L` frames: whole cycles of 2/3 s to 4/3 s (20 frames at 30 fps), one as short as
 *  0.4 s; none in a shorter beat (the dots stay still). In seconds, so any frame rate waves alike. */
export function chatDotsCycles(L: number, fps: number): number {
  const k = fps / 30;
  if (L < 12 * k) return 0;
  return Math.max(1, Math.floor(L / (20 * k)));
}

// ------------------------------------------------------------------------------------------------ the sequence

/** The AI bubble at one moment. */
export type ChatReplyState = {
  /** Each dot's crest, 0..1 (0: level, at `DOT_REST`; 1: lifted, opaque). */
  pulse: readonly [number, number, number];
  /** The dots row's opacity: 1 while thinking, 0 once the bubble has grown. */
  dots: number;
  /** The gradient's growth from the dots box to the reply's box, 0..1 (the move curve). */
  grow: number;
  /** The stream's head, 0..1: 0 nothing of the reply shows, 1 all of it at full (`streamOpacity`). */
  stream: number;
};
/** Exactly the sheet (`ai-chat-bubble` 770:9550): the whole reply, the full gradient, no dots. */
export const CHAT_REPLY_REST: ChatReplyState = { pulse: [0, 0, 0], dots: 0, grow: 1, stream: 1 };
const THINKING: ChatReplyState = { pulse: [0, 0, 0], dots: 1, grow: 0, stream: 0 };
const isRest = (s: ChatReplyState) => s.grow >= 1 && s.stream >= 1 && s.dots <= 0;
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
/** The growth's curve: the move curve (`shared/motion-choreography.md`). On the entrance curve the 9-frame grow of a
 *  5 s clip covered 53 % of the way in its first frame (a pop); on this one no frame moves more than 20 %. */
const GROW = Easing.bezier(0.45, 0, 0.55, 1);
/** The reply streams only into a bubble grown past this share: its left edge is then ≤ 3 % of the way from the box's
 *  (6 px on a 260 px bubble), inside the 16 px padding, so no letter shows outside the gradient (at 90 % the first
 *  letter of a 240 px reply did). */
const GROWN = 0.97;

/** The dots' crests at `frame` in the thinking beat [a, b]: a staggered wave in whole cycles, exactly 0 outside it. */
function pulseAt(frame: number, a: number, b: number, fps: number): ChatReplyState['pulse'] {
  const cycles = chatDotsCycles(b - a, fps);
  if (!cycles || frame <= a || frame >= b) return THINKING.pulse;
  const phase = ((cycles * (frame - a)) / (b - a)) % 1;
  const crest = (j: number) => {
    const p = (phase - j * STAGGER) / PULSE;
    return p > 0 && p < 1 ? Math.sin(Math.PI * p) ** 2 : 0;
  };
  return [crest(0), crest(1), crest(2)];
}

/**
 * The AI bubble at `frame` (`ionos/small-format-motion.md` §5's beats): before the thinking beat it is the compact dots
 * bubble, still; in the thinking beat (`start` → 45 %, `aiThinkingWindow`) its dots wave; in the result beat (45 % →
 * 60 %, `aiResultWindow`) the gradient grows from the dots box to the reply's box over `grow` frames (0.4 of the beat,
 * ≤ 12 at 30 fps) on the move curve while the dots fade (≤ 6 frames), and once it is past `GROWN` the reply streams
 * to the beat's end. From 60 % on, in the Hold and on a still, this is exactly `CHAT_REPLY_REST`.
 */
export function chatReplyAt(frame: number, durationInFrames: number, fps: number, start: number = AI_THINKING_FROM.card): ChatReplyState {
  const [a, b] = aiThinkingWindow(durationInFrames, fps, start);
  const [, h] = aiResultWindow(durationInFrames, fps);
  if (frame >= h) return CHAT_REPLY_REST;
  if (frame <= b) return { ...THINKING, pulse: pulseAt(frame, a, b, fps) };
  const k = fps / 30;
  const beat = h - b;
  const grow = Math.max(1, Math.min(Math.round(12 * k), Math.round(0.4 * beat)));
  const fade = Math.max(1, Math.min(Math.round(6 * k), grow));
  let lead = 0; // the stream's first frame: from the next one on the bubble is past GROWN
  while (lead < beat - 1 && GROW(Math.min(1, (lead + 1) / grow)) <= GROWN) lead++;
  const t = frame - b;
  return {
    pulse: THINKING.pulse,
    dots: interpolate(t, [0, fade], [1, 0], clamp),
    grow: interpolate(t, [0, grow], [0, 1], { easing: GROW, ...clamp }),
    stream: interpolate(t, [lead, beat], [0, 1], clamp),
  };
}

/** The result beat a frozen bubble reads: a 5 s clip at 30 fps (68 → 90). */
const FROZEN = { durationInFrames: 150, fps: 30 } as const;

/** A frozen AI bubble (the `shimmer` number): `t` is how far it is from rest along the dots → grow → stream sequence,
 *  0 = the reply at rest (the sheet), 1 = the still thinking dots, in between that share of the result beat. A frozen
 *  bubble never waves. */
export function chatReplyFrozen(t: number): ChatReplyState {
  const [b, h] = aiResultWindow(FROZEN.durationInFrames, FROZEN.fps);
  const u = 1 - Math.min(1, Math.max(0, t));
  return chatReplyAt(b + u * (h - b), FROZEN.durationInFrames, FROZEN.fps);
}

/** `chatReplyAt` on the composition's own frame and duration. Frame-driven only (no CSS animation): export-safe. */
export function useChatReply(start: number = AI_THINKING_FROM.card): ChatReplyState {
  const frame = useCurrentFrame();
  const { durationInFrames, fps } = useVideoConfig();
  return chatReplyAt(frame, durationInFrames, fps, start);
}

// ------------------------------------------------------------------------------------------------ the stream

/** The soft trailing edge: the head's newest units ramp from transparent to full over this many graphemes. */
export const STREAM_EDGE = 8;

const graphemes: (s: string) => string[] = (() => {
  const Seg = (Intl as { Segmenter?: typeof Intl.Segmenter }).Segmenter;
  if (!Seg) return (s: string) => [...s];
  const seg = new Seg(undefined, { granularity: 'grapheme' });
  return (s: string) => Array.from(seg.segment(s), (x) => x.segment);
})();

/** The streamed units of `text`: its graphemes, each carrying the whitespace, soft hyphen or mark after it, so a soft
 *  hyphen (and the hyphen Chromium draws at a break there) reveals with the letter before it. Joined, they are `text`. */
export function streamUnits(text: string): string[] {
  const out: string[] = [];
  for (const g of graphemes(text)) {
    if (out.length && (g === SHY || /^[\s\p{M}]+$/u.test(g))) out[out.length - 1] += g;
    else out.push(g);
  }
  return out;
}

/** Unit `i` of `n` at stream head `stream` (0..1): units behind the head's edge are full, the `STREAM_EDGE` newest
 *  ramp 0 → 1 left → right, the rest are transparent. 0 shows nothing, 1 everything. */
export function streamOpacity(i: number, n: number, stream: number): number {
  const head = stream * (n - 1 + STREAM_EDGE);
  return Math.min(1, Math.max(0, (head - i) / STREAM_EDGE));
}

/**
 * The skeleton reply's bars at stream head `stream` (0..1), each its drawn width in px: they stream as two lines of text
 * do, the one head sweeping bar 1 then bar 2 in reading order at constant speed, over the bars' summed length, so each
 * is whole when the head passes its end and both at 1. R19b: the entrance curve squeezed into the stream (as
 * `AiTextLines` writes on over a whole beat) drew bar 1 at half its width in one frame and bar 2 at 40 %.
 */
export function streamBars(widths: readonly number[], stream: number): number[] {
  let head = Math.min(1, Math.max(0, stream)) * widths.reduce((a, w) => a + w, 0);
  return widths.map((w) => {
    const drawn = Math.min(w, head);
    head -= drawn;
    return drawn;
  });
}

// ------------------------------------------------------------------------------------------------ drawing

type Props = { text?: string; maxWidth: number; lang?: string };

/** The text box's own colour while it streams: white at the stream's last unit's opacity. Only the ellipsis of a reply
 *  clamped at 3 lines paints in it (Chromium draws the clamp's "…" in the block's colour, outside every span), so it
 *  arrives with the tail instead of showing from the first frame over the dots; every unit carries its own white. */
const clampInk = (tail: number) => `rgba(255,255,255,${+tail.toFixed(3)})`;

/** `calc` from the dots box's side `c` to the reply box's (100 %) at growth `g`. */
const grown = (c: number, g: number) => (g >= 1 ? '100%' : `calc(${c}px + (100% - ${c}px) * ${+g.toFixed(4)})`);

/** The bubble exactly as the sheet draws it (R8): the rest, every still, and the self bubble always. */
function drawRest(from: 'self' | 'ai', { text, maxWidth, lang }: Props) {
  const s = SPEC[from];
  const inner = Math.max(0, maxWidth - 2 * PAD_X);
  const bar = (w: number) => Math.max(0, Math.min(w, inner));
  const language = copyLang(lang);
  return (
    <div style={{
      width: 'fit-content', maxWidth, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 6,
      padding: `12px ${PAD_X}px`, borderRadius: s.radius, ...s.fill, ...s.align,
    }}>
      {!text ? (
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

/**
 * The AI bubble mid-sequence. The box is the rest box, laid out at the reply's final size from the first frame (the
 * whole text at its final wrap, the unrevealed part transparent), so no line reflows and nothing re-measures; it has
 * no fill of its own. Over it, in paint order: the gradient as a layer anchored at the tail corner whose `width` and
 * `height` grow from the dots box to 100 %, the dots row, then the content (positioned, so it paints over both). Each
 * streamed unit is a span styled only with paint (white, its opacity); the text box keeps every rest property but its
 * own colour (`clampInk`). The skeleton's bars stream as the text's lines would (`streamBars`) inside fixed full-width
 * slots. Only width, height, opacity, colour alpha and the dots' translateY change: export-safe.
 */
function drawLive({ text, maxWidth, lang }: Props, st: ChatReplyState) {
  const s = SPEC.ai;
  const inner = Math.max(0, maxWidth - 2 * PAD_X);
  const bar = (w: number) => Math.max(0, Math.min(w, inner));
  const language = copyLang(lang);
  const boxW = Math.max(0, Math.min(CHAT_DOTS_BOX.width, maxWidth));
  const units = text ? streamUnits(hyphenate(text, language)) : [];
  const drawn = streamBars(BARS.map(bar), st.stream);
  return (
    <div style={{
      width: 'fit-content', maxWidth, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 6,
      padding: `12px ${PAD_X}px`, borderRadius: s.radius, position: 'relative', ...s.align,
    }}>
      <div style={{
        position: 'absolute', right: 0, bottom: 0, width: grown(boxW, st.grow), height: grown(CHAT_DOTS_BOX.height, st.grow),
        borderRadius: s.radius, ...s.fill,
      }} />
      <div style={{
        position: 'absolute', right: PAD_X, bottom: PAD_Y, width: DOTS_W, height: LINE, display: 'flex',
        alignItems: 'center', gap: DOT_GAP, opacity: st.dots,
      }}>
        {st.pulse.map((p, i) => (
          <div key={i} style={{
            width: DOT, height: DOT, borderRadius: 999, backgroundColor: TEXT_INVERT, flexShrink: 0,
            opacity: DOT_REST + (1 - DOT_REST) * p, transform: `translateY(${-DOT_LIFT * p}px)`,
          }} />
        ))}
      </div>
      {!text ? (
        BARS.map((w, i) => (
          <div key={i} style={{ width: bar(w), height: 8, flexShrink: 0, position: 'relative' }}>
            <div style={{ width: drawn[i]!, height: 8, borderRadius: 999, backgroundColor: AI_BAR }} />
          </div>
        ))
      ) : (
        <div style={{
          minWidth: 0, overflow: 'hidden', paddingTop: HEADROOM, marginTop: -HEADROOM, marginBottom: TRIM, position: 'relative',
        }}>
          <div lang={language} style={{
            fontFamily: FONT_FAMILY, ...s.type, fontSize: 15, lineHeight: `${LINE}px`,
            letterSpacing: 0, display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: LINES,
            textOverflow: 'ellipsis', hyphens: 'manual', overflowWrap: 'anywhere', marginBottom: -TRIM,
            color: clampInk(streamOpacity(units.length - 1, units.length, st.stream)),
          }}>
            {units.map((u, i) => (
              <span key={i} style={{ color: s.type.color, opacity: streamOpacity(i, units.length, st.stream) }}>{u}</span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

const drawAi = (props: Props, st: ChatReplyState) => (isRest(st) ? drawRest('ai', props) : drawLive(props, st));

/** The AI bubble on the template clock (`useChatReply`, its thinking beat from `start`): what an omitted `shimmer`
 *  renders. */
export function AnimatedChatBubble({ text, maxWidth = 260, lang, start }: {
  text?: string; maxWidth?: number; lang?: string; start?: number;
}) {
  return drawAi({ text, maxWidth, lang }, useChatReply(start));
}

/**
 * The chat bubble. `from="ai"` with no `shimmer` thinks and replies by itself on the template clock: its dots wave in
 * the thinking beat from `start` (a share of the clip, default `AI_THINKING_FROM.card` 15 %; moment in app 25 %), it grows
 * and streams the reply 45 % → 60 %, and rests from 60 %. A number freezes it (`chatReplyFrozen`): `0` = the sheet,
 * `1` = the thinking dots. The self bubble ignores both.
 */
export function ChatBubble({ from, text, maxWidth = 260, lang, shimmer, start }: {
  from: 'self' | 'ai'; text?: string; maxWidth?: number; lang?: string; shimmer?: number; start?: number;
}) {
  const reply = text?.trim() ? text : undefined;
  if (from === 'self') return drawRest('self', { text: reply, maxWidth, lang });
  if (shimmer === undefined) return <AnimatedChatBubble text={reply} maxWidth={maxWidth} lang={lang} start={start} />;
  return drawAi({ text: reply, maxWidth, lang }, chatReplyFrozen(shimmer));
}
