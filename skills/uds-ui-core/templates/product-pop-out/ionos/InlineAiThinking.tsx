import { AI_THINKING_FROM, AiTextLines, BadgeSlot, DashedAiFrame, useAiThinking } from './parts';
import { AI_PALE_FILL, RADIUS_INLINE } from './tokens';

/** Sheet §inline-ai-thinking-block `770:9557` / §inline-ai-thinking-block-focused `770:9554`. */
const HEIGHT = 71;
/** The large-format board's KI-Bereich: 62 high (opt-in `compact`). */
export const INLINE_COMPACT_HEIGHT = 62;
/** Text lines inset: padding 16 / 14 plus the 1.5px stroke. */
const INSET_X = 17.5;
const INSET_Y = 15.5;

/** The breath's depth: the solid fill's opacity dips to 1 − 0.15 = 0.85 mid-breath (user ruling 2026-11-30: "subtle
 *  background transparent changes"). */
export const AI_FILL_BREATH = 0.15;

/** The block's solid light purple fill (`ionos/purple-100` #FAE7FE, Figma 770:9554 / 770:9557) as the bottom layer. */
const fill = (opacity: number) => ({
  position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, borderRadius: RADIUS_INLINE,
  backgroundColor: AI_PALE_FILL, opacity,
}) as const;

/** The fill, breathing on the thinking clock (`useAiThinking`, the inline beat): opacity 1 → 1 − `AI_FILL_BREATH` → 1,
 *  exactly 1 at rest. Only opacity animates: export-safe. */
export function AiFillBreath({ from = AI_THINKING_FROM.inline }: { from?: number }) {
  const { breath } = useAiThinking(from);
  return <div style={fill(1 - AI_FILL_BREATH * breath)} />;
}

/** The thinking lines write themselves on and the solid fill breathes, on the template clock (`useAiThinking`, the same
 *  helper as AiThinkingCard's process state; their beat starts at 25 %, once the rows have landed): pass no `shimmer`;
 *  a number freezes them (`0` = the sheet: full lines, the solid fill). The dashed #D746F5 frame never moves. */
export function InlineAiThinking({ focused, width = 260, badgeSrc, shimmer, compact = false }: {
  focused: boolean; width?: number; badgeSrc?: string; shimmer?: number; compact?: boolean;
}) {
  const height = compact ? INLINE_COMPACT_HEIGHT : HEIGHT;
  return (
    <div style={{
      position: 'relative', width, height, boxSizing: 'border-box', borderRadius: RADIUS_INLINE,
    }}>
      {shimmer === undefined ? <AiFillBreath from={AI_THINKING_FROM.inline} /> : <div style={fill(1)} />}
      <DashedAiFrame width={width} height={height} radius={RADIUS_INLINE} />
      <div style={{ position: 'absolute', left: INSET_X, top: INSET_Y }}>
        <AiTextLines width={Math.max(0, width - 2 * INSET_X)} shimmer={shimmer} from={AI_THINKING_FROM.inline} />
      </div>
      {focused ? <BadgeSlot src={badgeSrc} size={40} /> : null}
    </div>
  );
}
