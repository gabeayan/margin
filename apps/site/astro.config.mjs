import sitemap from '@astrojs/sitemap';
import { defineConfig } from 'astro/config';

// Served at MARGIN_BASE (DECISIONS D-004); SITE_URL is the Pages origin used for canonical and sitemap URLs.
const base = (process.env.MARGIN_BASE ?? '/').replace(/\/?$/, '/');
const site = process.env.SITE_URL ?? 'https://gabeayan.github.io';

export default defineConfig({
  site,
  base,
  trailingSlash: 'always',
  outDir: 'dist',
  integrations: [sitemap({ filter: (page) => !page.includes('/404') && !page.includes('/stats') })],
  image: { service: { entrypoint: 'astro/assets/services/noop' } },
  build: { inlineStylesheets: 'always' },
  vite: { server: { fs: { allow: ['../..'] } } },
});
