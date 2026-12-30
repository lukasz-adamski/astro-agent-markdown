import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'astro';
import type { Element, Root } from 'hast';
import { select } from 'hast-util-select';
import rehypeParse from 'rehype-parse';
import { unified } from 'unified';
import { SKIP, visit } from 'unist-util-visit';
import { beforeAll, describe, expect, it } from 'vitest';

const root = fileURLToPath(new URL('../fixtures/starlight/', import.meta.url));
const read = (path: string) => readFile(new URL(`../fixtures/starlight/dist/${path}`, import.meta.url), 'utf8');

describe('Starlight components', () => {
	let markdown: string;

	beforeAll(async () => {
		await build({ root, logLevel: 'silent' });
		markdown = await read('index.md');
	});

	it('loses no text', async () => {
		const tree = unified()
			.use(rehypeParse)
			.parse(await read('index.html'));
		const expected = readerTexts(tree);
		expect(expected).toContain('Works with workspaces.');
		const words = normalize(markdown);
		expect(expected.filter((text) => !words.includes(normalize(text)))).toEqual([]);
	});

	it('labels every tab panel', () => {
		expect(markdown).toMatch(
			/\*\*npm\*\*[^*]*```sh\nnpm install acme\n```\n\n\*\*pnpm\*\*[^*]*```sh\npnpm add acme\n```/,
		);
		expect(markdown).not.toContain('#tab-panel');
	});

	it('separates the parts of file trees and link cards', () => {
		expect(markdown).toContain('astro.config.mjs the **main** config');
		expect(markdown).toContain('- Directory src\n');
		expect(markdown).toContain('- Directory docs/ Collapsed folder\n');
		expect(markdown).toContain('[Guides](https://example.com/guides/) Learn the basics.');
	});

	it('keeps steps, asides and task lists', () => {
		expect(markdown).toContain('1. Create a project.\n\n2. Deploy it.');
		expect(markdown).toContain('> **Hint**\n>\n> Use the preview.');
		expect(markdown).toContain('- [x] Written\n- [ ] Reviewed');
	});
});

/** Text of the content meant for readers, including text hidden until a click. */
function readerTexts(tree: Root): string[] {
	const content = select('.sl-markdown-content', tree) as Element;
	const texts: string[] = [];
	visit(content, (node) => {
		if (node.type === 'element') {
			const isControl = ['button', 'script', 'style', 'svg'].includes(node.tagName);
			if (isControl || node.properties.ariaHidden === 'true') return SKIP;
		}
		if (node.type === 'text' && node.value.trim()) texts.push(node.value.trim());
		return undefined;
	});
	return texts;
}

/** Drops Markdown escapes and collapses whitespace. */
function normalize(text: string): string {
	return text.replace(/\\/g, '').replace(/\s+/g, ' ');
}
