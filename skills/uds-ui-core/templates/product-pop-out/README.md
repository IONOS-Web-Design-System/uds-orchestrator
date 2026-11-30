# PromptWindow

The measured Figma prompt window — the template for a FLOATING AI prompt window: the
`corporate_stage` product-pop-out highlight (from the contract rect) or any floating AI window, always
absolute and a direct child of the root, never inside an interface (a prompt inside an interface is
a drawn field + an AI button). Brands: `ionos`, `strato`.

**STRATO is its own design** (`promptWindow.strato.tsx`, Figma 587:6893 / 587:6992): a
hard-light AI-gradient glow (40 % strength) behind 70 % white glass (both from `STRATO_AI_MATERIAL`, the Subtle level), a plus-lighter text glow, Poppins `#29294D`.
`prompt-full` = AI badge + uppercase `label` + prompt (≤ 3 lines); `prompt-simple` = pill with the
prompt (≤ 2 lines) and a round AI button. STRATO adds the optional motion props `glow`, `caret`,
`pulse` and `glowAngleDeg` (see `rules/strato/prompt-window.md`); `actions` and
`sendGlyph` do not apply. Its wrapper deliberately carries no z-index so the glow blends with the
canvas; only the glass card stacks at 100.
`agent-svc` copies this directory into every render workspace as `src/uds/`, where it is
**protected** from codegen overwrite (`agent-svc/src/storage.ts`, `PROTECTED_PREFIXES`).

Geometry is closed; content is open; placement is external. There is no `height`, no
`padding`, no `fontSize`, no `style` passthrough and no `children` — the props are
enumerated, so an attempt to reach inside is a compile error.

## Props

| Prop | Type | Notes |
|---|---|---|
| `variant` | `'prompt-simple' \| 'prompt-full'` | The moderator picks this from the copy's measured length |
| `brand` | `PromptWindowBrand` | Keys `promptWindow.brands.ts`: `ionos` (blue→magenta, white glyph), `strato` (blue→cyan, white glyph, Poppins) |
| `promptText` | `string` | From `texts.promptText`, so market re-renders can translate it |
| `actions` | `readonly [PromptAction, PromptAction]` | `prompt-full` only; defaults to `['edit','regenerate']` |
| `leadingIcon` | `AiIconName \| 'none'` | STRATO: the AI glyph in the badge / AI button. Ignored on IONOS (no leading marker) |
| `sendGlyph` | `'arrow' \| 'paper-plane'` | Ignored: the send glyph is fixed on IONOS (`filled-paper-plane`); kept so stored compositions compile |
| `width` | `number` (px) | The scale basis. IONOS `prompt-simple` hugs its line between `SIMPLE.minOfW` (0.4606) of it and it; IONOS `prompt-full` and STRATO render at it |
| `left` / `bottom` | `number` (px) | The window's anchor (absolute, z-index 100). `prompt-simple` (fixed derived height) grows right only; `prompt-full` (fixed width) grows up only |

## Where every number came from

Figma "Assets for AI" `StkUOHcGRMDXOZWT0E2nft`. IONOS: both variants take the surface, glow and
type of `770:9547`; `prompt-full` keeps its own `398:4489` geometry.

| | `prompt-simple` (node `770:9547`) | `prompt-full` (node `398:4489`) |
|---|---|---|
| measured | 440 x 56, aspect 7.857 | 420.11 x 163.42, aspect 2.571 |
| width | hugs its one line from `W*0.4606` (the chrome + a third of the 356/440 text box) to `width` (ellipsis at the cap) | fixed: `width`, whatever the copy (wraps, grows up to the 3-line clamp) |
| height | derived: `width * 56/440` | derived: content, bottom-anchored |
| padding | left `W*22/440`; top, right, bottom `H*6/56` | `W*0.0494` (one value, all four sides) |
| gap | `W*12/440` | `W*0.0371` |
| type | Overpass 400 `#001B41`, `H*15/56` / `H*20/56` (= `W*15/440` / `W*20/440`) | the same: Overpass 400 `#001B41`, `W*15/440` / `W*20/440`, 3-line clamp |
| controls | send `H*44/56` (Visual/KI-Senden, 59.47°), glyph `22/44` | two rings `W*0.0833` gap `W*0.0154`, send `W*0.084` (59.47°), glyph `44%` |
| send glyph | `filled-paper-plane`, fixed on IONOS | same |
| surface | `#FFFFFF`, no blur; glow `0 0 24px rgba(215,70,245,0.35)` | same |
| radius | `9999` (pill) | `W*0.0309` |

