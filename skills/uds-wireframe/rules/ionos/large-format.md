---
small: false
styles: [plain, opaque-embed]
requires: [templates]
replaces: [uds-wireframe/rules/shared/demonstration-frame.md, uds-wireframe/rules/shared/floating-card.md, uds-wireframe/rules/shared/constrained-viewport.md, uds-wireframe/rules/shared/connector-line.md, uds-wireframe/rules/shared/placeholder-bars.md, uds-wireframe/rules/ionos/feature-pop-out.md, uds-wireframe/rules/ionos/ai-animations.md, uds-ui-core/rules/shared/frame-anatomy.md, uds-ui-core/rules/shared/wide-format.md, uds-ui-core/rules/ionos/product-frame-color.md, uds-ui-core/rules/shared/embed-preamble.md, uds-ui-core/rules/shared/embed-image-backdrop-full.md, uds-ui-core/rules/shared/embed-image-backdrop-pointer.md, uds-ui-core/rules/shared/embed-color-harmony.md, uds-ui-core/rules/shared/embed-floating-intersect.md, uds-ui-core/rules/shared/embed-interface-asset.md, uds-ui-core/rules/ionos/image-backdrop.md, uds-ui-core/rules/shared/embed-inline-asset.md]
---

# IONOS large format — two board layouts from `MomentLayout`

## 1. When it applies

IONOS low-fidelity illustrations with a side > 512px (not the stage, a device screen or a Figma
reconstruction), plain or with a hybrid photo. No product frame, sidebar or skeleton page: the
brief's key moment on a few IONOS pieces, as on the designer boards.
`MomentLayout` owns the arrangement per canvas shape, the canvas (navy #0B2A63, or nothing when
transparent) and the z-order; you pick the layout and fill its slots.

## 2. How the copy becomes the moment

Read the host's copy (`Context:`, `# heading`, body), shown beside the asset. Body: the verb → the
**moment**; what is acted on or produced → the **focus**, the one card in front; where it happens or
comes from → the **context** behind it; a finished outcome the body states → the **result**.
Heading and Context give emphasis only.

Layout test:

- **Main frame**: the moment happens on a named site or shop (a browser window) or on a named IONOS
  product's own screen (an editor, a dashboard, settings: its app window).
- **Phone frame**: the copy puts it on a phone or in a mobile app and a phone `[mockup]` is listed
  or offered; else main frame.
- **Prompt**: an AI prompt feature: the user describes what they want and AI builds it (a site, a
  page, a text). A conversation (a question and a reply) is a chat in the focused card, never this.
- **Floating elements**: the source is abstract (an inbox, calls, files, contacts), or the body
  states a finished outcome (done, ready, counted), which takes the result card.
- **A claim with no action** (included, secure, stays in Germany) → floating elements: the focused
  card is the object the claim is about (a domain, a mailbox, a server), the claim its `StatusPill`,
  verbatim; a listed `certificate-*` icon may stand in the card when the copy names that certificate.
  No AI marker, no result card, no invented moment.
- Precedence: (1) a prompt feature is prompt, even when the copy states the result ("… ist fertig"):
  the window shows it, no result card; (2) any other stated outcome is floating elements, even on a
  named site or product; (3) a named IONOS product whose moment is an abstract source is floating
  elements.

## 3. The slots

Each slot is a callback that gets its box `b` (`{ w, h }`, board px); size the piece to it:
`width={b.w}`, plus `height={b.h}` where the piece takes one.

| Layout → prop | `context` (behind) | `focus` (in front) | Also |
|---|---|---|---|
| floating elements → `layout="floating"` | `SubContentCard tone="light"` holding ONE row: a 24px filled icon beside two `SkeletonBar`s (`tone="light"`); never its default four bars (too tall for the 92px box) | `FocusCard`, 300 × 150 | `result`: `ResultCard` (`maxWidth={b.w}`) only when the sentence names the result card |
| main frame → `layout="frame"` | `BrowserWindow` (`url` = the copy's domain, else one matching the focused card) or `AppWindow` (`productName` = the product the copy names), condensed | `FocusCard`, 335 × 206 | — |
| phone frame → `layout="phone"` | `DeviceApp`: the listed phone's `file`, `size`, `screen` as printed, `height={b.h}`, a `layout`; none listed: main frame | `FocusCard`, 300 × 150, filled by its block (no head row over empty space) | — |
| prompt → `layout="prompt"` | `BrowserWindow`: the site AI built, condensed | none: `prompt={{ text }}`, the request in ≤ 40 characters (the pill ellipsizes); MomentLayout draws the IONOS prompt pill and types it | `marker="none"` |

- Condensed window: a `BrowserWindow` opens with the site's name (12px, 600; an `AppWindow` draws its
  `productName` in its bar already), then one photo or block (radius 8, about half the width) and 3–4
  `SkeletonBar`s (`./uds/ionos/parts`, `tone="grey"`), with no padding of your own (the window insets its
  content). No sidebar, navigation, menu or content rows.
