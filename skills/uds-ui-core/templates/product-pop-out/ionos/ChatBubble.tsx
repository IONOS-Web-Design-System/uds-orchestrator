import { Easing, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { copyLang, hyphenate } from './hyphenate';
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
 * language, or `lang`) and clamps to 3 lines (or `lines`). As the AiThinkingCard title, the clamp does not clip: a box around it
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
  /** The stream's head, 0..1: 0 nothing of the reply shows, 1 all of it at full (`streamLines`, `streamBars`). */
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

/** R32: the dots hand over to the reply. They fade out over `fade` frames that END this many frames (2 at 30 fps) after
 *  the reply's first unit shows, so some of the bubble's content is visible on every frame. Before R32 they faded over
 *  the grow's first 6 frames and the gradient stood empty for 2–3 frames before the reply began. */
const HANDOFF = 2;

/**
 * The AI bubble at `frame` (`ionos/small-format-motion.md` §5's beats): before the thinking beat it is the compact dots
 * bubble, still; in the thinking beat (`start` → 45 %, `aiThinkingWindow`) its dots wave; in the result beat (45 % →
 * 60 %, `aiResultWindow`) the gradient grows from the dots box to the reply's box over `grow` frames (0.4 of the beat,
 * ≤ 12 at 30 fps) on the move curve, once it is past `GROWN` the reply streams to the beat's end, and the dots fade
 * (≤ 6 frames) into the reply's first frames (`HANDOFF`). From 60 % on, in the Hold and on a still, this is exactly
 * `CHAT_REPLY_REST`.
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
  const gone = Math.min(beat, lead + 1 + Math.round(HANDOFF * k)); // ≥ 1: the dots' last frame is after the beat's first
  const t = frame - b;
  return {
    pulse: THINKING.pulse,
    dots: interpolate(t, [Math.max(0, gone - fade), gone], [1, 0], clamp),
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

/** The reply's soft edge, a share of the text's width: the newest part of a line ramps from transparent to full over it
 *  (0.2 of a 228 px text: 46 px, about 6 graphemes). */
export const STREAM_EDGE = 0.2;

/**
 * The reply's line bands at stream head `stream` (0..1), one per line of the clamp (`lines`, default 3): each band's edge,
 * from 0 (nothing of its line shows) to `1 + STREAM_EDGE` (all of it), in shares of the text's width. One head sweeps
 * line 1, then 2, then 3 at constant speed, a line's soft edge still finishing as the next begins; a line the reply does
 * not have sweeps empty space. Task 9i R9: a reply clamped to fewer lines sweeps only those, over the whole beat.
 */
export function streamLines(stream: number, lines: number = LINES): number[] {
  const head = Math.min(1, Math.max(0, stream)) * (lines + STREAM_EDGE);
  const edge = (i: number) => Math.min(1 + STREAM_EDGE, Math.max(0, head - i));
  return Array.from({ length: lines }, (_, i) => edge(i));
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

/** `lines`: the clamp, 1..3 (Task 9i R9; `LINES` when the caller gives none). */
type Props = { text?: string; maxWidth: number; lang?: string; lines?: number };
/** A caller's `lines` held to 1..LINES; none: LINES (today's clamp). */
const clampLines = (lines: number | undefined) =>
  (lines === undefined || Number.isNaN(lines) ? LINES : Math.max(1, Math.min(LINES, Math.round(lines))));

/** The bars' height: 8 px pills. */
const BAR_H = 8;

/** The text box's styles (R8), in the order the sheet's markup has them; clamped to `lines` (Task 9i R9: 3 by default). */
const textStyle = (type: (typeof SPEC)['self' | 'ai']['type'], lines: number = LINES) => ({
  fontFamily: FONT_FAMILY, ...type, fontSize: 15, lineHeight: `${LINE}px`,
  letterSpacing: 0, display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: lines,
  textOverflow: 'ellipsis', hyphens: 'manual', overflowWrap: 'anywhere', marginBottom: -TRIM,
} as const);
/** The clip box around it (see the header: HEADROOM above line 1, TRIM above line 3's end). */
const CLIP = { minWidth: 0, overflow: 'hidden', paddingTop: HEADROOM, marginTop: -HEADROOM, marginBottom: TRIM } as const;

/**
 * Fiber identity (R32). agent-svc's SVG capture keys every element by its React fiber path (`type:(key ?? index)` per
 * level), interpolates each id's box and opacity between frames, and draws an id in the paint phase (in flow or
 * positioned) of its last frame. So below the root the live tree and the rest tree share no id: the Hold switch is a
 * clean cut, one set of elements ending and the other beginning on the same frame. Before, the rest's bar 1 (or the
 * reply's clip box) was `div:0`, the live gradient layer's id, and bar 2 `div:1`, the dots row's: over the last 1/30 s
 * before the Hold the delivered SVG shrank the gradient into bar 1 and faded the dots back in.
 */
const KEY = {
  rest: { bars: ['bar-0', 'bar-1'], reply: 'reply' },
  live: { bars: ['stream-bar-0', 'stream-bar-1'], reply: 'stream-reply', fill: 'fill', dots: 'dots' },
} as const;

/** The bubble exactly as the sheet draws it (R8): the rest, every still, and the self bubble always. */
function drawRest(from: 'self' | 'ai', { text, maxWidth, lang, lines }: Props) {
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
          ? <SkeletonBar key={KEY.rest.bars[i]} width={bar(w)} tone="grey" />
          : <div key={KEY.rest.bars[i]} style={{ width: bar(w), height: BAR_H, borderRadius: 999, backgroundColor: AI_BAR, flexShrink: 0 }} />))
      ) : (
        <div key={KEY.rest.reply} style={CLIP}>
          <div lang={language} style={textStyle(s.type, clampLines(lines))}>{hyphenate(text, language)}</div>
        </div>
      )}
    </div>
  );
}

