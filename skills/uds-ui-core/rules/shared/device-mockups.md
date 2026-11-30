---
styles: [mockup-listed]
---

# Device mockups

A `[mockup]` is a transparent device frame; with one listed, never draw a device or bezel by hand.

- Box: the mockup's box keeps the PNG's own aspect (its `size=`), scaled as a whole, never stretched to the canvas. `screen=` is its screen slot: x, y, w, h in % of the box.
- Slot: the screen content sits absolutely at the slot itself at its size, never in a clipping or padded wrapper, bleeding ~1.5 % of its short side under the bezel.
- Layers: the PNG sits ABOVE the content (higher `zIndex`); a card, pill or tile overlapping the device sits above the PNG.
- Corners: square on a tablet (the bezel covers the glass corners); on a phone rounded ~11 % of the short side, with text and logos clear of the rounded corners.
- Crop: the canvas edge may cut the device; on a small, extra-wide or extra-tall canvas it is expected to, so only the important part shows. The part carrying the moment stays inside the canvas.
