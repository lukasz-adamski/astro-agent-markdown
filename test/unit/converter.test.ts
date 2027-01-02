import type { Root } from 'hast';
import type { Root as MdastRoot } from 'mdast';
import { visit } from 'unist-util-visit';
import { describe, expect, it } from 'vitest';
import { type HtmlToMarkdownOptions, htmlToMarkdown } from '../../src/index.js';

const page = (body: string, head = '<title>Test page</title>') =>
	`<!doctype html><html lang="en"><head>${head}</head><body>${body}</body></html>`;

async function convert(html: string, options?: HtmlToMarkdownOptions): Promise<string> {
	const result = await htmlToMarkdown(html, { frontmatter: false, ...options });
	if (!result) throw new Error('Expected a Markdown page');
	return result.markdown;
}

describe('frontmatter', () => {
	const head = `
		<title>Fallback title</title>
		<meta property="og:title" content="OG title">
		<meta name="description" content="Plain description">
		<meta property="og:description" content="OG description">
		<meta property="og:image" content="/social.png">
		<link rel="canonical" href="/canonical/">`;

	it('prefers standard meta tags over Open Graph', async () => {
		const result = await htmlToMarkdown(page('<main><p>Hi</p></main>', head), { url: 'https://example.com/a/' });
		expect(result?.markdown).toBe(
			[
				'---',
				'title: OG title',
				'description: Plain description',
				'url: https://example.com/canonical/',
				'image: https://example.com/social.png',
				'---',
				'',
				'Hi',
				'',
			].join('\n'),
		);
	});

	it('falls back to <title> and the page URL', async () => {
		const result = await htmlToMarkdown(page('<p>Hi</p>'), { url: 'https://example.com/a/' });
		expect(result?.metadata).toMatchObject({ title: 'Test page', url: 'https://example.com/a/', lang: 'en' });
	});

	it('emits the selected fields in order', async () => {
		const markdown = await convert(page('<p>Hi</p>', head), { frontmatter: ['lang', 'title'] });
		expect(markdown).toMatch(/^---\nlang: en\ntitle: OG title\n---\n/);
	});
});

