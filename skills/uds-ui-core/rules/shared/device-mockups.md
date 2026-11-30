---
styles: [mockup-listed]
---

# Device mockups

A `[mockup]` is a transparent device frame (only the bezel is opaque). With one listed, never draw a device or bezel by hand.

- Slot: the content (an app window, a screen) sits absolutely at the `screen=` slot itself (x, y, w, h of the mockup's box) at the slot's size, never in a clipping or padded wrapper, and bleeds ~1.5 % of its short side under the bezel.
- Layers: the PNG sits ABOVE the content (higher `zIndex`); a card, pill or tile overlapping the device sits above the PNG.
- Corners: on a tablet the bezel covers the glass corners and the content stays square. On a phone, round the content's corners ~11 % of its short side and keep text and logos clear of the rounded corners.
- Crop: the canvas edge may cut the device; on a small, extra-wide or extra-tall canvas it is expected to, so only the important part shows. The part that carries the moment stays inside the canvas.
