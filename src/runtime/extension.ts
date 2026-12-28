import type { APIContext } from 'astro';
import type { MarkdownMatch, RequestHandler } from '../core/http.js';
import { decodePathname, stripBase } from '../core/routing.js';

export interface PageRoute {
	/** Route pattern as reported by `context.routePattern`, e.g. `/blog/[slug]`. */
	pattern: string;
	/** Matched against decoded pathnames without `base`. */
	regex: RegExp;
	prerendered: boolean;
}

/**
 * Renders the page of a `/page.md` request and converts it. Resolves to `null`
 * when no on-demand page serves the path. The rewrite runs the project's
 * middleware again for the page URL, so access checks apply to it.
 */
export async function renderMarkdown(
	context: APIContext,
	handler: RequestHandler,
	match: MarkdownMatch,
	base: string,
	routes: PageRoute[],
): Promise<Response | null> {
	const pathname = stripBase(decodePathname(match.pageUrl.pathname), base);
	if (!pathname) return null;
	// The first match serves the page. Prerendered pages can't be rendered here: Astro rejects the rewrite.
	const route = routes.find(({ regex }) => regex.test(pathname));
	if (!route || route.prerendered) return null;
	return handler.toMarkdownResponse(await context.rewrite(match.pageUrl), match);
}

export function notFound(): Response {
	return new Response('Not Found', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
}