describe('content selection', () => {
	it('uses <main> and drops the surrounding chrome', async () => {
		const html = page('<header>Logo</header><nav>Menu</nav><main><h1>Title</h1></main><footer>Footer</footer>');
		expect(await convert(html)).toBe('# Title\n');
	});

	it('prefers [data-markdown-content]', async () => {
		const html = page('<main><div>Intro</div><article data-markdown-content><p>Article</p></article></main>');
		expect(await convert(html)).toBe('Article\n');
	});

	it('falls back to <body> without site header and footers', async () => {
		const html = page(
			'<header>Logo</header><div><header><h1>Title</h1></header><p>Content</p><footer>Prev / Next</footer></div><footer>Site</footer>',
		);
		expect(await convert(html)).toBe('# Title\n\nContent\n');
	});

	it('skips pages where no content selector matches', async () => {
		expect(await htmlToMarkdown(page('<p>No article</p>'), { contentSelector: 'article' })).toBeNull();
	});

	it('removes non-content elements', async () => {
		const html = page(`<main>
			<p>Keep</p>
			<script>alert(1)</script><style>p{}</style><noscript>JS</noscript>
			<button>Click</button><form><input name="q"></form>
			<p hidden>Hidden</p><p aria-hidden="true">Decorative</p>
			<div data-markdown-ignore>Ignored</div>
			<img src="data:image/png;base64,AAAA" alt="inline">
			<img src="/logo.svg" alt=""><img src="/a.png" alt="A" role="presentation"><img src="/b.png" role="none">
		</main>`);
		expect(await convert(html)).toBe('Keep\n');
	});

	it('keeps images without alt text', async () => {
		expect(await convert(page('<main><img src="/photo.jpg"></main>'))).toBe('![](/photo.jpg)\n');
	});

	it('keeps buttons labelling headings, accordions and tabs', async () => {
		const html = page(`<main>
			<h3><button type="button" aria-expanded="false" aria-controls="a1"><span>How long does it take?</span><svg></svg></button></h3>
			<div id="a1"><p>Two to four weeks.</p></div>
			<p><button aria-expanded="false">Show details</button> <button role="tab">Pricing</button></p>
			<button type="button" aria-label="Play">▶</button>
			<h3>Plain<button aria-expanded="false" hidden>Hidden</button><button data-markdown-ignore>Ignored</button></h3>
			<div role="tablist"><button role="tab">npm</button><button role="tab">pnpm</button></div>
		</main>`);
		expect(await convert(html)).toBe(
			'### How long does it take?\n\nTwo to four weeks.\n\nShow details Pricing\n\n### Plain\n\nnpm\n\npnpm\n',
		);
	});

	it('keeps text written for screen readers', async () => {
		const html = page(
			'<main><p>Rated <span class="sr-only">4.8 out of 5</span><span aria-hidden="true">★★★★★</span></p></main>',
		);
		expect(await convert(html)).toBe('Rated 4.8 out of 5\n');
	});

	it('removes skip links', async () => {
		const html =
			'<html><body><a href="#main" class="sr-only">Skip to content</a><a class="skip-link" href="#main">Skip</a><p>Text</p></body></html>';
		expect(await convert(html)).toBe('Text\n');
	});

	it('applies custom keep selectors', async () => {
		const html = page('<main><p>Call us</p><div class="cta"><button>Book a call</button></div></main>');
		expect(await convert(html, { keepSelectors: ['.cta button'] })).toBe('Call us\n\nBook a call\n');
	});

	it('applies custom removal selectors', async () => {
		const html = page('<main><p>Keep</p><aside class="ad">Ad</aside><div id="comments">Comments</div></main>');
		expect(await convert(html, { removeSelectors: ['.ad', '#comments'] })).toBe('Keep\n');
	});

	it('can disable the default removal list', async () => {
		const html = page('<main><nav>Table of contents</nav><p>Body</p></main>');
		expect(await convert(html, { defaultRemoveSelectors: false })).toBe('Table of contents\n\nBody\n');
	});

	it('drops the default keep list with the default removal list', async () => {
		const html = page('<main><h2><button>Question</button></h2><p>Answer</p></main>');
		expect(await convert(html, { defaultRemoveSelectors: false, removeSelectors: ['button'] })).toBe('##\n\nAnswer\n');
	});
});

