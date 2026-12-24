import { defineConfig } from 'vitest/config';

// base './' => toimii GitHub Pagesin alipolulla (käyttäjä.github.io/repo/)
export default defineConfig({
  base: './',
  test: { environment: 'node' },
});
