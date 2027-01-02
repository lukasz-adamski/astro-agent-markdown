import { defineConfig } from 'astro/config';
import agentMarkdown from 'astro-agent-markdown';
import { defaultClientConditions } from 'vite';

export default defineConfig({
	site: 'https://lukasz-adamski.github.io',
	base: '/astro-agent-markdown',
	trailingSlash: 'always',
	// The Content-Security-Policy in Layout.astro forbids inline scripts and styles.
	build: { inlineStylesheets: 'never' },
	vite: {
		build: { assetsInlineLimit: 0 },
		worker: { format: 'es' },
		// The converter runs in a Web Worker, where the `browser` build of a dependency fails: it needs `document`.
		resolve: { conditions: ['worker', ...defaultClientConditions] },
	},
	integrations: [agentMarkdown({ llmsTxt: true })],
});
