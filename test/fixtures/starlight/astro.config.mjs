import starlight from '@astrojs/starlight';
import { defineConfig } from 'astro/config';
import agentMarkdown from '../../../dist/index.js';

export default defineConfig({
	site: 'https://example.com',
	integrations: [starlight({ title: 'Fixture', pagefind: false }), agentMarkdown()],
});
