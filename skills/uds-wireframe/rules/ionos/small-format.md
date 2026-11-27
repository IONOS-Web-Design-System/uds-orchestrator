---
small: true
---

# IONOS small format — four layouts from the IONOS pieces

## 1. When it applies

IONOS canvases with **both sides ≤ 512px**. For IONOS it replaces `shared/small-format.md`; on a
larger canvas ignore it. It does not govern a device screen inside a photograph, a composite
(product-pop-out, device-mockup), a stage layer or a Figma reconstruction.

The asset is ONE moment in one of four layouts (section 4), assembled from the designers' pieces
(section 5): never a product UI, never a drawn substitute for a piece.

## 2. How the copy becomes the picture

The request is the host component's copy (`Context:`, `# heading`, body), shown beside the asset:
read it for meaning, never repeat it.

| Copy part | Becomes |
|---|---|
| Body: the verb or result | the **moment**, and with it the layout (test below) |
| Body: what is acted on or produced | the **focus**: the one element in front |
| Body: where it lands or comes from | the **context**: the dim card behind |
| Body: named items, the control, the parts | the **pieces** (pills, button, cursor, discs, ai-tile) |
| Heading, Context | emphasis; sibling tiles share one treatment |

Layout test: a user action on one control → key moment (interaction); several items handled together (upload, import) → floating pieces; an AI result (summary, reply, draft) → key moment (result) when the result is a card, moment in app when it lives inside a named app or channel (E-Mail, phone); a lasting claim with parts (compliant, secure, included) → icon story. A user action wins over a process, a process over a claim.

## 3. Canvas

- The root `<AbsoluteFill>` background is exactly what the `CANVAS BACKGROUND` line names (the
  IONOS gradient); with no such line, the render's default canvas.
- Nothing wraps the composition. The only window is the `AppWindow` of **moment in app**.
- Lay the cluster out in a 432×432 box in board px, centred and scaled to the shorter side
  (section 9). Only moment in app's window runs past the box to the canvas edge.
- The focused element, every label and the cursor stay ≥ 8% inside the canvas; the marker,
  which overhangs a corner, ≥ 5%.

## 4. The four layouts

Shares of the shorter side, px on the 432 box.

| Layout | Picture | Pieces | Proportions |
|---|---|---|---|
| **Icon story** (765:5803) | A light hub disc with the claim's word or glyph; solid white connectors to 2–3 blue discs with white filled glyphs for its parts. No card, no glow. | drawn hub, discs, connectors | hub ~37% (159), centre 50% / 35%; discs ~17% (74), centres 24% / 62%, 50% / 75%, 76% / 62%; connectors ~1.5% thick |
| **Key moment** (765:5804, 765:5805, 765:5806) | A dim context card behind (where the result lands: a calendar, an inbox), a white focused card in front with the one real control (interaction: the cursor acts on it) or the finished result. | `SubContentCard`, `AiThinkingCard`, `IllustrationButton`, cursor | focus ~51% wide (222) for a control, up to ~70% × 45% (300 × 196) for a result, centre ~52% / 60%; context ~61–77% wide (264–331), its top 20–25% above the focus's and 0–9% further left; a dropdown may overlap the focus's bottom edge (765:5804) |
| **Floating pieces** (765:5807) | 2–3 white item pills stepping down to the left, the button centred below. | drawn pills, `IllustrationButton`, cursor | pills ~45% × 14% (192 × 62), the top one's corner at 35% / 20%, each next ~7% further left and ~16% lower; button ~6% below the last pill |
| **Moment in app** (770:9378) | An app window cut by the bottom edge with the feature's own content (rows ending in inline AI thinking blocks for AI work); the ai-tile overlaps its right edge. | `AppWindow`, `InlineAiThinking`, `AiTile` | window ~62% wide (270), top ~20%, left ~13%; rows every ~22%; ai-tile ~35% (151), half its width over the window's right edge, centre ~67% down |

