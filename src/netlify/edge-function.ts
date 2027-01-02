import { type AssetsBinding, type ServeMarkdownOptions, serveMarkdown } from '../core/serve-markdown.js';

/**
 * Creates a Netlify Edge Function answering `Accept: text/markdown` with the
 * Markdown file of the page. Other requests continue to the site: the function
 * resolves to `undefined`.
 */
export function createEdgeFunction(
	options: ServeMarkdownOptions = {},
): (request: Request) => Promise<Response | undefined> {
	return async (request) => (await serveMarkdown(request, site, options)) ?? undefined;
}

/**
 * Reads static files through a new request to the site. `fetch` decodes the
 * body but keeps the headers describing the encoded one, so they are removed.
 * `Accept-Encoding` is left to `fetch`, which only asks for what it can decode.
 */
const site: AssetsBinding = {
	async fetch(request) {
		const forwarded = new Request(request);
		forwarded.headers.delete('accept-encoding');
		const response = await fetch(forwarded);
		const headers = new Headers(response.headers);
		headers.delete('content-encoding');
		headers.delete('content-length');
		return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
	},
};
