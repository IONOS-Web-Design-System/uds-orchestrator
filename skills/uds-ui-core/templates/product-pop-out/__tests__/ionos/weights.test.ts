import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

// R4 user ruling 2026-11-30: "no bold weight for Overpass font". Every IONOS piece is Overpass (tokens.FONT_FAMILY),
// and the font catalog (agent-svc's and the starter's) embeds only Overpass 400 and 600, so a 700 also never
// rendered as bold: it fell back to 600. The pieces say 600 where Figma says Bold.
const DIR = join(__dirname, '..', '..', 'ionos');

describe('IONOS pieces: no bold Overpass', () => {
  it('no template under ionos/ sets a font weight above 600', () => {
    const files = readdirSync(DIR).filter((f) => f.endsWith('.tsx'));
    expect(files.length).toBeGreaterThanOrEqual(8);
    for (const f of files) {
      const src = readFileSync(join(DIR, f), 'utf8');
      for (const m of src.matchAll(/fontWeight:\s*['"]?(\w+)/g)) {
        const w = m[1] === 'bold' ? 700 : m[1] === 'normal' ? 400 : Number(m[1]);
        expect(w, `${f}: fontWeight ${m[1]}`).toBeLessThanOrEqual(600);
      }
    }
  });
});