describe('content revealed by a click', () => {
	const tabs = (panels: string) =>
		page(`<main><ul role="tablist">
			<li role="presentation"><a role="tab" href="#p0" id="t0" aria-selected="true">npm</a></li>
			<li role="presentation"><a role="tab" href="#p1" id="t1" aria-selected="false">pnpm</a></li>
		</ul>${panels}</main>`);

	it('keeps inactive tab panels, labelled with their tab', async () => {
		const html = tabs(`
			<div id="p0" role="tabpanel" aria-labelledby="t0"><pre><code>npm install x</code></pre></div>
			<div id="p1" role="tabpanel" aria-labelledby="t1" hidden><pre><code>pnpm add x</code></pre></div>`);
		expect(await convert(html)).toBe('**npm**\n\n```\nnpm install x\n```\n\n**pnpm**\n\n```\npnpm add x\n```\n');
	});

	it('keeps tabs without a panel and labels repeated by the panel', async () => {
		const html = tabs(
			'<section id="p1" role="tabpanel" aria-labelledby="t1" aria-hidden="true"><h3>pnpm</h3><p>x</p></section>',
		);
		expect(await convert(html)).toBe('- [npm](/#p0)\n\n### pnpm\n\nx\n');
	});

	it('finds the tab by aria-controls and keeps nested panels', async () => {
		const html = page(`<main>
			<div role="tablist"><button role="tab" aria-controls="p">Outer</button></div>
			<div id="p" role="tabpanel" hidden="until-found">
				<button aria-expanded="false" aria-controls="q">More</button><div id="q" hidden>Nested</div>
			</div>
		</main>`);
		expect(await convert(html)).toBe('**Outer**\n\nMore\n\nNested\n');
	});

	it('keeps media next to the removed tabs and drops separators between tabs', async () => {
		const html = page(`<main>
			<div>
				<div role="tablist"><button role="tab" id="a">A</button><span>|</span><button role="tab" id="b">B</button></div>
				<img src="/i.png" alt="Diagram">
			</div>
			<div role="tabpanel" aria-labelledby="a">1</div>
			<div role="tabpanel" aria-labelledby="b" hidden>2</div>
		</main>`);
		expect(await convert(html)).toBe('![Diagram](/i.png)\n\n**A**\n\n1\n\n**B**\n\n2\n');
	});

	it('removes modals without a popup trigger, also inside a wrapper', async () => {
		const html = page(`<main>
			<button aria-expanded="false" aria-controls="m">Open</button><div id="m" aria-modal="true" hidden>x</div>
			<button aria-expanded="false" aria-controls="w">Show</button><div id="w" hidden><div role="dialog">x</div></div>
		</main>`);
		expect(await convert(html)).toBe('Open\n\nShow\n');
	});

	it('keeps panels that come before their button, inside of other panels', async () => {
		const html = page(`<main>
			<div id="inner" hidden>Inner</div>
			<div id="outer" hidden><button aria-expanded="false" aria-controls="inner">More</button></div>
			<button aria-expanded="false" aria-controls="outer">Details</button>
		</main>`);
		expect(await convert(html)).toBe('Inner\n\nMore\n\nDetails\n');
	});

	it('converts deeply nested markup and panels in reasonable time', async () => {
		const spans = `${'<span>'.repeat(200)}Deep${'</span>'.repeat(200)}`;
		const open = Array.from(
			{ length: 100 },
			(_, i) => `<button aria-expanded="false" aria-controls="p${i}">b</button><div id="p${i}" hidden>`,
		);
		const markdown = await convert(page(`<main><p>${spans}</p>${open.join('')}End${'</div>'.repeat(100)}</main>`));
		expect(markdown).toMatch(/^Deep\n[\s\S]*End\n$/);
	}, 5_000);

	it('keeps collapsed accordion answers', async () => {
		const html = page(`<main>
			<h3><button aria-expanded="false" aria-controls="a1">Question?</button></h3>
			<div id="a1" hidden><p>Answer.</p></div>
		</main>`);
		expect(await convert(html)).toBe('### Question?\n\nAnswer.\n');
	});

	it('still removes opted-out panels, menus, dialogs, search and plain hidden content', async () => {
		const html = page(`
			<header><button aria-expanded="false" aria-controls="site">Menu</button></header>
			<div id="site" hidden>Site menu</div>
			<button aria-expanded="false" aria-controls="ignored">Ignored</button><div id="ignored" hidden data-markdown-ignore>x</div>
			<button aria-expanded="false" aria-controls="nav">Nav</button><nav id="nav" hidden>x</nav>
			<button aria-expanded="false" aria-controls="menu" aria-haspopup="menu">More</button><div id="menu" role="menu" hidden>x</div>
			<button aria-expanded="false" aria-controls="dialog" aria-haspopup="dialog">Open</button><div id="dialog" role="dialog" hidden>x</div>
			<button aria-expanded="false" aria-controls="search">Find</button><div id="search" role="search" hidden>x</div>
			<div role="tabpanel" hidden data-markdown-ignore>x</div>
			<p hidden>x</p>`);
		expect(await convert(html)).toBe('Ignored\n\nNav\n\nMore\n\nOpen\n\nFind\n');
	});
});

describe('task lists', () => {
	it('keeps the state of tight and loose items', async () => {
		const item = (checked: string, text: string) =>
			`<li class="task-list-item"><input type="checkbox" ${checked} disabled> ${text}</li>`;
		expect(await convert(page(`<main><ul>${item('checked', 'Done')}${item('', 'Todo')}</ul></main>`))).toBe(
			'- [x] Done\n- [ ] Todo\n',
		);
		const loose = '<ul><li><p><input type="checkbox" checked disabled> Done</p></li><li><p>Plain</p></li></ul>';
		expect(await convert(page(`<main>${loose}</main>`))).toBe('- [x] Done\n\n- Plain\n');
	});

	it('keeps checkboxes wrapped in a label', async () => {
		const html = page(
			'<main><ul><li class="task-list-item"><label><input type="checkbox" checked> Done</label></li></ul></main>',
		);
		expect(await convert(html)).toBe('- [x] Done\n');
	});

	it('removes interactive checkboxes such as filters', async () => {
		const html = page('<main><ul><li><input type="checkbox" name="color"> Red</li></ul></main>');
		expect(await convert(html)).toBe('- Red\n');
	});
});

