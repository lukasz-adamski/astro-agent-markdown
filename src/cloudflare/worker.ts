import { appendVary, isHtml } from '../core/headers.js';
import { type BuildFormat, fromMarkdownPath, stripBase, type TrailingSlash, toPagePath } from '../core/routing.js';
import { type AssetsBinding, type ServeMarkdownOptions, serveMarkdown } from '../core/serve-markdown.js';

export { type AssetsBinding, serveMarkdown };

export interface MarkdownWorkerOptions extends ServeMarkdownOptions {
	/** Astro `trailingSlash`, for the canonical link of `.md` files. @default 'ignore' */
	trailingSlash?: TrailingSlash;
	/** Astro `build.format`, for the canonical link of `.md` files. @default 'directory' */
	buildFormat?: BuildFormat;
	/** Name of the static assets binding in the Wrangler configuration. @default 'ASSETS' */
	binding?: string;
}

/**
 * Completes the headers of a static asset response:
 * - `Vary: Accept` on HTML, so caches keep HTML and Markdown apart;
 * - `charset=utf-8` on Markdown and plain text files, which static assets
 *   serve without a charset;
 * - a canonical `Link` from a `.md` file to its HTML page.
 */
export function decorateResponse(request: Request, response: Response, options: MarkdownWorkerOptions = {}): Response {
	if (!response.ok) return response;
	const html = isHtml(response);
	const type = response.headers.get('content-type') ?? '';
	const text = /^text\/(?:markdown|plain)\b/i.test(type);
	if (!html && !text) return response;

	const headers = new Headers(response.headers);
	if (html) appendVary(headers, 'Accept');
	if (text && !/;\s*charset=/i.test(type)) headers.set('content-type', `${type}; charset=utf-8`);
	const canonical = text && canonicalUrl(request, options);
	if (canonical) headers.append('link', `<${canonical}>; rel="canonical"`);
	return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

/**
 * Creates a Worker serving static assets with Markdown content negotiation.
 * Other responses go through `decorateResponse`.
 */
export function createMarkdownWorker(options: MarkdownWorkerOptions = {}): {
	fetch(request: Request, env: Record<string, unknown>): Promise<Response>;
} {
	const binding = options.binding ?? 'ASSETS';
	return {
		async fetch(request, env) {
			const assets = env[binding] as AssetsBinding | undefined;
			if (!assets) {
				throw new Error(`[astro-agent-markdown] The "${binding}" static assets binding is not configured.`);
			}

			const markdown = await serveMarkdown(request, assets, options);
			if (markdown) return markdown;
			return decorateResponse(request, await assets.fetch(request), options);
		},
	};
}

/** URL of the HTML page of a requested `.md` file. */
function canonicalUrl(request: Request, options: MarkdownWorkerOptions): string | undefined {
	const { base = '/', outputPath = 'sibling', trailingSlash = 'ignore', buildFormat = 'directory' } = options;
	const url = new URL(request.url);
	const pathname = stripBase(url.pathname, base);
	if (pathname === undefined || !pathname.endsWith('.md')) return undefined;
	const page = toPagePath(fromMarkdownPath(pathname), { base, outputPath, trailingSlash, buildFormat });
	return new URL(page, url).href;
}