- A still shows the end frame: the result in place, the marker landed, and any cursor at its
  press position (on IONOS it never leaves), its tip just right of and below the control's centre.

## 5. Pieces

Templates come from `./uds/ionos/<Name>`: place them and set props, never restyle them. Brand
elements come from the "Brand elements" list via `staticFile()`.

| Piece | Use | Fallback (none shipped) |
|---|---|---|
| `AiThinkingCard` | the focused card: `title` = the real label, `children` = the control or result. AI: `state="process"` (AI glow; no `children` = AI thinking lines). Non-AI: `state="result"` | white card, radius 16, padding 20 |
| `SubContentCard tone="dark"` | the dim context: default bars, or `children` (a calendar grid in #718095) | #2E4360 card, #718095 bars |
| `IllustrationButton` | every button, `size="m"`; `concept="ai"` only when it IS the focused AI action; never a `KitButton` | #1474C4, radius 8, 36px high |
| `AppWindow` | moment in app only; `productName` = the app the body names | 30px #003D8F bar on white |
| `InlineAiThinking` | AI work inside the window, `focused={false}` | #FAE7FE, dashed #D746F5 |
| `AiTile` | moment in app's highlight, `size="m"`, `label` = the feature's real name | AI-gradient tile, radius 16 |
| `cursor.png` | the only pointer, at its listed size; pressed by a scale on its parent | absent: a plain arrow |
| `ai-badge-m-aus.png` | the ai-badge, M on the box (the box scales it): centre on the focused element's top-right corner (a disc: its upper-right rim); on a card as `badgeSrc={staticFile('ai-badge-m-aus.png')}` | an `<Img>`, same corner |

- On the 432 box the boards draw the button and the ai-tile ~1.3× their template size: scale a
  parent `div`, never the props.
- Drawn pieces. Hub: #DBEDF8, its word or glyph #003D8F. Discs: #1474C4, white filled glyph ~50%.
  Pills: white, radius 8, 62px high, a 38px #DBEDF8 tile with a #1474C4 glyph, 16px semibold
  #001B41 label. Glyphs are filled system icons from the `# Icon name index`; a named service
  shows its catalog logo when listed, else a filled glyph; never a drawn logo.
- AI glow `0 0 16px rgba(215,70,245,.7), 0 0 64px 8px rgba(215,70,245,.55)`; float shadow
  `0 10px 15px -3px rgba(0,0,0,.1), 0 4px 6px -4px rgba(0,0,0,.1)`. Shapes sharing one glow (the
  pills, a card and its dropdown) get it once: same-size shapes carrying it, under all of them.

## 6. AI colour and the one marker

AI rule: the AI gradient only on the focused / highlighted AI action (buttons included); normal interactions use the blue illustration button; exactly ONE AI marker — the ai-badge on the focused element's top-right corner, OR the ai-tile, OR the focused AI button, OR a standalone AI thinking card (which carries its badge); never on a non-AI feature; no extra sparkle icons. AI-generated content (thinking lines, AI label, generated bubble) may carry AI colour.

- Marker by layout: the ai-badge on the focused card, the top pill or the hub; the ai-tile in
  moment in app. When the focused action is itself an AI button, it is the marker: no badge.
- The AI glow is on the focused element only; every other button is blue.
- Non-AI: the same layouts, no badge, no AI glow, no AI gradient; the focus has the float shadow.

## 7. Labels

Every visible word is the body's own, verbatim: a noun, a named service (Google Kalender), the
button's verb (Verbinden, Hochladen), or in floating pieces a plain item instance (a file name
such as Preisliste.pdf). At most 3 labels plus the button's verb, all from `texts.*`; other text
is skeleton bars. Never the heading, the body sentence, a status word, a price, a claim the brief
does not make, or a paraphrase. A calendar's weekdays and dates are structure, not labels.

## 8. Unlimited badge

The small Unlimited badge is placed only in contexts this rule defines; none are defined yet, so it is never placed. It never goes on small AI illustrations by default.