describe('adjacent elements', () => {
	it('separates screen-reader text from the text next to it', async () => {
		const html = page(
			'<main><p><span><span><span class="sr-only">Directory</span><svg></svg></span>src</span></p></main>',
		);
		expect(await convert(html)).toBe('Directory src\n');
	});

	it('separates a link from the element after it', async () => {
		const html = page('<main><div><span><a href="/b/"><span>Link B</span></a><span>Desc B</span></span></div></main>');
		expect(await convert(html)).toBe('[Link B](/b/) Desc B\n');
	});

	it('separates screen-reader text next to punctuation', async () => {
		const html = page(
			'<main><p><a href="/x">Docs<span class="sr-only">(opens in new tab)</span></a> <span class="sr-only">Price:</span>$5<span class="sr-only">.99</span></p></main>',
		);
		expect(await convert(html)).toBe('[Docs (opens in new tab)](/x) Price: $5.99\n');
	});

	it('adds no space between a link and punctuation', async () => {
		expect(await convert(page('<main><p>See <a href="/x">\n docs\n </a>, now</p></main>'))).toBe(
			'See [docs](/x), now\n',
		);
	});

	it('moves a space at the end of a link after it', async () => {
		const html = page('<main><p><a href="/b/"><span>Link B </span></a><span>Desc B</span></p></main>');
		expect(await convert(html)).toBe('[Link B](/b/) Desc B\n');
	});

	it('leaves code and footnote markers alone', async () => {
		const html = page(
			'<main><p><code><a href="/t">Foo</a><span>Bar</span></code></p><p><a href="/n">Note</a><sup>1</sup></p></main>',
		);
		expect(await convert(html)).toBe('`FooBar`\n\n[Note](/n)1\n');
	});

	it('leaves words split by markup alone', async () => {
		const html = page('<main><p><a href="/p">plugin</a>s, <b>bo</b><i>ld</i>, <span>H</span><span>i</span></p></main>');
		expect(await convert(html)).toBe('[plugin](/p)s, **bo**_ld_, Hi\n');
	});
});

describe('page opt-out', () => {
	it.each(['noindex', 'NOINDEX, nofollow', 'none', 'follow,noindex'])(
		'skips pages with robots "%s"',
		async (content) => {
			expect(await htmlToMarkdown(page('<p>x</p>', `<meta name="Robots" content="${content}">`))).toBeNull();
		},
	);

	it('converts noindex pages with `includeNoindex`', async () => {
		const html = page('<p>x</p>', '<meta name="robots" content="noindex">');
		expect(await convert(html, { includeNoindex: true })).toBe('x\n');
	});

	it('keeps pages with other robots directives', async () => {
		const head = '<meta name="robots" content="index, nofollow, max-snippet:-1">';
		expect(await htmlToMarkdown(page('<p>x</p>', head))).not.toBeNull();
	});

	it('skips pages with data-markdown-ignore on <body>', async () => {
		const html = '<html><head><title>x</title></head><body data-markdown-ignore><p>x</p></body></html>';
		expect(await htmlToMarkdown(html)).toBeNull();
	});

	it('skips meta refresh redirects', async () => {
		const html = page('<a href="/new">Redirecting</a>', '<meta http-equiv="Refresh" content="0;url=/new">');
		expect(await htmlToMarkdown(html)).toBeNull();
	});
});

