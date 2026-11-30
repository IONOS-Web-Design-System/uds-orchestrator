---
styles: [product-pop-out]
---

## Style: product-pop-out — IONOS values for the designed prompt window

**These values now live in code**, in
`uds-ui-core/templates/product-pop-out/promptWindow.brands.ts`, and the window itself is
`templates/product-pop-out/PromptWindow.tsx`. When the MUST-contract tells you to import
the template you need none of them — the component applies them. See
`shared/product-pop-out/highlight-and-ai.md` §4(b).

They are repeated here ONLY for the fallback path, where you build the window by hand.
Hardcode the hex values; CSS custom properties do not reliably resolve in a Remotion render.

| Role | `prompt-simple` | `prompt-full` |
|---|---|---|
| surface | `#FFFFFF`, no blur | same |
| text | `Overpass` 400, 1 line | `Overpass` 400 |
| text colour | `#001B41` | `#001B41` |
| shadow | `0px 0px 24px 0px rgba(215,70,245,0.35)` | same |
| send glyph | `filled-paper-plane` | same |

Figma `770:9547`: a solid white pill with a soft magenta AI glow, no stroke. The old 0.88 glass
with `blur(14px)` is retired. `prompt-simple` has no leading AI icon; its one line ends in an
ellipsis. It hugs its line from a minimum up to `W` (`width:'fit-content'`, `minWidth:0.4606*W`,
`maxWidth:W`); `prompt-full` is fixed at `W` and grows up to its 3-line clamp.

**Send circle: `linear-gradient(59.47deg, #095BB1 0%, #D746F5 100%)`** (Visual/KI-Senden) —
static, never animated or interpolated. Its GLYPH is flat `#FFFFFF`: a gradient glyph on a
gradient fill is invisible, and send is an affordance, not an AI marker — see
`ionos/product-frame-color.md` "AI Icon Usage Guidelines".

`prompt-full`'s two outlined round buttons: transparent centre with a gradient ring at the static
`45deg` of `uds-style-guide/rules/ionos-ai-features.md` (never `135deg`), glyph `#001B41`:

```jsx
border:'1.5px solid transparent',
background:'linear-gradient(#FFFFFF,#FFFFFF) padding-box,'
  + ' linear-gradient(45deg,#095BB1,#D746F5) border-box',
```

The padding-box layer is the card's own surface, so the ring's centre always matches the card.
