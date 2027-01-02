import { resolveConversion } from './core/conversion.js';
import { createConverter, type MarkdownPage } from './core/converter.js';
import { createPageUrl } from './core/urls.js';
import type { AgentMarkdownOptions } from './options.js';

export type { MarkdownPage } from './core/converter.js';
export type { PageMetadata } from './core/metadata.js';

export type HtmlToMarkdownOptions = Pick<
	AgentMarkdownOptions,
	| 'contentSelector'
	| 'removeSelectors'
	| 'keepSelectors'
	| 'defaultRemoveSelectors'
	| 'includeNoindex'
	| 'frontmatter'
	| 'jsonLd'
	| 'absoluteUrls'
	| 'markdown'
	| 'rehypePlugins'
	| 'remarkPlugins'
	| 'transform'
> & {
	/** URL of the page, used to resolve relative links. */
	url?: string | URL;
};

/**
 * The `htmlToMarkdown` of the main entry point for browsers and edge runtimes:
 * without Node.js APIs and Astro, and without validation of the options.
 */
export async function htmlToMarkdown(html: string, options: HtmlToMarkdownOptions = {}): Promise<MarkdownPage | null> {
	const { url, ...rest } = options;
	const { conversion, hooks } = resolveConversion(rest);
	const pageUrl = url ? new URL(url) : createPageUrl('/', undefined);
	const page = await createConverter(conversion, hooks)({ html, pathname: pageUrl.pathname, url: pageUrl });
	return page && { markdown: page.markdown, metadata: page.metadata };
}
