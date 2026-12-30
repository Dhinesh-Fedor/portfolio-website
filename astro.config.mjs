import { defineConfig } from 'astro/config';

// GitHub Pages serves the site from a folder, so the workflow sets these. On your own computer it is just "/".
export default defineConfig({
  site: process.env.SITE_URL,
  base: process.env.BASE_PATH ?? '/',
  devToolbar: { enabled: false },
});
