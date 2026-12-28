import { config, pageRoutes } from 'virtual:astro-agent-markdown/config';
import type { APIRoute } from 'astro';
import { createRequestHandler } from '../core/http.js';
import { notFound, renderMarkdown } from './extension.js';

const handler = createRequestHandler(config);

export const prerender = false;

/**
 * Serves `/page.md` for on-demand rendered pages by rendering and converting
 * `/page`. Markdown of prerendered pages is a static file served before routing.
 */
export const GET: APIRoute = async (context) => {
	const match = handler.match(context.url, null);
	const response = match && (await renderMarkdown(context, handler, match, config.base, pageRoutes));
	return response || notFound();
};
