import { defineConfig } from 'vitest/config'

/**
 * The render tests, and only those.
 *
 * The host half is covered by `node --test` (`npm test`); this configuration
 * exists for the browser half, which needs a DOM and a React runtime to say
 * anything at all. Splitting the two keeps the fast suite fast.
 */
export default defineConfig({
  test: {
    include: ['test/render/**/*.test.mjs'],
    environment: 'jsdom',
    globals: false,
    reporters: 'default',
  },
})
