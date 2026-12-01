// GitHub Pages serves a project site from /<repo-name>/, so the base path comes
// from the deploy workflow. Locally it falls back to the defaults below.
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: process.env.SITE_URL || 'https://example.github.io',
  base: process.env.BASE_PATH ?? '/future-cinema-2041',
  trailingSlash: 'ignore',
  build: { format: 'directory' },
  vite: { build: { chunkSizeWarningLimit: 900 } }, // three.js loads only on the Ultraray page
});
