import type {
	AgentMarkdownOptions,
	ConversionHooks,
	ConversionOptions,
	FrontmatterField,
	MarkdownFormatOptions,
} from '../options.js';
import { DEFAULT_CONTENT_SELECTORS, DEFAULT_KEEP_SELECTORS, DEFAULT_REMOVE_SELECTORS } from './selectors.js';

const DEFAULT_FRONTMATTER: FrontmatterField[] = ['title', 'description', 'url', 'image'];
const DEFAULT_MARKDOWN_FORMAT: MarkdownFormatOptions = { bullet: '-', rule: '-' };

/** Fills in the defaults of the conversion options, without validating them. */
export function resolveConversion(options: AgentMarkdownOptions): {
	conversion: ConversionOptions;
	hooks: ConversionHooks;
} {
	const defaults = options.defaultRemoveSelectors !== false;
	return {
		conversion: {
			contentSelectors: toArray(options.contentSelector ?? DEFAULT_CONTENT_SELECTORS),
			removeSelectors: [...(defaults ? DEFAULT_REMOVE_SELECTORS : []), ...(options.removeSelectors ?? [])],
			keepSelectors: [...(defaults ? DEFAULT_KEEP_SELECTORS : []), ...(options.keepSelectors ?? [])],
			frontmatter: resolveFrontmatter(options.frontmatter),
			includeNoindex: options.includeNoindex ?? false,
			jsonLd: options.jsonLd ?? true,
			absoluteUrls: options.absoluteUrls ?? true,
			markdown: { ...DEFAULT_MARKDOWN_FORMAT, ...options.markdown },
		},
		hooks: {
			rehypePlugins: options.rehypePlugins,
			remarkPlugins: options.remarkPlugins,
			transform: options.transform,
		},
	};
}

function toArray<T>(value: T | T[]): T[] {
	return Array.isArray(value) ? value : [value];
}

function resolveFrontmatter(value: AgentMarkdownOptions['frontmatter']): FrontmatterField[] {
	if (value === false) return [];
	if (value === undefined || value === true) return DEFAULT_FRONTMATTER;
	return [...new Set(value)];
}
