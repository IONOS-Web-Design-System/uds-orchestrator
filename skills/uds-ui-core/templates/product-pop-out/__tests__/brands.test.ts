import { describe, it, expect } from 'vitest';
import { PROMPT_WINDOW_BRANDS, AI_GRADIENT_ANGLE_DEG, aiGradient } from '../promptWindow.brands';

describe('promptWindow.brands', () => {
  it('uses the 45deg AI gradient — never 135deg', () => {
    // Two shipped rules disagreed; 45deg is confirmed by ionos-ai-features.md AND by
    // pixel-sampling prod run 2ded5927 (blue strongest bottom-left). See spec section 5b.
    // Still what prompt-full's ring buttons and AiIcon paint; the IONOS send circle is
    // Visual/KI-Senden at the sheet's 59.47° (ionos/tokens.ts IONOS_AI_GRADIENT).
    expect(AI_GRADIENT_ANGLE_DEG).toBe(45);
    expect(aiGradient('ionos')).toBe('linear-gradient(45deg, #095BB1, #D746F5)');
    expect(aiGradient('ionos')).not.toContain('135deg');
  });

  it('carries the 770:9547 IONOS surface, face and glow on both variants', () => {
    const b = PROMPT_WINDOW_BRANDS.ionos;
    // `surface/base` #FFFFFF, Overpass everywhere (the sheet), no backdrop blur: the old 0.88
    // glass + blur(14px) is gone, and `prompt-simple` is no longer Open Sans.
    expect(b.simple).toEqual({ surface: '#FFFFFF', face: 'Overpass' });
    expect(b.full).toEqual({ surface: '#FFFFFF', face: 'Overpass' });
    expect(b.text).toBe('#001B41');                                  // `text/base`
    // `elevation/ai-glow-hell (Vorschlag)`: #D746F5 α0.35, 0/0, blur 24, spread 0.
    expect(b.shadow).toBe('0px 0px 24px 0px rgba(215,70,245,0.35)');
  });

  it('never exposes the retired purple-500', () => {
    expect(JSON.stringify(PROMPT_WINDOW_BRANDS)).not.toContain('#B410E7');
  });

  it('no longer carries the retired off-white card surface', () => {
    // #F5F5F5 was `prompt-full`'s old surface. It must not survive anywhere — including in a ring
    // button's padding-box layer, which reads `full.surface` rather than a literal of its own.
    expect(JSON.stringify(PROMPT_WINDOW_BRANDS)).not.toContain('#F5F5F5');
  });

  it('IONOS is opaque with no blur — a blur behind an opaque surface would be a no-op', () => {
    // The previous material (translucent 0.88 + blur 14) was the designer's "real glass" ask;
    // the redrawn window (770:9547) is solid. Neither variant may carry a blur or a glass alpha.
    const b = PROMPT_WINDOW_BRANDS.ionos;
    for (const variant of [b.simple, b.full] as const) {
      expect('blurPx' in variant).toBe(false);
      expect(variant.surface).not.toMatch(/rgba/);
    }
    expect(JSON.stringify(b)).not.toContain('0.88');
  });
});