- `FocusCard` (padding 20, gap 12) is a fixed box that clips: fit the content to it (fewer rows),
  never a taller card. Inside, in this order:
  - a head row, 36px high: a 36px `var(--surface-subtle)` disc with the initials or a filled icon,
    the name (15px, 600, `var(--text-base)`) over one line (11px, `var(--text-subtle)`), each one
    line with an ellipsis; a status the copy states is the one `StatusPill` (`size="s"`) at its end;
  - then one block: `InlineAiThinking focused={false} compact width={b.w - 40}` (62px, AI work), or
    `ChatBubble`s (`maxWidth={b.w - 40}`, 43px a line; `from="self"` the person, `from="ai"` the
    AI's reply, last), or an `IllustrationButton size="m"` when the moment is a press, or one kit
    control (`KitSwitch`, `KitCheckbox`, `KitProgress`… from `./kit`) when no IONOS piece shows the
    moment: the kit's own component, never hand-built.
  - 300 × 150 holds the head row + one block (or two one-line bubbles); 335 × 206 the head row + two
    one-line bubbles. A claim card: the object's head row (no pill; a listed `certificate-*` icon the
    copy names takes the disc's place), then the claim as `StatusPill size="l" tone="success"`.

## 4. The composition

The root is the composition setup's `data-brand` wrapper and `ThemeProvider`, holding
`<MomentLayout>` alone: no background, box, scale or position of your own.

```tsx
import { Easing, interpolate, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
// MomentLayout, FocusCard, SubContentCard, InlineAiThinking, StatusPill, ResultCard: './uds/ionos/<Name>'
const frame = useCurrentFrame();
const { durationInFrames: d } = useVideoConfig();
const fade = interpolate(frame, [0.45 * d, 0.6 * d], [0, 1],
  { easing: Easing.bezier(0.16, 1, 0.3, 1), extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
<MomentLayout layout="floating" transparent={transparent}
  context={(b) => <SubContentCard tone="light" width={b.w}><IconRow /></SubContentCard>}
  focus={(b) => (
    <FocusCard ai width={b.w} height={b.h}>
      <HeadRow name={texts.contact ?? ''} line={texts.address ?? ''} pill={
        <div style={{ opacity: fade, transform: `translateY(${6 * (1 - fade)}px)` }}>
          <StatusPill tone="success" size="s" label={texts.status ?? ''} />
        </div>} />
      <InlineAiThinking focused={false} compact width={b.w - 40} />
    </FocusCard>
  )}
  result={(b) => <ResultCard title={texts.resultTitle ?? ''} subtitle={texts.resultSubtitle} maxWidth={b.w} />}
  marker="badge" badgeSrc={staticFile('ai-badge-l-aus.png')} />
```

`HeadRow`, `IconRow`: your own components (section 3's rows). Every visible word comes from
`texts.*`, sample content too, so a market re-render translates it. A still: `still` on
`MomentLayout`, and `shimmer={0}` on `InlineAiThinking` and an AI `ChatBubble`.

## 5. Motion

`MomentLayout` runs every entrance (the focused card lands 10–25 %, the result card 60–70 %; prompt:
the pill types, then the site builds) and the Hold from 70 %; here it replaces the shared motion
rule's beats. Inside the focused card only the moment moves, on the pieces' own clocks:
`InlineAiThinking` writes on (25–45 %), an AI `ChatBubble` thinks, then streams its reply (45–60 %);
pass no `shimmer` or `start`. A `StatusPill` that is the moment's outcome fades in through a
wrapping `div` (opacity, ≤ 6px rise, entrance curve, no overshoot) at 45–60 %, a claim's at
25–40 %; a button presses (`press` 0 → 1 → 0) at ~40 %, the listed `cursor.png` static at the press
point (its tip at the control's lower right), never travelling; no cursor without a press. A
looping render: `loop` on `MomentLayout` (it fades the board out at the end). Nothing else
animates: no entrance, loop, transform or CSS animation of your own.

## 6. Labels

Claims, counts, statuses and outcome phrases are only the copy's own words, verbatim: the
`StatusPill` label, the result card's title and subtitle (the body's outcome phrase, split at its
natural break), a site or product the copy names. A pill only when the copy states that status word
or phrase; never a participle made from its verb ("leitet weiter" is no "Weitergeleitet"), else no
pill. The result title is the count phrase alone (count, noun, participle as written; no prefix like
"Heute:"), ≤ 26 characters, else the shortest verbatim count phrase. Inside the focused card
plausible sample content may fill what the copy implies: a contact's name and address, a chat (at
most two bubbles, each ≤ 40 characters, one line; a longer reply is cut to its first clause), a file
name, a site's name, the prompt's request (the copy's example when it quotes one). Never a price, a
count or claim the copy does not state, the heading or the body sentence.

## 7. AI and the one marker

- AI feature: exactly one marker. Floating, frame, phone: `marker="badge"` with
  `badgeSrc={staticFile('ai-badge-l-aus.png')}` and `FocusCard ai` (the AI glow). Prompt: the pill's
  send button is the marker, `marker="none"`. A focused AI button (`concept="ai"`) as the moment:
  `marker="none"`.
- The AI gradient only on the focused AI action and AI-generated content (thinking lines, the AI
  bubble); no sparkle icons.
- `ai-badge-l-aus.png` not listed among the Brand elements: `marker="none"`, never a drawn badge.
- Non-AI (brand): `marker="none"`, `FocusCard ai={false}` (the float shadow), no
  `InlineAiThinking`, no `from="ai"` bubble (a reply is `from="self"` too), no AI gradient or glow.

## 8. Hybrids, client sites, transparent

- A hybrid (`[HYBRID EMBED CONTRACT]`, whatever its `Style:`): the photo is the offered asset file,
  `<Img src={staticFile('<slug>.<format>')}>` with `objectFit: 'cover'`, its focal subject in view,
  never redrawn, keyed or masked, contained in its slot. Every embed style (inline-asset too) means
  this placement here: the main frame window's photo (radius 8) or, in floating elements, the context
  card (radius 16, filling the box). Never full-bleed or the canvas, never inside the focused card.
- A client's site (the CLIENT SITE line): the browser window's content follows that line; the
  window, the focused card and the pieces stay IONOS.
- Transparent (`transparent`, or the "Transparent background." cue): pass `transparent` to
  `MomentLayout` (it paints nothing); the pieces keep their own shadows; add no background.

## 9. Anti-patterns

- A product window with a sidebar, navigation or skeleton page; the old frame beside these pieces.
- `KitSkeleton`; a hand-built focused card, window, prompt pill or badge; a `PromptWindow` of your
  own (the prompt layout draws it).
- Two AI markers; a marker, glow or AI gradient on a non-AI feature.
- A second focused card, pill or result card; an invented outcome.

## 10. The planner sentence

The planner's `illustrationBrief.feature` opens with exactly this sentence, then a short motion beat:

```
IONOS large moment (floating elements|main frame|phone frame|prompt): <focus> over <context> [with <result>]; the moment: <what acts> (AI|brand); labels: <the copy's words, or none>.
```

- Layout: the section 2 test. Codegen maps it: floating elements → `layout="floating"`, main
  frame → `layout="frame"`, phone frame → `layout="phone"`, prompt → `layout="prompt"`.
- `<focus>`: the focused card by its quoted title, with its pill and block (prompt: the pill and its
  request). `<context>`: the light card, the browser window and its domain, the product's app
  window, or the phone. `<result>`: `the result card "<title>" / "<subtitle>"`, floating only.
- `labels`: section 6's verbatim words; sample content is not a label.

Examples (the boards): each `<…>` is a slot this brief's copy fills; sample names are invented fresh for each brief,
never taken from an example.

- **765:6226** (an AI mail assistant with a count) → IONOS large moment (floating elements): the "<a sender's name>" mail card with the "<the copy's status>" pill, an AI block and the ai-badge over a light inbox card with the result card "<the copy's count phrase>" / "<its second clause>"; the moment: the AI block writes on, then the count lands below it (AI); labels: <the copy's status>, <the copy's count phrase>, <its second clause>.
- **765:6210** (an AI chat on a café's website) → IONOS large moment (main frame): the "<the café's name>" chat card with the visitor's bubble "<a short question>", the AI reply "<a one-line answer>" and the ai-badge over the browser window <the café's domain> with the café's photo; the moment: the AI bubble thinks, then streams its reply (AI); labels: none.
