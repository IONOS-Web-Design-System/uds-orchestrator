import { AI_THINKING_FROM, AiTextLines, BadgeSlot, DashedAiFrame } from './parts';
import { AI_PALE_FILL, RADIUS_INLINE } from './tokens';

/** Sheet §inline-ai-thinking-block `770:9557` / §inline-ai-thinking-block-focused `770:9554`. */
const HEIGHT = 71;
/** Text lines inset: padding 16 / 14 plus the 1.5px stroke. */
const INSET_X = 17.5;
const INSET_Y = 15.5;

/** The thinking lines animate themselves on the template clock (`useAiShimmer`, the same helper as AiThinkingCard's
 *  process state; their beat starts at 25 %, once the rows have landed): pass no `shimmer`; a number freezes them
 *  (`0` = the sheet gradient). */
export function InlineAiThinking({ focused, width = 260, badgeSrc, shimmer }: {
  focused: boolean; width?: number; badgeSrc?: string; shimmer?: number;
}) {
  return (
    <div style={{
      position: 'relative', width, height: HEIGHT, boxSizing: 'border-box', borderRadius: RADIUS_INLINE,
      backgroundColor: AI_PALE_FILL,
    }}>
      <DashedAiFrame width={width} height={HEIGHT} radius={RADIUS_INLINE} />
      <div style={{ position: 'absolute', left: INSET_X, top: INSET_Y }}>
        <AiTextLines width={Math.max(0, width - 2 * INSET_X)} shimmer={shimmer} from={AI_THINKING_FROM.inline} />
      </div>
      {focused ? <BadgeSlot src={badgeSrc} size={40} /> : null}
    </div>
  );
}