describe('markup normalization', () => {
	it.each([
		[
			'the accessible name',
			'<video src="/a/i.mp4" aria-label="Product tour" title="Tour"></video>',
			'[Product tour](/a/i.mp4 "Tour")',
		],
		['the title', '<audio src="/a/i.mp3" title="Episode 1"></audio>', '[Episode 1](/a/i.mp3 "Episode 1")'],
		[
			'the file name',
			'<video controls><source src="/a/my%20tour.webm?v=1#t=5"><source src="/i.mp4"></video>',
			'[my tour.webm](/a/my%20tour.webm?v=1#t=5)',
		],
		['the kind of media', '<video src="https://cdn.example.com/"></video>', '[video](https://cdn.example.com/)'],
		[
			'its fallback text',
			'<video src="/i.mp4" title="Tour">Tour of the app</video>',
			'[Tour of the app](/i.mp4 "Tour")',
		],
	])('labels video and audio with %s', async (_, media, expected) => {
		expect(await convert(page(`<main>${media}</main>`))).toBe(`${expected}\n`);
	});

	it('describes the poster of a video', async () => {
		const html = page('<main><video src="/i.mp4" poster="/p.jpg" aria-label="Product tour"></video></main>');
		expect(await convert(html)).toBe('[![Product tour](/p.jpg)](/i.mp4)\n');
	});

	it('removes players without a file to link to', async () => {
		const html = page(
			'<main><p>Before</p><video></video><video src="data:video/mp4;base64,AAA"></video><p>After</p></main>',
		);
		expect(await convert(html)).toBe('Before\n\nAfter\n');
	});

	it('creates no links inside of links', async () => {
		const html = page(`<main>
			<p><a href="/a"><video src="/preview.mp4" muted loop></video> Case study</a></p>
			<p><a href="/b"><video src="/preview.mp4" aria-label="Demo"></video></a></p>
		</main>`);
		expect(await convert(html)).toBe('[Case study](/a)\n\n[Demo](/b)\n');
	});

	it('keeps the language of Shiki and Prism code blocks', async () => {
		const html = page(`<main>
			<pre class="astro-code" data-language="ts"><code><span class="line">const a = 1;</span>
<span class="line">a++;</span></code></pre>
			<pre class="language-css"><code>p {}</code></pre>
			<pre data-language="plaintext"><code>plain</code></pre>
		</main>`);
		expect(await convert(html)).toBe('```ts\nconst a = 1;\na++;\n```\n\n```css\np {}\n```\n\n```\nplain\n```\n');
	});

	it('unwraps heading permalinks', async () => {
		const html = page(`<main>
			<h2 id="a"><a href="#a">Wrapped</a></h2>
			<h2 id="b"><a href="#b" aria-hidden="true">#</a>Prepended</h2>
			<div><h2 id="c">Sibling</h2><a href="#c"><span aria-hidden="true">#</span><span class="sr-only">Section titled Sibling</span></a></div>
		</main>`);
		expect(await convert(html)).toBe('## Wrapped\n\n## Prepended\n\n## Sibling\n');
	});

	it('keeps visible links to a heading', async () => {
		const html = page('<main><h2 id="faq">FAQ</h2> <a href="#faq">Jump to FAQ</a></main>');
		expect(await convert(html, { url: 'https://example.com/x/' })).toBe(
			'## FAQ\n\n[Jump to FAQ](https://example.com/x/#faq)\n',
		);
	});

	it('turns asides into labelled blockquotes', async () => {
		const html = page(`<main>
			<aside aria-label="Tip"><p aria-hidden="true">Tip</p><div><p>Use pnpm.</p></div></aside>
			<aside><p>Plain aside.</p></aside>
		</main>`);
		expect(await convert(html)).toBe('> **Tip**\n>\n> Use pnpm.\n\n> Plain aside.\n');
	});

	it('converts GFM tables and strikethrough', async () => {
		const html = page(
			'<main><table><tr><th>A</th><th>B</th></tr><tr><td>1</td><td><del>2</del></td></tr></table></main>',
		);
		expect(await convert(html)).toBe('| A | B     |\n| - | ----- |\n| 1 | ~~2~~ |\n');
	});

	it('drops formatting left empty', async () => {
		const html = page(
			'<main><p>Logo<i class="corner"></i><i class="corner"></i><b></b> and<span> </span>text <strong><img src="/i.png" alt="Icon"></strong></p></main>',
		);
		expect(await convert(html)).toBe('Logo and text **![Icon](/i.png)**\n');
	});

	it('writes definition lists as labelled lines', async () => {
		const html = page(`<main>
			<dl>
				<dt>Time</dt><dd>2-4 weeks</dd>
				<div><dt>Price</dt><dt>Cost</dt><dd>from <strong>$500</strong></dd><dd>or hourly</dd></div>
				<dt>Process</dt><dd><p>Workshop.</p><ul><li>Design</li><li>Build</li></ul></dd>
				<dt>Support</dt>
			</dl>
		</main>`);
		expect(await convert(html)).toBe(
			[
				'**Time**: 2-4 weeks',
				'',
				'**Price, Cost**: from **$500**, or hourly',
				'',
				'**Process**',
				'',
				'Workshop.',
				'',
				'- Design',
				'- Build',
				'',
				'**Support**',
				'',
			].join('\n'),
		);
	});
});

