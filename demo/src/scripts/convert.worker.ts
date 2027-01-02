import { htmlToMarkdown } from 'astro-agent-markdown/convert';
import { countTokens } from 'gpt-tokenizer/encoding/o200k_base';
import type { ConvertRequest, ConvertResponse } from './messages';

// Text such as `<|endoftext|>` is ordinary text here, not a control token.
const count = (text: string) => countTokens(text, { disallowedSpecial: new Set() });

async function convert({ id, html, url }: ConvertRequest): Promise<ConvertResponse> {
	try {
		const page = await htmlToMarkdown(html, { url: url || undefined });
		if (!page) return { id, status: 'skipped' };
		const { markdown } = page;
		return { id, status: 'converted', markdown, htmlTokens: count(html), markdownTokens: count(markdown) };
	} catch (error) {
		return { id, status: 'failed', message: error instanceof Error ? error.message : String(error) };
	}
}

self.addEventListener('message', async ({ data }: MessageEvent<ConvertRequest>) => {
	self.postMessage(await convert(data));
});