/** The text's three bands, in the clip box's padding box: line 1 with the headroom above it, line 2, line 3 and below
 *  (the clip box ends at most HEADROOM + 3 · LINE − TRIM down). */
const BANDS = [
  { top: 0, height: HEADROOM + LINE },
  { top: HEADROOM + LINE, height: LINE },
  { top: HEADROOM + 2 * LINE, height: LINE + HEADROOM },
] as const;
/** A band's window is `1 + STREAM_EDGE` text widths wide; its right `STREAM_EDGE` ramps to transparent (the soft edge). */
const EDGE_MASK = `linear-gradient(to left, transparent 0%, #000 ${+((100 * STREAM_EDGE) / (1 + STREAM_EDGE)).toFixed(3)}%)`;
const cqw = (v: number) => `${+(v * 100).toFixed(4)}cqw`;
/** `calc` from the dots box's side `c` to the reply box's (100 %) at growth `g`. */
const grown = (c: number, g: number) => (g >= 1 ? '100%' : `calc(${c}px + (100% - ${c}px) * ${+g.toFixed(4)})`);

/**
 * The AI bubble mid-sequence. The box is the rest box, laid out at the reply's final size from the first frame, with no
 * fill of its own. Over it, in paint order: the gradient as a layer anchored at the tail corner whose `width` and
 * `height` grow from the dots box to 100 %, the dots row, then the content (positioned, so it paints over both).
 *
 * The reply (R32): the clip box and the text box are the rest's, the text box transparent, so the layout IS the rest's.
 * Over it a stage of the text's width (`container-type: inline-size`, so `100cqw` is exactly that width) holds three
 * band windows, one per line; each is a constant-size box (`1 + STREAM_EDGE` text widths, a fixed soft-edge mask) that
 * slides right with its line's edge (`streamLines`), and holds a copy of the whole text box (one text node, every
 * typographic style, width `100cqw`) counter-shifted so it stays exactly over the in-flow text: the same text at the
 * same width wraps and places every glyph exactly as the rest does. Before R32 the reply was a span per grapheme; each
 * inline item rounds its advance, so lines ran long, every glyph settled at the Hold switch (median 0.2 px, up to 1.5 px)
 * and some replies wrapped differently (a word moved in 28 of 2010 reply × width pairs; 3 changed height).
 *
 * The skeleton's bars stream as the text's lines would (`streamBars`) inside fixed full-width slots; a bar the head has
 * entered by less than its height is an 8 px dot at that share of its opacity, never a narrower sliver (R32). Only
 * width, height, left, opacity and the dots' translateY change; each band's mask and size are constant: export-safe.
 */