Every inset, gap and radius is a ratio of the window's own `width`, **applied in px** — never a
CSS percentage. This README previously claimed percentage padding resolves against the
element's width; it does not, and that claim was the feature's original production defect:

* percentage **`padding`** resolves against the **containing block's** width on all four sides.
  This window is `position:absolute` under the root `AbsoluteFill`, so that is the 1280px
  canvas: `4.94%` painted 63.2px per side instead of 23.9px (2.6x), which is exactly the
  "over-padded, content as a centred island" card that shipped.
* percentage **`gap`** resolves against the element's own *content* box, so it drifts with the
  padding — and in `prompt-full`, a column with `height:auto`, a percentage row-gap resolves
  against an indefinite block size and collapses to **0**.
* percentage **`borderRadius`** resolves horizontally against width but vertically against
  height, so one measured corner becomes an ellipse (14.96 x 5.78 at 484x187).

The inset is still uniform on `prompt-full` — one value, all four sides — because the design
measures it that way. Deriving separate horizontal and vertical insets makes the card look
skewed. The measured Figma ratios are unchanged; only the basis they multiply is px.

The IONOS `prompt-simple` box is `width: 'fit-content'` + `minWidth: width * SIMPLE.minOfW` +
`maxWidth: width` (user rulings 2026-11-26: the width "is based on what's the content in it, it is
not fixed"; 2026-11-30: "should have a minimum width from starting"), so typing starts from a pill
(202.7 px at 440), not a stub; its text span grows into the free space at the minimum, so the send
circle stays at the right inset. The IONOS `prompt-full` box is `width: width` (ruling 2026-11-30:
"should not grow width during inputting, it increases the height for a longer text, but has a
maximum 3 lines limitation"). Every ratio multiplies the `width` prop, never the hugged box.
`prompt-full`'s control row carries the ring gap as a floor, so a narrow `width` never lets the send
circle touch the second ring.

## Icons

`system` group only, imported as
`import { svgData as x } from '@ionos-web-design-system/icon/system/<name>'`. Never a
`dist/` segment, never `@ts-ignore`, never the React `<Icon>` component or the inject
functions (both need runtime CSS, unreliable in Remotion's headless renderer).

**AI icons are gradient-filled** (`background: AI_GRADIENT` + mask); every other glyph is
flat (`backgroundColor` + mask). The send button is the trap: the *circle* carries the
gradient, so its *glyph* is flat white (on IONOS always `filled-paper-plane`, whatever
`sendGlyph` says). `star` / `filled-star` are never AI icons — and
because `leadingIcon` is typed `AiIconName`, passing one will not compile.

`filled-ai-phone` ships from UDS icon 0.43 (a handset with a sparkle) and is the AI marker for
call / receptionist / phone-assistant scenarios; use `filled-sparkles` for general AI.
`filled-envelope-ai` was redrawn in 0.43 (the sparkle sits smaller at the lower right); same name, same use.

# The STRATO stage pair (`StagePair`, `StageCard`, `StageBadge`, `StageTile`, `StageText`)

The leg of a STRATO corporate stage with an interface draws TWO layers in one run: an abstract app
frame of the product (the BACKGROUND, behind the character) and a glass highlight card (the
FOREGROUND, in front of it). The stage template (`../strato-stage/`) places them around the character;
the leg never positions itself on the stage. Spec 2026-11-23
(`uds-moderator/docs/superpowers/specs/2026-11-23-strato-stage-three-layers-design.md`, §2 and §2b).

## `stagePair.layout.ts` (pure, no Remotion)

| Export | What it is |
|---|---|
| `CHARACTER_FRAME_ASPECT` | 970.845 / 736.224: the 971 x 736 box of the Figma character component, which is exactly a catalog character PNG. The leg canvas has this aspect. Mirrored by `strato-stage/geometry.ts` and the moderator's `pairLegDims` (both tests compare) |
| `PAIR_SLOTS` | The two slots as fractions (x, y, w, h) of the character frame (the medians of the five Figma final comps, 730:9594): background `{ 0.14, 0.13, 0.50, 0.42 }`, foreground `{ 0.12, 0.24, 0.31, 0.40 }` |
| `pairSlotRects(canvas)` | The slots in px on a canvas of that size |
| `StageLayerContext` | `'background' \| 'foreground' \| 'both'`, default `'both'`: which layer a mount shows |
| `StageSlotContext` / `useStageSlot()` | The size (px) of the box the current layer is drawn into; default 253 x 173 outside a pair |
| `visibleLayers(layer)` | The layers a mount draws, background first |

## `StagePair` (`StagePair.tsx`)

`<StagePair background={…} foreground={…} layer?={…} />` is the leg composition's only child. It lays
the two children out in their slots on the leg canvas (`useVideoConfig()` is the canvas; each child gets
an absolutely positioned box and a `StageSlotContext` with its size) and draws only the layer it is
asked for: the `layer` prop if given, else `StageLayerContext`. The leg's own render has no provider and
shows both, so its preview and gates see the pair as it will stand. agent-svc's `/compose` mounts the
same leg twice, wrapping each mount in `<StageLayerContext.Provider value="background" | "foreground">`
(imported from `./uds/StagePair`, which re-exports the layout module's context, so it is the one
`StagePair` reads). `renderStagePair` is the hook-free body (the tests call it with an explicit size).

## `StageCard`, `StageBadge`, `StageTile`, `StageText` (`StageCard.tsx`)

The foreground's glass card and its parts. All read the ONE STRATO AI material at the Subtle level
(`STRATO_AI_MATERIAL` in `promptWindow.strato.tsx`), the same constant the STRATO prompt window reads,
so the card and the window cannot drift apart, and all size in px off the slot (`useStageSlot()`).

| | `ai` true | `ai` false |
|---|---|---|
| `<StageCard ai>` glow | the AI gradient at 45°, hard-light, blurred, at 0.40 | the primary blue dimmed towards the ink (`nonAi.glow`), hard-light, at 0.32 |
| glass | white 70 %, backdrop `blur(…) saturate(1.15)`, the window's light rim | the same |
| content | #29294D Poppins (`STAGE_INK`, `STRATO_PROMPT.face`) | the same |
| `<StageBadge>` | the AI gradient circle; glyph defaults to the white `filled-sparkles` | primary blue circle; `glyph` is REQUIRED (a type error without it), e.g. a UDS system icon; never the AI sparkle |
| badge shadow | `0 4px 10px rgba(41,41,77,0.12)` | the same |

- `StageCard` takes the slot width (radius, padding and blurs are ratios of the slot width), hugs its
  content's height (up to the slot height; anything beyond is clipped, the glass is `overflow: hidden`, its own shadow and rim stay visible; satellites go OUTSIDE the card as siblings, never inside it) and sits vertically centred in its slot; its wrapper
  creates no stacking context, so the glow blends with what lies under the card, as the window's does.
- `StageText` is the stage headline and card text with the window's plus-lighter white halo: it IS the
  window's `GlowText` (exported from `promptWindow.strato.tsx`, not copied), at the prompt-full halo
  ratios (`STRATO_FULL.textGlowBlurOfW` of the slot width, `textGlowAlpha`). By default it is bold,
  uppercase and sized off the card width; `style` overrides any of that. Colour and face are fixed to
  #29294D Poppins. `caret` shows the typing caret.
- `<StageTile ai glyph size?>` is the comp's glass icon tile: a rounded square whose `size` is its side in px, clamped to 0.08-0.3 x the slot width (default 0.2 x the slot width), radius 0.26 of the tile, the AI gradient (ai) or primary fill, the badge shadow, and a white glyph at 0.55 of the tile. A `glyph` string starting with `data:image/` (a UDS icon's `svgData`) renders as a white masked icon on the tile and on `StageBadge`, never as text.
- `stageAccentFill(ai)` / `stageOutline(ai)`: the feature's accent fill (the AI gradient at 90°, or
  primary) and outline (`#0000FF`, or primary) for bars and outlines inside the card.
- `renderStageCard` / `renderStageBadge` / `renderStageText` are the hook-free bodies (tests).
