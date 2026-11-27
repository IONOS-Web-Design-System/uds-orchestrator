---
small: true
motion: [animation]
styles: [plain, opaque-embed]
---

# IONOS small-format motion — one moment per layout

## 1. When it applies

Animated IONOS canvases with both sides ≤ 512px, in place of `shared/small-format-motion.md`.
The picture is `small-format.md`: its layouts, pieces, 432 box and ×1.3 wrappers; the Hold is
its still (result in place, marker landed, cursor at its press position). Curves, the cursor
click (its ring: section 2) and export-safe properties: `shared/motion-choreography.md`; its
section 1 beats and `T` give way to section 5 below.
The AI CTA, PromptWindow and text-generation templates are for larger canvases, never here.

## 2. Principles (`shared/motion-choreography.md` sections 1–3, for small canvases)

- ONE moment per layout (section 5 below); only its non-text layers overshoot (the pop curve), with at most one soft press ring (opacity ≤ 0.55 → 0, white; #001B41 on a transparent or light canvas). Everything else enters once on the entrance curve, staggered 5–8 frames, drift ≤ 6 px; after the moment nothing pops, and nothing recoils.
- Text never moves: a text-bearing piece (card, pill, button, ai-tile, the hub's word) never overshoots; its entrance ends at exactly scale 1, then it holds still (only the button's `press` moves it). The canvas stays quiet: no background device.
- Frame-driven only (`useCurrentFrame`, clamped `interpolate`, a snapped `spring`), never CSS animation; never animate `boxShadow` or `filter`: the AI glow arrives with its piece's opacity.

## 3. Template motion props

| Prop | On | Driven by the frame |
|---|---|---|
| `shimmer` 0..1 | `AiThinkingCard`, `InlineAiThinking`, `AiTextLines` | whole cycles over its beat (each ≥ 24 frames), 0 outside it |
| `press` 0..1 | `IllustrationButton` | 0 → 1 (3–4 frames) → 0 (6–8) on the cursor's press |
| `children` | `AiThinkingCard` | an AI result: the thinking lines turn into it (section 5 below) |
| `state` | `AiThinkingCard` | never: AI `"process"`, non-AI `"result"` for the whole clip; `"result"` drops the AI glow |

Every other prop is fixed for the whole clip: the button keeps its verb (no spinner, no check).
Move, fade or pop a piece only through a wrapping `div` (for the button and the ai-tile, a `div`
inside the ×1.3 one, `transformOrigin: 'center'`), never through its props.

```tsx
// key moment (interaction); the other layouts' shares: section 5 below
const T = { act: Math.round(D * 0.15), press: Math.round(D * 0.4), moment: Math.round(D * 0.45), hold: Math.round(D * 0.6) };
const shimmer = (a: number, b: number, n = 1) =>
  0.5 - 0.5 * Math.cos(2 * Math.PI * interpolate(frame, [a, b], [0, n], clamp));
const travel = interpolate(frame, [T.press - 18, T.press], [0, 1], { easing: Easing.bezier(0.45, 0, 0.55, 1), ...clamp });
const press = interpolate(frame, [T.press, T.press + 3, T.press + 10], [0, 1, 0], clamp);
const pop = interpolate(frame, [T.moment, T.moment + 15], [0, 1], { easing: Easing.bezier(0.34, 1.56, 0.64, 1), ...clamp });
```

## 4. The cursor (IONOS keeps it)

`cursor.png` at its listed size, ×1.3 from its tip (`transformOrigin: 'top left'`), on the box.
It enters ~60 px below-right of its press point, inside the 8% margin, fading in as it travels
12–24 frames on the move curve, ending at `T.press`, and presses on the button's `press` frames:
its parent `scale(1.3 * p)`, p 1 → 0.92 → 1. It never leaves: through the Hold its tip rests just
right of and below the control's centre, as in the still.

## 5. Beats per layout

Shares of the duration `D`; each beat's start frame is a constant in `T`.

| Layout | Beats | The moment |
|---|---|---|
| **Key moment, interaction** (765:5805) | context, then focus 0–15%; the cursor's travel ends at `T.press` 40%, presses 40–45%; first result 45–60%; hold | the press and its FIRST result popping where it lands (an appointment in the calendar card); further results fade in 5–8 frames apart, no pop; (AI) the ai-badge lands on the card |
| **Key moment, result** (765:5806) | context, then the card 0–15%; its thinking lines `shimmer` 15–45%; the result 45–60%; hold | the thinking lines fade out (≤ 6 frames) as the result's lines grow in one after another (each bar in a `div` whose `width` grows, overflow hidden; entrance curve); (AI) the ai-badge lands on the card |
| **Floating pieces** (765:5807) | pills fade in top first 0–30%, the button with the last; the cursor's travel ends at `T.press` 45%, presses 45–50%; ai-badge 50–60%; hold | the press, then the ai-badge pops on the top pill's corner |
| **Moment in app** (770:9378) | the window 0–10%, its rows staggered to 25%; `InlineAiThinking` `shimmer` 25–45%; ai-tile 45–60%; hold | the ai-tile enters over the window's edge: scale 0.85 → 1 with opacity on one entrance progress, no overshoot (it carries text) |
| **Icon story** (765:5803) | a hybrid's photo card 0–15%; hub 15–25% (AI: ai-badge 25–30%); connectors draw 30–50%; discs fade in staggered 35–60%; hold | the hub disc pops; its word or glyph, a sibling layer above it, fades in once the disc has landed; then (AI) the ai-badge lands on its rim |

- An AI result keeps one `children` stack, its height reserved by a grid cell holding both
  layers: `AiTextLines` (`./uds/ionos/parts`, `width` = card width − 40, `shimmer`) and the
  result, cross-faded by opacity on their parent `div`s. The glow never changes.
- The ai-badge (the Brand element if listed, else `small-format.md`'s disc) lands in its layout's
  moment (pop curve, scale 0 → 1). On the top pill or the hub's rim: its own `<Img>` in a wrapper
  that pops. On a card: no `badgeSrc`; the card sits in a wrapper of its width (`position:
  'relative'`) and, after it, a `div` (`position: 'absolute', top: 0, right: 0`, `transform:
  scale(pop)`) holds `<BadgeSlot src={staticFile('ai-badge-m-aus.png')} size={40} />`
  (`./uds/ionos/parts`): same badge, same place: the Hold is the still.
- A connector is a `div` from the hub's centre, rotated to its disc (`transformOrigin:
  '0 50%'`), behind the hub; its `width` grows 0 → its length on the move curve, and its disc
  fades in as it arrives.
- An AI button (`concept="ai"`, when the sentence makes it the moment) takes the same press (no
  ai-badge then); it has no pulse or loading state.
- Non-AI: the same beats without a marker; floating pieces end on the press.
- Hold: from 60% to the end, ≥ 1 s, all still (no shimmer). When 40% of `D` is under 1 s,
  compress the beats into `D − 1 s`.
- A hybrid's photo card settles first (0–15%), then holds still (no push-in).

## 6. Anti-patterns

- `KitButton` (also `concept="ai"`), extra sparkle icons, a `PromptWindow`, typing, a loading flow.
- A second moment: a pop, ring, glow or marker after the moment; a background device.
- The cursor leaving, a second cursor, or a hand-drawn pointer.
- `state` changing mid-clip; a glow or shadow that animates; CSS `animation` or `transition`.