function drawLive({ text, maxWidth, lang, lines }: Props, st: ChatReplyState) {
  const s = SPEC.ai;
  const inner = Math.max(0, maxWidth - 2 * PAD_X);
  const bar = (w: number) => Math.max(0, Math.min(w, inner));
  const language = copyLang(lang);
  const boxW = Math.max(0, Math.min(CHAT_DOTS_BOX.width, maxWidth));
  const drawn = streamBars(BARS.map(bar), st.stream);
  const content = !text
    ? BARS.map((w, i) => (
      <div key={KEY.live.bars[i]} style={{ width: bar(w), height: BAR_H, flexShrink: 0, position: 'relative' }}>
        <div style={{
          width: drawn[i]! > 0 ? Math.min(bar(w), Math.max(BAR_H, drawn[i]!)) : 0, height: BAR_H, borderRadius: 999,
          backgroundColor: AI_BAR, opacity: Math.min(1, drawn[i]! / BAR_H),
        }} />
      </div>
    ))
    : [(() => {
      const copy = hyphenate(text, language);
      const n = clampLines(lines);
      const edges = streamLines(st.stream, n);
      return (
        <div key={KEY.live.reply} style={{ ...CLIP, position: 'relative' }}>
          <div lang={language} style={{ ...textStyle(s.type, n), color: 'transparent' }}>{copy}</div>
          <div style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, containerType: 'inline-size' }}>
            {BANDS.slice(0, n).map((b, i) => (
              <div key={i} style={{
                position: 'absolute', top: b.top, height: b.height, left: cqw(edges[i]! - 1 - STREAM_EDGE),
                width: cqw(1 + STREAM_EDGE), maskImage: EDGE_MASK, WebkitMaskImage: EDGE_MASK,
              }}>
                <div lang={language} style={{
                  ...textStyle(s.type, n), position: 'absolute', top: HEADROOM - b.top, left: cqw(1 + STREAM_EDGE - edges[i]!),
                  width: '100cqw',
                }}>{copy}</div>
              </div>
            ))}
          </div>
        </div>
      );
    })()];
  return (
    <div style={{
      width: 'fit-content', maxWidth, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 6,
      padding: `12px ${PAD_X}px`, borderRadius: s.radius, position: 'relative', ...s.align,
    }}>
      {[
        <div key={KEY.live.fill} style={{
          position: 'absolute', right: 0, bottom: 0, width: grown(boxW, st.grow), height: grown(CHAT_DOTS_BOX.height, st.grow),
          borderRadius: s.radius, ...s.fill,
        }} />,
        <div key={KEY.live.dots} style={{
          position: 'absolute', right: PAD_X, bottom: PAD_Y, width: DOTS_W, height: LINE, display: 'flex',
          alignItems: 'center', gap: DOT_GAP, opacity: st.dots,
        }}>
          {st.pulse.map((p, i) => (
            <div key={i} style={{
              width: DOT, height: DOT, borderRadius: 999, backgroundColor: TEXT_INVERT, flexShrink: 0,
              opacity: DOT_REST + (1 - DOT_REST) * p, transform: `translateY(${-DOT_LIFT * p}px)`,
            }} />
          ))}
        </div>,
        ...content,
      ]}
    </div>
  );
}

const drawAi = (props: Props, st: ChatReplyState) => (isRest(st) ? drawRest('ai', props) : drawLive(props, st));

/** The AI bubble on the template clock (`useChatReply`, its thinking beat from `start`): what an omitted `shimmer`
 *  renders. */
export function AnimatedChatBubble({ text, maxWidth = 260, lang, start, lines }: {
  text?: string; maxWidth?: number; lang?: string; start?: number; lines?: number;
}) {
  return drawAi({ text, maxWidth, lang, lines }, useChatReply(start));
}

/**
 * The chat bubble. `from="ai"` with no `shimmer` thinks and replies by itself on the template clock: its dots wave in
 * the thinking beat from `start` (a share of the clip, default `AI_THINKING_FROM.card` 15 %; moment in app 25 %), it grows
 * and streams the reply 45 % → 60 %, and rests from 60 %. A number freezes it (`chatReplyFrozen`): `0` = the sheet,
 * `1` = the thinking dots. The self bubble ignores both. `lines` (Task 9i R9): the clamp, 1..3 lines with an ellipsis
 * (default 3, today's): a bubble that must fit a card carries the whole text and clamps it, never a shortened copy.
 */
export function ChatBubble({ from, text, maxWidth = 260, lang, shimmer, start, lines }: {
  from: 'self' | 'ai'; text?: string; maxWidth?: number; lang?: string; shimmer?: number; start?: number; lines?: number;
}) {
  const reply = text?.trim() ? text : undefined;
  if (from === 'self') return drawRest('self', { text: reply, maxWidth, lang, lines });
  if (shimmer === undefined) return <AnimatedChatBubble text={reply} maxWidth={maxWidth} lang={lang} start={start} lines={lines} />;
  return drawAi({ text: reply, maxWidth, lang, lines }, chatReplyFrozen(shimmer));
}
