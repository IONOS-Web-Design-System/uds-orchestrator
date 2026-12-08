import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['product-pop-out/__tests__/**/*.test.ts', 'strato-stage/__tests__/**/*.test.ts'],
    // T12 F7: lets the plain-function calls of the windows (no React render) read the inset context's default.
    setupFiles: ['./vitest.setup.ts'],
  },
});
