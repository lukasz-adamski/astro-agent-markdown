import { readFile, writeFile } from 'node:fs/promises';

/**
 * Appends a block to a text file such as `_headers`, creating the file when
 * needed. The first line identifies the block: a file containing it is left alone.
 */
export async function appendBlock(file: URL, block: string): Promise<void> {
	const current = await readText(file);
	const [marker = ''] = block.split('\n');
	if (current?.split(/\r?\n/).includes(marker)) return;
	await writeFile(file, current ? `${current.trimEnd()}\n\n${block}\n` : `${block}\n`);
}

export async function readText(file: URL): Promise<string | undefined> {
	return readFile(file, 'utf8').catch(() => undefined);
}

/** Rule setting `Content-Signal` on `.md` files, in the `_headers` syntax of Cloudflare and Netlify. */
export function contentSignalRule(contentSignal: string): string {
	return ['# astro-agent-markdown', '/*.md', `  Content-Signal: ${contentSignal}`].join('\n');
}
