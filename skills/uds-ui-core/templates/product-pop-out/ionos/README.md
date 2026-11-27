# IONOS illustration templates

Fixed-geometry building blocks for the IONOS illustration legs (Figma "Assets for AI",
`StkUOHcGRMDXOZWT0E2nft`). **Geometry closed, content open**: padding, radius, fills, type and
shadows live inside the template; the caller supplies only the enumerated props (copy, size,
state) and the placement. There is no `style`, `className`, `height` or padding passthrough.

Colours are hardcoded hex from the sheet (the Figma token name sits in a comment); shared values
are in `tokens.ts`, shared pieces (skeleton bars, flat icons, AI text lines) in `parts.tsx`. `BadgeSlot` (the ai-badge) renders in any host, even a 0x0 anchor: it opts out of preflight's `img { max-width: 100% }`.
`README.md` is not copied into render workspaces, so it costs no prompt budget. The prompt window
is one level up (`../PromptWindow.tsx`, Figma `770:9547` / `398:4489`).

| Template | Props | Figma node |
|---|---|---|
| `BrowserWindow` | `url`, `width`, `height`, `children?` | `770:9491` |
| `AppWindow` | `productName`, `width`, `height`, `children?` | `770:9486` |
| `AiThinkingCard` | `state` (`'process' \| 'result'`), `title`, `width?` (280), `badgeSrc?`, `shimmer?`, `children?` | `770:9525` (process), `770:9531` (result) |
| `SubContentCard` | `tone` (`'dark' \| 'light'`), `width?` (260), `children?` | `770:9520` (dark), `770:9510` (light) |
| `InlineAiThinking` | `focused`, `width?` (260), `badgeSrc?`, `shimmer?` | `770:9557`, focused `770:9554` |
| `AiTile` | `size` (`'m' \| 'l'`), `label`, `icon?` | `765:741` (M `765:742`, L `765:746`) |
| `IllustrationButton` | `size` (`'s' \| 'm'`), `label`, `icon?`, `concept?` (`'default' \| 'ai'`), `press?` (0..1) | `772:9583` |
