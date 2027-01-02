// Builds the same site once per integration, checks the Markdown and updates the tables in README.md.
import { execFile } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { countTokens } from 'gpt-tokenizer/encoding/o200k_base';
import { CASES } from './cases.js';

/** Integrations, with the path each one writes the Markdown of a page to. */
const INTEGRATIONS = {
	'astro-agent-markdown': (page) => `${page}.md`,
	'@puralex/astro-markdown-for-agents': (page) => (page === 'index' ? 'index.md' : `${page}/index.md`),
	'astro-llms-md': (page) => `${page}.md`,
	'astro-llms-txt': (page) => `${page}.md`,
	'astro-madao': (page) => (page === 'index' ? 'md/index.md' : `md/${page}/index.md`),
};
const PAGES = ['index', 'reference', 'about'];

const root = dirname(fileURLToPath(import.meta.url));
const { resolve } = createRequire(import.meta.url);
const astro = join(dirname(resolve('astro/package.json')), 'bin/astro.mjs');
const { dependencies } = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));

async function build(integration) {
	const work = await mkdtemp(join(root, '.build-'));
	try {
		const outDir = join(work, 'dist');
		const env = { ...process.env, ASTRO_TELEMETRY_DISABLED: '1', INTEGRATION: integration, OUT_DIR: outDir };
		await promisify(execFile)(process.execPath, [astro, 'build', '--root', root], {
			env: { ...env, CACHE_DIR: join(work, 'cache') },
		});

		const results = join(root, 'results', integration.replace('/', '__'));
		await rm(results, { recursive: true, force: true });
		await mkdir(results, { recursive: true });
		const pages = {};
		for (const page of PAGES) {
			const source = join(outDir, INTEGRATIONS[integration](page));
			await cp(source, join(results, `${page}.md`));
			const html = await readFile(join(outDir, page === 'index' ? 'index.html' : `${page}/index.html`), 'utf8');
			pages[page] = { markdown: await readFile(source, 'utf8'), html };
		}
		return pages;
	} finally {
		await rm(work, { recursive: true, force: true });
	}
}

function table(header, rows) {
	const line = (cells) => `| ${cells.join(' | ')} |`;
	return [line(header), line(header.map((_, index) => (index ? ':-:' : '---'))), ...rows.map(line)].join('\n');
}

const names = Object.keys(INTEGRATIONS);
// One at a time: parallel builds would share the generated types in `.astro`.
const outputs = [];
for (const name of names) outputs.push(await build(name));

const header = ['', ...names.map((name) => `\`${name}\` ${dependencies[name]}`)];
const sections = Object.entries(CASES).map(([title, cases]) => {
	const rows = cases.map(({ name, page, test }) => [
		name,
		...outputs.map((pages) => (test(pages[page].markdown) ? '✓' : '–')),
	]);
	return `### ${title}\n\n${table(header, rows)}`;
});

const tokenRows = PAGES.map((page) => {
	const html = countTokens(outputs[0][page].html);
	const cells = outputs.map((pages) => countTokens(pages[page].markdown));
	return [`\`${page}\``, html, ...cells].map(String);
});
const tokens = table(['Page', 'HTML', ...header.slice(1)], tokenRows);

const readme = join(root, 'README.md');
const results = [...sections, `### Tokens\n\n${tokens}`].join('\n\n');
const text = await readFile(readme, 'utf8');
await writeFile(
	readme,
	text.replace(
		/(<!-- results:start -->)[\s\S]*(<!-- results:end -->)/,
		(_, start, end) => `${start}\n\n${results}\n\n${end}`,
	),
);
console.log(results);
