import { htmlToMarkdown as convert, type HtmlToMarkdownOptions } from './convert.js';
import type { MarkdownPage } from './core/converter.js';
import { resolveOptions } from './options.js';

export type { HtmlToMarkdownOptions } from './convert.js';
export type { MarkdownPage } from './core/converter.js';
export type { PageMetadata } from './core/metadata.js';
export { prefersMarkdown } from './core/negotiation.js';
export { DEFAULT_CONTENT_SELECTORS, DEFAULT_KEEP_SELECTORS, DEFAULT_REMOVE_SELECTORS } from './core/selectors.js';
export { default } from './integration.js';
export type {
	AgentMarkdownOptions,
	CloudflareOptions,
	ContentSignal,
	FrontmatterField,
	LlmsFullTxtOptions,
	LlmsTxtEntry,
	LlmsTxtLocaleOptions,
	LlmsTxtOptions,
	LlmsTxtPage,
	LlmsTxtSection,
	MarkdownFormatOptions,
	MarkdownTransform,
	TransformContext,
} from './options.js';

/**
 * Converts an HTML document with the same pipeline as the integration.
 * Resolves to `null` for redirects, pages opted out with `data-markdown-ignore`
 * or `noindex` and pages where no content selector matches. Rejects invalid
 * options with the same messages as the integration.
 */
export async function htmlToMarkdown(html: string, options: HtmlToMarkdownOptions = {}): Promise<MarkdownPage | null> {
	const { url, ...rest } = options;
	resolveOptions(rest);
	return convert(html, options);
}
