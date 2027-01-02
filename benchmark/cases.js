/**
 * What the Markdown of a page should contain. Tests accept every common syntax,
 * such as `-`, `*` and `+` for lists or indented code without a language.
 *
 * @typedef {{ page: 'index' | 'reference' | 'about', name: string, test: (markdown: string) => boolean }} Case
 */

/** @param {string} text */
const indent = (markdown, text) => markdown.match(new RegExp(`^([ ]*)[-*+] +${text}$`, 'm'))?.[1].length ?? -1;

/** @type {Record<string, Case[]>} */
export const CASES = {
	'Kept content': [
		{ page: 'index', name: 'Inactive tab', test: (md) => md.includes('pnpm add acme') },
		{
			page: 'index',
			name: 'Name of a tab next to its content',
			test: (md) => /npm install acme[\s\S]*\bpnpm\b[\s\S]*pnpm add acme/.test(md),
		},
		{ page: 'index', name: 'State of a task list', test: (md) => /\[x\] Write/.test(md) && /\[ \] Publish/.test(md) },
		{ page: 'index', name: 'Title of a callout', test: (md) => md.includes('Heads up') },
		{ page: 'index', name: 'Closed `<details>`', test: (md) => md.includes('At least 2 GB') },
		{ page: 'reference', name: 'Collapsed FAQ answer', test: (md) => md.includes('Yes, between workers.') },
		{
			page: 'reference',
			name: 'Heading with a button inside',
			test: (md) => /^### +Is the cache shared\?/m.test(md),
		},
		{ page: 'reference', name: 'Text in an inline SVG', test: (md) => md.includes('98% hit rate') },
		{ page: 'reference', name: 'Link to an embedded video', test: (md) => md.includes('youtube.com/embed/abc123') },
	],
	Structure: [
		{
			page: 'index',
			name: 'Code block on its own lines',
			test: (md) => /^(?:```\w*\nnpm install acme\n```| {4}npm install acme)$/m.test(md),
		},
		{
			page: 'index',
			name: 'Language of highlighted code',
			test: (md) => /^```sh$/m.test(md) && /^```js\b/m.test(md),
		},
		{ page: 'reference', name: 'Language from `class="language-ts"`', test: (md) => /^```ts$/m.test(md) },
		{
			page: 'reference',
			name: 'Table',
			test: (md) => /^\| *`?ttl`? *\| *60 \\\| 120 *\|$/m.test(md),
		},
		{
			page: 'reference',
			name: 'List with three levels',
			test: (md) => {
				const levels = ['Storage', 'Memory', 'Fast tier'].map((item) => indent(md, item));
				return levels[0] === 0 && levels[0] < levels[1] && levels[1] < levels[2];
			},
		},
		{ page: 'reference', name: 'List starting at 3', test: (md) => /^3\. +Third step$/m.test(md) },
		{ page: 'reference', name: 'Strikethrough', test: (md) => md.includes('~~$10~~') },
		{ page: 'index', name: 'Space between a link and its description', test: (md) => /\]\([^)]*\)\s+Learn/.test(md) },
		{
			page: 'index',
			name: 'Space between a folder and its label',
			test: (md) => /\bcomponents\b/.test(md) && !/Directory(?:src|components)/.test(md),
		},
		{
			page: 'reference',
			name: 'Absolute links and images',
			test: (md) => md.includes('(https://example.com/install/)') && md.includes('(https://example.com/diagram.png)'),
		},
	],
	'Left out': [
		{ page: 'reference', name: 'Navigation inside `<main>`', test: (md) => !md.includes('Breadcrumb') },
		{ page: 'about', name: 'Header and footer without `<main>`', test: (md) => !/Home|Copyright/.test(md) },
		{ page: 'reference', name: 'Form labels and buttons', test: (md) => !/Email|Subscribe now|Copy page/.test(md) },
		{ page: 'reference', name: 'Plain `hidden` element', test: (md) => !md.includes('Draft note') },
		{ page: 'reference', name: 'Decorative image (`alt=""`)', test: (md) => !md.includes('wave.svg') },
		{ page: 'reference', name: 'Links without text', test: (md) => !/(?<!!)\[\s*\]\(/.test(md) },
		{ page: 'index', name: 'Links to tabs that only exist in the HTML', test: (md) => !/\(#tab-panel/.test(md) },
	],
};
