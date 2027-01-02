import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { htmlToMarkdown } from '../../src/convert.js';
import { htmlToMarkdown as validated } from '../../src/index.js';

/** Packages a source file imports at runtime, directly or through other source files. */
function runtimeImports(file: URL, seen = new Set<string>()): Set<string> {
	const packages = new Set<string>();
	if (seen.has(file.href)) return packages;
	seen.add(file.href);
	const source = readFileSync(file, 'utf8');
	for (const [, specifier = ''] of source.matchAll(/^(?:import|export) (?!type\b)[^;]*?from '([^']+)';$/gm)) {
		if (!specifier.startsWith('.')) packages.add(specifier);
		else {
			const target = new URL(specifier.replace(/\.js$/, '.ts'), file);
			for (const name of runtimeImports(target, seen)) packages.add(name);
		}
	}
	return packages;
}

const source = (path: string) => new URL(`../../src/${path}`, import.meta.url);
const isPlatformBound = (specifier: string) => /^(?:node:|astro(?:$|[:/]))/.test(specifier);

describe('entry points', () => {
	it('keeps Node.js and Astro out of the browser converter', () => {
		const imports = [...runtimeImports(source('convert.ts'))];
		expect(imports).toContain('rehype-parse');
		expect(imports.filter(isPlatformBound)).toEqual([]);
	});

	it.each(['cloudflare/worker.ts', 'netlify/edge-function.ts'])('keeps packages out of %s', (path) => {
		expect([...runtimeImports(source(path))]).toEqual([]);
	});

	it('detects the platform APIs of the integration', () => {
		expect([...runtimeImports(source('index.ts'))].filter(isPlatformBound)).toContain('node:fs');
	});

	it('converts like the main entry point', async () => {
		const html = '<title>A</title><main><h1>A</h1><p><a href="b/">B</a></p></main>';
		const options = { url: 'https://example.com/a/' };
		expect(await htmlToMarkdown(html, options)).toEqual(await validated(html, options));
	});

	it('validates options only in the main entry point', async () => {
		await expect(validated('<p>x</p>', { removeSelectors: ['!'] })).rejects.toThrow('Invalid options');
	});
});
