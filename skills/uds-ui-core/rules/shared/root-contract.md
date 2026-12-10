# Remotion template contract (all brands)

## VariantProps — The Only Props Interface

The template ships with a fixed `VariantSchema` in `src/schema.ts`. Your `MyComposition` component **must use `VariantProps` as its props type** — do not invent custom prop types or add fields to the schema.

```tsx
import { type VariantProps } from './schema';

// ✅ CORRECT — use the template's type directly
export const MyComposition: React.FC<VariantProps> = ({
  brand, platform, colorScheme, texts, imageSlug, transparent,
}) => {
  // ...
};
```

**❌ NEVER do this — custom prop types break the Root.tsx `<Composition>` typing:**
```tsx
// ❌ Inventing props not in VariantSchema:
type MyCompositionProps = { tone: string; generatedText: string };
export const MyComposition: React.FC<MyCompositionProps> = ({ tone, generatedText }) => { ... };

// ❌ Extending or partially redefining VariantProps:
type MyCompositionProps = { textToType: string };
```

## Available Props

| Prop | Type | Purpose |
|---|---|---|
| `variantId` | `string` | Variant identifier (`"v1"`) — required in `DEFAULT_PROPS` |
| `brand` | `enum` | Active brand (ionos, strato, fasthosts, ...) |
| `platform` | `"comfortable" \| "compact"` | UDS spacing scale |
| `colorScheme` | `"light" \| "dark"` | Root colour mode |
| `texts` | `Record<string, string>` | ALL readable copy, keyed by slot (`texts.cta`, `texts.navItem`, …) |
| `market` | `string` (optional) | Market code ("de", "en", …) |
| `imageSlug` | `string` (optional) | Asset filename slug — resolves via `staticFile(imageSlug + '.png')` |
| `transparent` | `boolean` (optional) | Renderer-set; the root background is `transparent ? 'transparent' : <canvas bg>` |

## Protected template files — Do Not Emit

Three files are owned by the template and must **never** appear in your output. The pipeline silently drops them if emitted, so any changes you write will be lost:

| File | Why protected |
|---|---|
| `src/schema.ts` | Defines `VariantSchema` / `VariantProps` — the pipeline contract. A single wrong Zod call here (`z.record(z.string())` instead of `z.record(z.string(), z.string())`) collapses `texts` to `{}` and cascades TypeScript errors into every prop access in `Composition.tsx`. |
| `src/index.ts` | Bundle entry point: it registers `RemotionRoot` from `./Root` and hosts `loadBrandFonts()` — dropping it causes all renders to use system fallback fonts. |
| `src/index.css` | UDS + Tailwind CSS import order is load-order-sensitive; reordering silently breaks token resolution. |

**Only write `src/Composition.tsx`, `src/Root.tsx`, and any helper files you create.**

## Root.tsx — Write It in Exactly This Shape

Write `src/Root.tsx` for every job, alongside `src/Composition.tsx`. It registers the one composition and exports `RemotionRoot`. `./schema` exports exactly two names, `VariantSchema` (capital V) and `VariantProps`; import them as written here:

```tsx
import { Composition } from 'remotion';
import { MyComposition } from './Composition';
import { VariantSchema, type VariantProps } from './schema';

// `satisfies` validates against VariantProps at the definition site while
// preserving literal types. Do NOT change this to `: VariantProps` or drop
// the annotation entirely — without it TypeScript widens the brand literal to
// string and errors at the <Composition> call with "Type 'string' is not
// assignable to type …".
const DEFAULT_PROPS = {
  variantId: 'v1',         // required: leaving it out fails tsc
  brand: '{brand}',        // replace {brand} with this render's brand literal
  platform: 'comfortable',
  colorScheme: 'light',
  texts: {
    // every slot the composition reads: a flat slot → string object
  },
  market: 'de',            // the first market
} satisfies VariantProps;

export const RemotionRoot: React.FC = () => (
  <Composition
    id="MyComposition"
    component={MyComposition}
    durationInFrames={150}  // the brief's duration × fps
    fps={30}
    width={1280}            // width and height: the brief's canvas
    height={720}
    defaultProps={DEFAULT_PROPS}
    schema={VariantSchema}
  />
);
```

The `schema` prop is what makes `component={MyComposition}` type-safe. If you define `MyComposition` with a props type other than `VariantProps`, TypeScript will error at the `component=` assignment in Root.tsx. **The fix is always to change your component's props type back to `VariantProps`** — never to add a type cast or `// @ts-ignore` in Root.tsx.

## TypeScript Error Triage

| Error | Cause | Fix |
|---|---|---|
| `'"./schema"' has no exported member named 'variantSchema'. Did you mean 'VariantSchema'?` | Guessed the schema's export name | `import { VariantSchema, type VariantProps } from './schema'` — those two names, exactly |
| `Property 'variantId' is missing in type … but required in type …` (in Root.tsx) | `DEFAULT_PROPS` left out a required field | Add `variantId: 'v1'`; `brand`, `platform`, `colorScheme` and `texts` are required too |
| `Type 'FC<X>' is not assignable to type 'LooseComponentType<Record<string, unknown>>'` | Component props type is not `VariantProps` | Change component to `React.FC<VariantProps>` |
| `Object literal may only specify known properties, and 'X' does not exist in type 'VariantProps'` | Added unknown prop to `defaultProps` in Root.tsx | Remove the prop; only standard `VariantProps` fields allowed |
| `Expected 2 type arguments, but got 1` | Tried to use `Composition<SomeType>` generic | Don't use generics on `<Composition>`; use `schema=` instead |
| `Module '"remotion"' has no exported member 'z'` | `z` (Zod) is not exported from `remotion` in this version | Import from `zod` directly: `import { z } from 'zod'` — never `import { z } from 'remotion'` |
| `Type 'string \| undefined' is not assignable to type 'string'` (on a `texts.<slot>` read) | `noUncheckedIndexedAccess` types every slot as `string \| undefined`; you passed one into a `string`-typed prop/attribute | Add `?? ''` at the use site, or destructure with defaults: `const { slot = '' } = texts` |
| **`Expected 2-3 arguments, but got 1` in `schema.ts` AND `Property 'X' does not exist on type '{}'` / `Type 'unknown' is not assignable to type 'ReactNode'` scattered across `Composition.tsx`** | Schema cascade: `schema.ts` was emitted with `z.record(z.string())` (1 arg). This Zod version requires 2: `z.record(z.string(), z.string())`. The broken schema causes `texts` to collapse to `{}`, making every prop access untyped. | **Do not emit `schema.ts`** — it is a protected file. Fix: delete your `schema.ts` output entirely and import `VariantProps` from the template's existing `./schema`. |
