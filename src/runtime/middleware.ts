import { config, isDev, pageRoutes } from 'virtual:astro-agent-markdown/config';
import type { MiddlewareHandler } from 'astro';
import { createRequestHandler } from '../core/http.js';
import { notFound, renderMarkdown } from './extension.js';

const handler = createRequestHandler(config);

/**
 * Negotiates Markdown for on-demand rendered pages and advertises it on HTML
 * responses. `/page.md` requests are served by the injected endpoint, or here
 * when a dynamic page route such as `/blog/[slug]` captures them first;
 * prerendered pages by the files generated at build time and the dev server
 * by its own middleware.
 */
export const onRequest: MiddlewareHandler = async (context, next) => {
	if (isDev || context.isPrerendered) return next();

	const match = handler.match(context.url, context.request.headers.get('accept'));
	if (match?.via === 'accept') return handler.toMarkdownResponse(await next(), match);
	if (match) {
		const isCaptured = pageRoutes.some(({ pattern }) => pattern === context.routePattern);
		if (!isCaptured) return next();
		return (await renderMarkdown(context, handler, match, config.base, pageRoutes)) ?? notFound();
	}
	return handler.decorateHtmlResponse(await next(), context.url);
};