## 9. Transparent or light canvas; dark scheme

When the render is transparent (`transparent` is true, or the "Transparent background." cue), the
root background is `'transparent'` and every piece stays; the same on a light default canvas.
Then the context is `SubContentCard tone="light"`, white pieces without a glow get the float
shadow, connectors take #001B41 at ~40%, and the AI glow stays.

The cluster always renders in the light scheme: wrap the box in its own themed `div` with
`data-brand` too (a scheme attribute without it changes nothing).

```tsx
const { width, height } = useVideoConfig();
<AbsoluteFill style={{ background: transparent ? 'transparent' : CANVAS }}>
  <div data-brand="ionos" data-platform={platform} data-color-scheme="light"
       style={{ position: 'absolute', left: '50%', top: '50%', width: 432, height: 432,
                transform: `translate(-50%, -50%) scale(${Math.min(width, height) / 432})` }}>
    {/* the layout, in board px */}
  </div>
</AbsoluteFill>
```

## 10. Hybrid

A hybrid's generated photo (any embed style) is the context layer: a rounded photo card (radius
16, `objectFit: 'cover'`, via `staticFile()`, never redrawn) behind the focused element, where
the context card would sit. Never full-bleed, never inside the focused element.

## 11. Anti-patterns

- Two AI markers (an ai-badge with the ai-tile, an AI button or a second badge); a marker, AI glow
  or AI gradient on a non-AI feature; extra sparkle icons.
- The AI gradient on a normal button; a `KitButton` here.
- A product window, browser bar, sidebar or header outside "moment in app"; a UI shrunk to fit.
- A hand-drawn cursor, badge, button, card or window where the piece or Brand element exists.
- More than one focused element or glow; the heading or body sentence in the asset.

## 12. The planner sentence

The planner's `illustrationBrief.feature` opens with exactly one sentence of this shape, then the
motion beat in a few words:

```
IONOS moment (icon story|key moment|floating pieces|moment in app): <focus> [over <context>] [with <pieces>]; the moment: <what acts> (AI|brand); labels: <0–3 real words from the body, or none>.
```

- Layout: the section 2 test. `AI` when `aiFeature` is true, else `brand`. Drop brackets that do
  not apply. On AI, name the one marker among the pieces. A button is named with its verb in
  quotes; the verb is not a label. An interaction's moment names the cursor, the control and the
  first result; a result's names the card turning into it.

Examples (the boards):

- **765:5803** (a claim with parts) → IONOS moment (icon story): the "DSGVO" hub disc ringed by EU stars with three blue discs (shield with §, shield with check, shield with lock) on white connectors; the moment: the hub lands, the connectors draw, the discs fade in (brand); labels: DSGVO.
- **765:5805** (connect a calendar) → IONOS moment (key moment): the "Google Kalender" card with its logo and the "Verbinden" button over a dim calendar card with the cursor and the ai-badge; the moment: the cursor presses "Verbinden", appointments appear in the calendar card (AI); labels: Google Kalender.
- **765:5806** (a call summary) → IONOS moment (key moment): the "Anruf-Zusammenfassung" result card with three bullet lines over a dim inbox card with the ai-badge; the moment: the thinking card turns into the result (AI); labels: Anruf-Zusammenfassung.
- **765:5807** (upload documents) → IONOS moment (floating pieces): three file pills Preisliste.pdf, FAQ.pdf, Produkte.pdf with the "Hochladen" button, the cursor and the ai-badge on the top pill; the moment: the cursor presses "Hochladen", the ai-badge lands on the top pill (AI); labels: Preisliste.pdf, FAQ.pdf, Produkte.pdf.
- **770:9378** (call summaries in E-Mail) → IONOS moment (moment in app): the "E-Mail" app window with three call rows, each ending in an inline AI thinking block, with the ai-tile "Anruf Zusammenfassung"; the moment: the ai-tile pops over the window's edge (AI); labels: E-Mail, Anruf Zusammenfassung.

The generator draws exactly what that sentence names.
