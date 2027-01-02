import starlight from '@astrojs/starlight';
import { defineConfig } from 'astro/config';

// `run.js` sets these. Every integration runs with its default options.
const { INTEGRATION, OUT_DIR, CACHE_DIR } = process.env;
const { default: integration } = await import(INTEGRATION);

export default defineConfig({
	site: 'https://example.com',
	outDir: OUT_DIR,
	cacheDir: CACHE_DIR,
	integrations: [starlight({ title: 'Acme', pagefind: false }), integration()],
});
