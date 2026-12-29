// Three.js goes in its own cached chunk; index.html placeholders are filled from project.json.
import fs from 'fs';
import { defineConfig } from 'vite';
const P = JSON.parse(fs.readFileSync('public/data/project.json', 'utf8')), esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
export default defineConfig({
  build: { target: 'es2020', chunkSizeWarningLimit: 800, rollupOptions: { output: { manualChunks: id => /node_modules[\\/]three/.test(id) ? 'three' : undefined } } },
  plugins: [{ name: 'project-html', transformIndexHtml: h => h.replaceAll('%NAME%', esc(P.name)).replaceAll('%PLACE%', esc(P.place)).replaceAll('%LOAD%', P.colors.loading).replaceAll('%HI%', P.colors.highlight).replaceAll('%LANG%', P.lang || 'en').replaceAll('%LOGO%', P.logo ? '/' + P.logo : '').replaceAll('%ORIGIN%', host ? 'https://' + host : '') }],
});
