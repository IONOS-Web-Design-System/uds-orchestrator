# IONOS illustration templates

Fixed-geometry building blocks for the IONOS illustration legs (Figma "Assets for AI",
`StkUOHcGRMDXOZWT0E2nft`). **Geometry closed, content open**: padding, radius, fills, type and
shadows live inside the template; the caller supplies only the enumerated props (copy, size,
state) and the placement. There is no `style`, `className`, `height` or padding passthrough.

Colours are hardcoded hex from the sheet (the Figma token name sits in a comment); shared values
are in `tokens.ts`, shared pieces (skeleton bars, flat icons, AI text lines) in `parts.tsx`. `BadgeSlot` (the ai-badge) renders in any host, even a 0x0 anchor: it opts out of preflight's `img { max-width: 100% }`.
The thinking lines animate themselves: `AiTextLines`, and so `AiThinkingCard` (process) and `InlineAiThinking`,
run one frame-driven shimmer, `useAiShimmer()` in `parts.tsx` (no CSS animation, export-safe): a cosine
ping-pong over whole ≥ 24-frame cycles in the thinking beat (the card 15 % → 45 % of the clip, the inline
block 25 % → 45 %, `AI_THINKING_FROM`), exactly 0 (the sheet gradient) outside it, in the Hold and on the
still (`ionos/small-format-motion.md` §3/§5). Omit `shimmer`; a number 0..1 only freezes the lines
(`shimmer={0}` = the sheet gradient).
The wrapping labels hyphenate German copy: `AiTile` M's two-line label and the `AiThinkingCard` title get soft hyphens
(U+00AD) from `hyphenate.ts`, Liang's algorithm over the vendored TeX patterns `hyphenPatternsDe.ts` (hyph-de-1996,
2024-02-28, MIT, ~270 KB of data). CSS `hyphens: auto` cannot do it: agent-svc's Chromium runs with
`--disable-component-update`, so it has no hyphenation dictionaries. The language is the `lang` prop, else the render's
`market` (agent-svc's input props, so a re-render follows its market), else German; only German is hyphenated. One-line
labels (AiTile L, the button, URL and app name) keep their ellipsis. agent-svc's SVG capture draws a soft hyphen where a
line broke at it (capture `charRect`), so the SVG matches the raster.
`SubContentCard` stretches its children to the inner width (width − 40). `IllustrationButton` trims its label
to cap height (`text-box: trim-both cap alphabetic`, as the sheet's leading trim) and centres it on both axes.
`README.md` is not copied into render workspaces, so it costs no prompt budget. The prompt window
is one level up (`../PromptWindow.tsx`, Figma `770:9547` / `398:4489`).

| Template | Props | Figma node |
|---|---|---|
| `BrowserWindow` | `url`, `width`, `height`, `children?` | `770:9491` |
| `AppWindow` | `productName`, `width`, `height`, `children?` | `770:9486` |
| `AiThinkingCard` | `state` (`'process' \| 'result'`), `title`, `width?` (280), `badgeSrc?`, `shimmer?` (omit: animated), `lang?` (omit: the market), `children?` | `770:9525` (process), `770:9531` (result) |
| `SubContentCard` | `tone` (`'dark' \| 'light'`), `width?` (260), `children?` | `770:9520` (dark), `770:9510` (light) |
| `InlineAiThinking` | `focused`, `width?` (260), `badgeSrc?`, `shimmer?` (omit: animated) | `770:9557`, focused `770:9554` |
| `AiTile` | `size` (`'m' \| 'l'`), `label`, `icon?`, `lang?` (omit: the market) | `765:741` (M `765:742`, L `765:746`) |
| `IllustrationButton` | `size` (`'s' \| 'm'`), `label`, `icon?`, `concept?` (`'default' \| 'ai'`), `press?` (0..1) | `772:9583` |
