# Wireframe Asset Integration

Pixel images make a wireframe feel real — a hero photo, a client UI screenshot, a device mockup.
Use them deliberately (≤2–3 per composition); a wall of pasted screenshots is not a wireframe.

## Pipeline catalog assets

The pipeline pre-copies matched assets into the workspace `public/` folder and injects a
`# Available assets` block. **Always** reference them with `<Img src={staticFile('slug.format')} />`
— never plain `<img>`, never download or fetch at runtime.

### How to select and place

Each catalog entry's `description` is a plain-prose paragraph written by the designer. It describes
what the image shows, what business or person it represents, and when to use it. **Read the full
description semantically and match it against the brief context** — not against tags or slug names.

The description may start with a type prefix in brackets: `[photo]`, `[website]`, `[mockup]`,
`[icon]`. Use this to determine placement. If no prefix is present, infer from the description.

**Placement by type:**

| Type prefix (or inferred) | What it is | How to place it |
|---|---|---|
| `[photo]` | Standalone photo — person, product, scene | Fill an **image placeholder** only (`objectFit:'cover'`). Never the whole client interface. Applies to CATALOG photos only — a supplied character cutout is NOT a catalog photo and is never `cover` (see `shared/product-pop-out/character.md`). |
| `[website]` | Full website or app UI screenshot | Use **as the customer's site** inside the builder frame (it keeps its own style and theme; only the chrome around it is IONOS). Never also shrink into a thumbnail. |
| `[mockup]` | Transparent device frame with a blank screen | Your UI at its `screen=` slot, the PNG above it; more in "Device mockups" if present. |
| `[icon]` | Small brand/product icon | Inline in generated UI (integrations row, login button). 16–32px, `objectFit:'contain'`, never a hero. |

**Selection rules — read these in order:**

1. **Match description to brief context.** The right asset is the one whose description best matches
   who the customer is, what industry they are in, and what their website looks like in the brief.
   A brief about a small business owner's shop calls for a `[website]` described as a shop, not a
   portfolio. A brief about automotive repair calls for a `[photo]` of a garage or car, not food.

2. **Honour explicit contrasts in the description.** Designers write "use for X, not for Y" to
   distinguish similar-looking assets. A description that says "not a personal portfolio" is telling
   you directly not to pick it for an individual-person brief.

3. **The site's theme is the customer's own.** A dark `[website]` is fine inside a light builder
   frame: it is their design, not IONOS UI (see CLIENT SITE in the hard constraints).

4. **Skip the catalog if nothing fits.** It is always correct to build from Remotion primitives and
   UDS tokens instead of forcing a poorly-matched asset.

### Animate: staggered reveal

Reveal assets in sequence for progressive disclosure (hero → panels → cards → pop-out):

| Frames | Element | Motion |
|---|---|---|
| 0–20 | Hero | fade + scale 0.96→1 |
| 20–40 | Secondary panel | slide-in `translateX -48→0` |
| 38–58 | Inline card | slide-up `translateY 32→0` |
| 55–75 | Pop-out | fly-in `translateX 72→0` |

```tsx
import { Img, interpolate, useCurrentFrame, Easing, staticFile } from 'remotion';
const frame = useCurrentFrame();
const reveal = (inF: number, outF: number) =>
  interpolate(frame, [inF, outF], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
    easing: Easing.bezier(0.16, 1, 0.3, 1) });
// e.g. hero: opacity reveal(0,20), scale 0.96→1; panel: translateX (1-reveal(20,40))*-48; …
```

**Variants (`variants > 1`):** vary by **reordering which asset fills which role** (not by retiming).
Drive it via `variantInputProps` in the manifest (e.g. `{ popOutSide:'bottom-left', panelFromRight:true }`)
and read those props in the composition.

---

## Fallback when no image fits

It's always fine to skip the catalog and build from primitives. When the layout needs an image but
none is provided/suitable, use a token-styled placeholder:

```tsx
import image from '@ionos-web-design-system/icon/system/image';
import { KitIcon } from './kit';

<div style={{ width: '100%', height: 256, borderRadius: 8, display: 'flex', alignItems: 'center',
              justifyContent: 'center', background: 'var(--surface-subtle)' }}>
  <div style={{ opacity: 0.3 }}><KitIcon icon={image} size="xLarge" /></div>
</div>
```
