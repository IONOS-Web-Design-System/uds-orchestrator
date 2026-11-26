---
styles: [product-pop-out]
---

## Style: product-pop-out — layers 4-5, the optional highlight and AI styling

Layers 1-2 (root, interface) are in `product-pop-out/composition.md`; layer 3 (the character
hero) is in `product-pop-out/character.md`.

4. **Optional highlight — read the contract, it has three states.** The MUST-contract decides
   whether this composite has an accent element at all, and if so what governs its footprint.

   **(a) No highlight line, or an explicit "NO highlight element" line** — render NO floating
   accent: no prompt bubble, no callout, no chip, no floating card. The interface and the character
   are the whole composition. Do NOT add one to balance the canvas; its absence is deliberate.

   **(b) `designed` — a measured prompt window** (AI product showrooms). The MUST-contract
   tells you which of two ways to build it, and you MUST follow the one it names.

   **When the contract says to IMPORT THE TEMPLATE** — the window is a real component that
   ships with the design system, already carrying the measured geometry. Import it and pass
   content. Do NOT re-implement it, do not wrap it in your own padded container, and do not
   pass it a `style`:

   ```tsx
   import { PromptWindow } from './uds/PromptWindow';

   <PromptWindow
     variant="prompt-full"                  // the contract's variant, verbatim
     brand="{brand}"                        // the contract's LITERAL, verbatim
     promptText={texts.promptText ?? ''}    // ALL copy flows through `texts`
     actions={['edit', 'regenerate']}       // prompt-full only; 2 entries
     leadingIcon="filled-sparkles"          // STRATO's AI glyph; IONOS ignores it
     width={W} left={X} bottom={B}          // from the contract rect
   />
   ```

   | Prop | Type | Notes |
   |---|---|---|
   | `variant` | `'prompt-simple' \| 'prompt-full'` | Take the contract's value; never re-decide it |
   | `brand` | a brand-name string literal | Pass the **literal** the contract gives you — NOT the composition's `brand` prop or variable. The prop is typed `'ionos' \| 'strato'` (STRATO is its own design — `strato/prompt-window.md`), so `brand={brand}` does not compile |
   | `promptText` | `string` | Put the contract's copy into `texts.promptText` and pass that — never a literal |
   | `actions` | 2 of `'edit' \| 'regenerate' \| 'attach' \| 'voice'` | `prompt-full` only |
   | `leadingIcon` | one of `filled-sparkles`, `filled-generative-write`, `filled-generative-wand`, `filled-chat-ai`, `filled-envelope-ai`, `filled-ai-phone`, or `'none'` | STRATO: the glyph in its AI badge (full) or button (simple). IONOS ignores it and `sendGlyph` |
   | `width` `left` `bottom` | px | From the contract rect. There is deliberately **no `height`** — the component derives it, and `prompt-full` grows from its own line count |

   The component owns padding, gaps, the type ramp, button sizes, radii, surfaces, shadows
   and the AI gradient. None of those are props, so there is nothing to tune and nothing to
   get wrong.

   **Placement — a direct child of the root, never a wrapper.** Render `<PromptWindow>` as a
   direct child of the root `AbsoluteFill`, never nested inside a positioned or `zIndex`-carrying
   wrapper. The component sets its own stacking (it carries its own `zIndex`); a wrapper traps it
   inside the WRAPPER's stacking context instead, where it can still lose to a higher-`zIndex`
   sibling of that wrapper — the same occlusion this z-index exists to prevent, one level up.

   **FALLBACK — only when the contract does NOT name the template.** Build the window from
   the skeleton below. Transcribe the contract's four values as literals for the OUTER box;
   every inner length is a ratio of the window's own box, so it stays correct at any `w`/`h`.
   Flexbox does the alignment — do not hand-place anything inside.

   ```jsx
   // OUTER: left/top/width/height are the contract's four literals. S = simple, F = full.
   // Numbers are IONOS (hugs: fit-content, maxWidth W). STRATO S: width W, flex:1, gap W*.044,
   // padL W*.0576, padR W*.0177, font H*.236/H*.306. STRATO F: font W*.0448/W*.0556
   <div style={{ position:'absolute', left:X, top:Y, width:IONOS?'fit-content':W, maxWidth:W, height:H, boxSizing:'border-box',
     display:'flex', ...(S ? { alignItems:'center', gap:W*0.0273,
                               paddingLeft:W*0.05, paddingRight:W*0.0136,
                               borderRadius:9999 }
                          : { flexDirection:'column', gap:W*0.0371, padding:W*0.0494,
                               borderRadius:W*0.0309 }) }}>
     <span style={{ flex:IONOS?'0 1 auto':1, minWidth:0, overflow:'hidden', color:<brand on-surface text>,
       ...(S ? { whiteSpace:'nowrap', textOverflow:'ellipsis', fontFamily:<brand UI face>,
                 fontSize:W*0.034, lineHeight:`${W*0.0455}px` }
             : { display:'-webkit-box', WebkitLineClamp:3, WebkitBoxOrient:'vertical',
                 fontFamily:<brand display face>, fontSize:W*0.0341, lineHeight:`${W*0.0455}px` })
     }}>{promptText}</span>
     {/* F only: two outlined round buttons (gradient ring, transparent centre), grouped left */}
     {/* send: AI circle, white glyph (IONOS paper-plane 50%, no leading icon) */}
   </div>
   ```

   **Every inset, gap and radius above is `W * ratio` in PX — never a CSS percentage.** A CSS
   percentage re-bases itself against a box you do not control, and this is the defect that shipped:

   * percentage `padding` resolves against the **containing block's** width on all four sides (not
     the element's own). This window is `position:absolute` under the root `AbsoluteFill`, so that
     block is the whole canvas — `4.94%` paints ~63px per side on a 1280px canvas instead of ~24px,
     which is the over-padded, content-as-a-centred-island card production actually delivered.
   * percentage `gap` resolves against the element's own CONTENT box, so it drifts with the padding,
     and in a column whose height is `auto` it collapses to 0.
   * percentage `borderRadius` resolves horizontally against width but vertically against height,
     turning one measured corner into an ellipse.

   `prompt-full`'s inset is still ONE value on all four sides, because the design measures it
   uniform — deriving separate horizontal and vertical insets is what makes the card look skewed.

   | | `prompt-simple` | `prompt-full` |
   |---|---|---|
   | shape | pill bar, one line of text | rounded card, up to 3 lines |
   | controls | ONE send circle (IONOS `H*0.786`, STRATO `80.6%`), **fully inside the bar** | row `justifyContent:'space-between'`: two outlined buttons `W*0.0833` grouped left with `gap:W*0.0154`, send button `W*0.084` right |
   | surface | IONOS solid `#FFFFFF` + AI glow `0 0 24px rgba(215,70,245,.35)`; STRATO glass | same |

   Only STRATO's window is glass, a narrow exception to the opaque Floating Highlight rule; IONOS's is solid. Text colour, gradient and
   faces are brand values from the brand's AI rule (e.g. `ionos/product-pop-out/prompt-window.md`),
   never invented here. On the import path the component applies them.

   **(c) `generic` — a content-shaped accent** (every non-AI showroom). The contract gives an
   anchor and a `maxBox` CEILING, not a footprint. Choose the element's own size from the content
   you are rendering: it must fit inside `maxBox` and **MUST NOT fill it**. A value callout, a
   two-word chip (`KitPill`), a one-line status row and a compact card (`KitCard`) are all correct — whichever the content
   actually is. What is wrong is defaulting to a box-filling card regardless of content.

   In all present cases: anchored bottom-left, popping outside the interface's LEFT edge, never
   over the frame's center, never over the character's face-safe box. Chrome follows the
   Floating Highlight Card template (the direction skill's floating-highlight rule): plain neutral shadow, no AI
   glow on the chrome; hand-built panels borderless, a `KitCard` surface per that file's
   KitCard exception (its surface and 1px border accepted).
5. **AI styling (when this is an AI feature)** — the CTA/Publish action is
   `<KitButton concept="ai" icon={sparkles} …/>` (its glow is the `glow` prop, never drawn on the
   highlight chrome), the prompt window carries its own AI styling (`PromptWindow`, or the
   fallback above), and the AI marker is the filled-sparkles icon. Not an AI feature → a brand
   `KitButton` (no `concept="ai"`), no AI gradient or glow anywhere.
