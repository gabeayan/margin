import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// The tool is served at `${MARGIN_BASE}app/` (DECISIONS D-004). MARGIN_BASE defaults to '/'.
const base = (process.env.MARGIN_BASE ?? '/').replace(/\/?$/, '/');

export default defineConfig({
  base: `${base}app/`,
  plugins: [react()],
  build: { outDir: 'dist', emptyOutDir: true, target: 'es2022' },
  server: { fs: { allow: ['../..'] } },
});