describe('URLs', () => {
	const html = page(`<main>
		<a href="../sibling/">Relative</a> <a href="/root">Root</a> <a href="#part">Fragment</a>
		<a href="https://other.dev/x">External</a> <a href="mailto:a@b.c">Mail</a>
		<img src="img.png" alt="Image">
	</main>`);

	it('resolves against the page URL', async () => {
		expect(await convert(html, { url: 'https://example.com/docs/page/' })).toBe(
			'[Relative](https://example.com/docs/sibling/) [Root](https://example.com/root) [Fragment](https://example.com/docs/page/#part) ' +
				'[External](https://other.dev/x) [Mail](mailto:a@b.c) ![Image](https://example.com/docs/page/img.png)\n',
		);
	});

	it('produces root-relative URLs without an origin', async () => {
		expect(await convert(html)).toContain('[Relative](/sibling/) [Root](/root) [Fragment](/#part)');
	});

	it('unwraps placeholder links', async () => {
		expect(await convert(page('<main><p><a href="#">Top</a></p></main>'))).toBe('Top\n');
	});

	it('preserves URLs when absoluteUrls is disabled', async () => {
		expect(await convert(html, { url: 'https://example.com/docs/page/', absoluteUrls: false })).toContain(
			'[Relative](../sibling/) [Root](/root) [Fragment](#part)',
		);
	});
});

describe('JSON-LD', () => {
	const head = `<script type="application/ld+json">{ "@type": "Article" }</script>
		<script type="application/ld+json">{"@type":"BreadcrumbList"}</script>`;

	it('appends structured data as a fenced block', async () => {
		expect(await convert(page('<main><p>Body</p></main>', head))).toBe(
			'Body\n\n```json\n{"@type":"Article"}\n{"@type":"BreadcrumbList"}\n```\n',
		);
	});

	it('can be disabled', async () => {
		expect(await convert(page('<main><p>Body</p></main>', head), { jsonLd: false })).toBe('Body\n');
	});
});

describe('extension points', () => {
	it('runs rehype and remark plugins', async () => {
		const rehypeUppercase = () => (tree: Root) => {
			visit(tree, 'text', (node) => {
				node.value = node.value.toUpperCase();
			});
		};
		const remarkDemote = () => (tree: MdastRoot) => {
			visit(tree, 'heading', (node) => {
				node.depth = 2;
			});
		};
		const html = page('<main><h1>Title</h1><p>text</p></main>');
		expect(await convert(html, { rehypePlugins: [rehypeUppercase], remarkPlugins: [remarkDemote] })).toBe(
			'## TITLE\n\nTEXT\n',
		);
	});

	it('transforms the final Markdown', async () => {
		const markdown = await convert(page('<main><p>Body</p></main>'), {
			transform: (value, { metadata }) => `${value}\nSource: ${metadata.title}\n`,
		});
		expect(markdown).toBe('Body\n\nSource: Test page\n');
	});

	it('applies formatting options', async () => {
		const html = page('<main><ul><li><em>a</em></li></ul><hr></main>');
		expect(await convert(html)).toBe('- *a*\n\n---\n');
		expect(await convert(html, { markdown: { bullet: '*', emphasis: '_', rule: '*' } })).toBe('* _a_\n\n***\n');
	});
});
