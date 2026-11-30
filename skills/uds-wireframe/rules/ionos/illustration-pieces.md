---
small: true
styles: [plain, opaque-embed]
---

# IONOS chat, status and result pieces; device mockups

With `small-format.md`: these pieces sit inside its four layouts and never add a layout, a second focus or a marker.

## When

- `ChatBubble`: a chat context (a chatbot, a reply, messages). `from="self"` is the person's message, `from="ai"` the AI's reply, which sits on the right; self first, the reply last. On a brand (non-AI) feature the reply is a `from="self"` bubble too, never `from="ai"`. `text` only when the body quotes the message, verbatim; else omit it.
- `StatusPill`: a small element showing one status the body states. It floats on the focused element's edge or beside it, never inside a card's body. One pill; a second only for a status the body words apart, never one word for two states. `label` = that word, verbatim, one of the labels; `tone="success"` for a done state, else `"neutral"` (pending: a clock `icon`); `size="s"`, or `"l"` when the pill is the moment.
- `ResultCard`: the finished deliverable that ends the moment (a logo, page, report, variants), not a thinking card. `title`, `subtitle` verbatim from the body, else skeleton; both count toward the 3 labels.

## In the layouts

- Key moment: bubbles are the focused card's `children`; an AI reply is the result its thinking lines turn into. The pill floats on the focused card's top edge, clear of the ai-badge's corner. The result card overlaps the focused card's lower edge, offset left.
- Moment in app: bubbles inside the window; a pill or result card overlaps the window's edge away from the ai-tile, above a mockup's PNG.
- Floating pieces: a pill at the last item pill's right end. Icon story: none.
- At most one result card. A pill or card that is the result lands in the moment's result beat, no overshoot.

## AI colour

None is an AI marker: the one marker stays section 6's. The AI bubble's gradient is AI-generated content and may sit beside the marker. The pill and the result card never take AI colour or glow.

## Device mockups (moment in app)

The device the copy names or implies wins; else the screen decides.
- Phone: a phone app, a call screen, a chat, an inbox or a short list. The flat phone; the realistic one only in a photo-like or hybrid context.
- Tablet, or a dashboard, a table, a website or a calendar week: an iPad (the 11-inch by default), landscape for those four; portrait for a list, a chat, an inbox or a phone-like app.
- Laptop, or no mockup of that device listed: the bare `AppWindow` (an iPad never stands in for a phone).
- Of several, the one whose shape lets the canvas edge cut it.

`<AppWindow device>` goes absolutely at the slot itself (the `screen=` x, y, w, h of the mockup's box), never in a clipping or padded wrapper; `width`, `height` are the slot's. It fills the slot edge to edge (square on a tablet, round on a phone) and bleeds under the bezel; the PNG above it (higher zIndex) masks the corners. The ai-tile overlaps its edge above the PNG.
