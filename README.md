# astro-agent-markdown

[![npm](https://img.shields.io/npm/v/astro-agent-markdown)](https://www.npmjs.com/package/astro-agent-markdown)
[![CI](https://github.com/lukasz-adamski/astro-agent-markdown/actions/workflows/ci.yml/badge.svg)](https://github.com/lukasz-adamski/astro-agent-markdown/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

An Astro integration that gives every page a clean Markdown version for AI agents, crawlers and other non-browser clients.

Pages stay as they are for people. Agents get the same content without navigation, scripts, styles or layout markup: fewer tokens, less noise. The idea comes from Cloudflare's [Markdown for Agents](https://developers.cloudflare.com/fundamentals/reference/markdown-for-agents/). This integration does the same thing inside Astro, so it doesn't depend on where you host.

```
/docs/install/      → HTML for browsers
/docs/install.md    → Markdown for agents
```

## Features

- **Static first.** At build time, a `.md` file is written next to every prerendered page. Any static host can serve it.
- **Generated from the final HTML.** Whatever your pages render (`.astro`, MDX, content collections, Starlight, components) is converted from the build output. If another integration post-processes HTML in `astro:build:done`, list it before this one.
- **Configurable output.** You choose which pages are converted, which element is the main content and which elements are removed. There are also rehype/remark plugins and a final `transform` hook.
- **Agent-friendly output.** YAML frontmatter from `<meta>` tags, absolute URLs, GFM tables, code fences with languages, and JSON-LD.
- **Discoverable.** `<link rel="alternate" type="text/markdown">` in every page, plus an optional [`llms.txt`](https://llmstxt.org).
- **Works in dev.** `/page.md` URLs and `Accept: text/markdown` work in `astro dev`, with the same pipeline as the build.
- **On-demand rendering.** If you use an adapter, server-rendered pages also get content negotiation, `/page.md` URLs and `Vary`, `Link` and `Content-Signal` headers.
- **Cloudflare Workers.** Static sites deployed with Workers static assets can get a `_headers` rule and a small generated Worker that answers `Accept: text/markdown`.

## Installation

```sh
npx astro add astro-agent-markdown
```

Or install it manually:

```sh
npm install astro-agent-markdown
```

```js
// astro.config.mjs
import { defineConfig } from 'astro/config';
import agentMarkdown from 'astro-agent-markdown';

export default defineConfig({
	site: 'https://example.com', // recommended: makes links and the `url` field absolute
	integrations: [agentMarkdown()],
});
```

Requires Astro 6 or 7 and Node.js 22.12 or later.

## How it works

| Context | `/page.md` | `Accept: text/markdown` | Hooks applied |
| --- | --- | --- | --- |
| `astro build` (prerendered pages) | static file | needs a server or edge rule ([see below](#content-negotiation-on-static-hosts)) | yes |
| `astro build` with `cloudflare` | static file | yes, with the generated Worker ([see below](#cloudflare-workers)) | yes |
| `astro dev` | yes | yes | yes |
| On-demand pages (`middleware`) | yes | yes | no ([see below](#hooks-and-on-demand-pages)) |

Every page goes through the same pipeline:

1. The rendered HTML is parsed. Metadata is read from `<head>`.
2. The main content is selected (`contentSelector`). Everything else is dropped.
3. Non-content elements are removed (`removeSelectors`), except those you keep (`keepSelectors`).
4. The markup is normalized: code languages, heading permalinks, asides, definition lists, empty formatting, missing spaces between elements, relative URLs.
5. The result is converted to Markdown, and frontmatter and JSON-LD are added.

### Example

```html
<html lang="en">
  <head>
    <title>Installation | Acme Docs</title>
    <meta name="description" content="How to install Acme." />
  </head>
  <body>
    <header><nav>…</nav></header>
    <main>
      <h1>Installation</h1>
      <aside aria-label="Tip"><p>Use pnpm for faster installs.</p></aside>
      <pre data-language="sh"><code>pnpm add acme</code></pre>
      <p>Next, <a href="../config/">configure it</a>.</p>
    </main>
    <footer>…</footer>
  </body>
</html>
```

becomes `/docs/install.md`:

````md
---
title: Installation | Acme Docs
description: How to install Acme.
url: https://example.com/docs/install/
---

# Installation

> **Tip**
>
> Use pnpm for faster installs.

```sh
pnpm add acme
```

Next, [configure it](https://example.com/docs/config/).
````

## Requesting Markdown

```sh
# Static file (works on any host)
curl https://example.com/docs/install.md

# Content negotiation (dev server, on-demand pages, Cloudflare Worker)
curl https://example.com/docs/install/ -H "Accept: text/markdown"
```

A request gets Markdown only when `text/markdown` is listed in `Accept` and is at least as preferred as `text/html`. Browsers never send it, so they keep getting HTML.

Markdown responses have these headers:

| Header           | Value                                       |
| ---------------- | ------------------------------------------- |
| `Content-Type`   | `text/markdown; charset=utf-8`              |
| `Vary`           | `Accept`, merged with existing values       |
| `Content-Signal` | only when the `contentSignal` option is set |
| `Link`           | `<page URL>; rel="canonical"` on `.md` URLs, so search engines index the HTML page instead of the copy |

`Content-Length`, `Content-Encoding`, `ETag` and `Last-Modified` are removed, because they describe the HTML body. Other headers are kept, including cookies.

## Configuration

```js
agentMarkdown({
	exclude: ['/admin/**', '/tags/*'],
	contentSelector: ['article', 'main'],
	removeSelectors: ['.toc', '.newsletter', '#comments'],
	frontmatter: ['title', 'description', 'url'],
	llmsTxt: { title: 'Acme', full: true },
	contentSignal: { aiTrain: false, search: true, aiInput: true },
});
```

### Pages

| Option    | Type       | Default  | Description                                                                           |
| --------- | ---------- | -------- | ------------------------------------------------------------------------------------- |
| `include` | `string[]` | `['**']` | Glob patterns of pages to convert, matched against the route pathname without `base`. |
| `exclude` | `string[]` | `[]`     | Glob patterns of pages to skip. Error pages (`/404`, `/500`, `/en/404`, …) are always skipped. |
| `includeNoindex` | `boolean` | `false` | Convert pages that ask search engines not to index them. Turn it on for a staging site that marks every page as `noindex`. |

Patterns are written like pathnames and ignore trailing slashes: `/blog/**` matches `/blog`, `/blog/` and `/blog/a/b/`.

These pages are skipped automatically:

- redirects (`<meta http-equiv="refresh">`)
- pages with `data-markdown-ignore` on `<html>` or `<body>`
- pages with `noindex` or `none` in `<meta name="robots">`, unless `includeNoindex` is on
- pages where no `contentSelector` matches

On-demand pages are streamed, so their headers are sent before the content is known. A page skipped because of its content (`data-markdown-ignore`, `noindex`) still has a `Link` header pointing to a `.md` URL, which answers with 404. Add such pages to `exclude` to leave the header out.

### Content

| Option                   | Type                 | Default                                                        | Description                                                          |
| ------------------------ | -------------------- | -------------------------------------------------------------- | -------------------------------------------------------------------- |
| `contentSelector`        | `string \| string[]` | `['[data-markdown-content]', 'main', '[role="main"]', 'body']` | CSS selectors for the main content. The first one that matches wins. |
| `removeSelectors`        | `string[]`           | `[]`                                                           | More elements to remove, added to the built-in list.                 |
| `keepSelectors`          | `string[]`           | `[]`                                                           | Elements exempt from removal, added to the built-in list. They still go with a removed ancestor (a `form`, `nav` or `[hidden]` element), and their descendants can still be removed. |
| `defaultRemoveSelectors` | `boolean`            | `true`                                                         | Whether to apply the built-in removal and keep lists.                |

Built-in removal list ([`DEFAULT_REMOVE_SELECTORS`](src/core/selectors.ts)):

- scripts, styles, `<noscript>` and `<template>`
- embeds: `<iframe>`, `<object>`, `<embed>`, `<canvas>`, inline `<svg>`, `data:` images
- decorative images: `alt=""`, `role="presentation"`, `role="none"`
- page chrome: `<nav>`, `<footer>`, the page-level `<header>`, landmark roles
- form controls: `<form>`, `<button>`, `<input>`, `<select>`, `<textarea>`, `<dialog>`
- hidden content: `[hidden]`, `[aria-hidden="true"]`, except [content behind a click](#tabs-and-accordions)
- anything marked `[data-markdown-ignore]`

Built-in keep list ([`DEFAULT_KEEP_SELECTORS`](src/core/selectors.ts)): buttons that label content, meaning buttons inside headings, accordion triggers (`[aria-expanded]`) and tabs (`[role="tab"]`). An FAQ question rendered as `<h3><button>…</button></h3>` stays in the heading. Buttons outside text, such as a row of tabs, become separate lines. The checkboxes of task lists are kept too: those in `.task-list-item`, and `disabled` ones in a list item. Hidden and `[data-markdown-ignore]` elements are still removed.

#### Tabs and accordions

Content a reader can reveal with a click is kept, even though the page hides it at first:

- Tab panels (`[role="tabpanel"]`) are all kept. Each starts with the name of its tab, such as `**pnpm**`, found through `aria-labelledby` or `aria-controls`. The list of tabs is removed.
- Collapsed panels are kept when an element with `aria-expanded` points to them with `aria-controls` and stays in the content itself.

Popups are still removed: targets of elements with `aria-haspopup`, and elements with a role such as `menu`, `listbox` or `dialog`. So are panels matching another removal selector, such as `nav`, `form` or `[data-markdown-ignore]`. On pages without `<main>`, check that a menu opened by a button outside of `<header>` and `<nav>` doesn't end up in the Markdown.

Text written for screen readers (`.sr-only`, `.visually-hidden`) is kept, because agents don't see the page either. Hide the visual duplicate with `aria-hidden="true"`, which is removed. Skip links (`a.sr-only[href^="#"]`, `.skip-link`) are removed.

Selectors are matched against the whole document. This is why `body > header` works even when `<body>` is the content root. They are matched by [hast-util-select](https://github.com/syntax-tree/hast-util-select), which supports only compound selectors inside `:not()` and `:is()`: use `keepSelectors: ['h2 button']`, not `button:not(h2 button)`. Invalid and unsupported selectors are rejected when the config loads.

You can also mark content directly in your markup:

```astro
<main>
  <article data-markdown-content>…</article>   <!-- use this as the content root -->
  <div class="share" data-markdown-ignore>…</div> <!-- leave this out -->
</main>
```

### Output

| Option          | Type                            | Default                                    | Description                                                                                                                                                                                                        |
| --------------- | ------------------------------- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `frontmatter`   | `boolean \| FrontmatterField[]` | `['title', 'description', 'url', 'image']` | Fields to emit, in this order. Available fields: `title`, `description`, `url`, `image`, `lang`. `false` disables frontmatter.                                                                                      |
| `jsonLd`        | `boolean`                       | `true`                                     | Add `<script type="application/ld+json">` blocks at the end as a fenced `json` block.                                                                                                                              |
| `absoluteUrls` | `boolean` | `true` | Resolve links and image sources to absolute URLs using `site`. Without `site`, they become root-relative. |
| `markdown`      | `MarkdownFormatOptions`         | `{ bullet: '-', rule: '-' }`               | Formatting options for [`remark-stringify`](https://github.com/remarkjs/remark/tree/main/packages/remark-stringify#options): `bullet`, `emphasis`, `strong`, `fence`, `rule`, `listItemIndent`, `setext` and more. |
| `outputPath`    | `'sibling' \| 'nested'`         | `'sibling'`                                | `'sibling'` writes `/docs/intro.md`. `'nested'` writes `/docs/intro/index.md`. The home page is always `/index.md`.                                                                                                 |
| `alternateLink` | `boolean`                       | `true`                                     | Add `<link rel="alternate" type="text/markdown">` to generated HTML, and a `Link` header to on-demand responses.                                                                                                   |
| `llmsTxt`       | `boolean \| LlmsTxtOptions \| LlmsTxtOptions[]` | `false`                    | Generate `/llms.txt` listing every Markdown page. See [llms.txt](#llmstxt).                                                                                                                                         |

Definition lists become one line per term (`**Time**: 2-4 weeks`). Fragment links such as `#pricing` point to the HTML page, because the ids they target exist only there. Placeholder links (`href="#"`) keep only their text.

How frontmatter fields are filled:

| Field         | Source, first match wins                                                       |
| ------------- | ------------------------------------------------------------------------------ |
| `title`       | `<meta name="title">`, then `og:title`, then `twitter:title`, then `<title>`   |
| `description` | `<meta name="description">`, then `og:description`, then `twitter:description` |
| `url`         | `<link rel="canonical">`, then `og:url`, then the page URL                     |
| `image`       | `og:image`, then `twitter:image`                                               |
| `lang`        | `<html lang>`                                                                  |

### llms.txt

`llmsTxt: true` writes `/llms.txt`. It starts with the site name and the home page's description, then links every Markdown page with its description, home page first. The site name comes from `og:site_name`, or from the name most titles start or end with, such as `Acme` in `About | Acme`. Link labels leave that name out.

Pass options to shape the file, or an array of options for several files:

| Option        | Type                                         | Default       | Description |
| ------------- | -------------------------------------------- | ------------- | ----------- |
| `path`        | `string`                                     | `'/llms.txt'` | Where the index is written. The page in its directory is the home page (`/en/llms.txt` → `/en`). |
| `locales`     | `boolean \| Record<string, options>`         | `false`       | One file per locale of Astro's `i18n` config: `/llms.txt` for the default locale, `/<locale>/llms.txt` for the others. It sets `path`, `include` and `language`, which can't be combined with it; use `exclude` to leave pages out. The other options apply to every file. Patterns and pathnames match full pathnames, so set `sectionOrder` and `optional` per locale. An object keyed by locale overrides options for some locales, such as their `introFile`, `sections` or `optional` pages. |
| `include`     | `string[]`                                   | `['**']`      | Glob patterns of the pages listed. |
| `exclude`     | `string[]`                                   | `[]`          | Glob patterns of pages left out. |
| `title`       | `string`                                     | site name     | Top-level heading. |
| `description` | `string`                                     | home page     | Summary below the heading. |
| `intro`       | `string`                                     |               | Markdown inserted after the summary, before the links: facts, rules, contact details. A leading frontmatter block, `# heading` and blockquote are skipped. |
| `introFile`   | `string`                                     |               | The same, from a file relative to the project root. The build fails if the file is missing. |
| `sections`    | `{ title, include, exclude? }[] \| 'auto'`   | `[]`          | Group pages under `##` headings. A page goes to the first matching section; the rest are listed first, under `## Pages`. `'auto'` makes a section of every first path segment that has subpages, titled after the segment's page. |
| `sectionOrder` | `string[]`                                  | `[]`          | Order of automatic sections, as the pathnames of their pages (`['/docs', '/blog']`). Sections not listed follow in path order. Needs `sections: 'auto'`: explicit sections keep the order they are given in. |
| `optional`    | `string[]`                                   | `[]`          | Glob patterns of secondary pages, such as legal pages, listed last under [`## Optional`](https://llmstxt.org/#format). |
| `entry`       | `(page) => { label?, description? } \| false` |               | Change how a page is listed. `false` leaves it out of the index but keeps it in `llms-full.txt`. `description: false` drops its summary. `page` has `pathname`, `href` and `metadata`. |
| `language`    | `string`                                     | locale        | Name of the file's language in links between files. Defaults to the name of the i18n locale, or of the home page's `lang`, in that language (`Deutsch`, `English`). The region is named only when two files share a language (`British English`). |
| `crossLinks`  | `boolean`                                    | `true`        | With several files, link each to the others under `## Other languages`. Agents only look for `/llms.txt`, so this is how they find the rest. |
| `index`       | `boolean`                                    | `true`        | Write the index. Turn it off to keep a hand-written `llms.txt` and only generate `llms-full.txt`. |
| `full`        | `boolean \| LlmsFullTxtOptions`              | `false`       | Also write `llms-full.txt` next to the index. See below. |

`llms-full.txt` holds the Markdown of every listed page in the order of the index, without JSON-LD. Each page starts with its `# heading` and a `Source:` line with its URL. The heading is the page's first `# heading` before any `##` heading; an eyebrow label or tag list above it follows the `Source:` line. Pages without one get their link label. Options:

| Option       | Type                                  | Default    | Description |
| ------------ | ------------------------------------- | ---------- | ----------- |
| `pageHeader` | `'source' \| 'frontmatter'`           | `'source'` | Start each page with its heading and source, or with its YAML frontmatter. |
| `optional`   | `boolean`                             | `false`    | Include the pages of the `Optional` section. |
| `dedupe`     | `boolean \| { minShare?, minPages? }` | `false`    | Remove boilerplate such as calls to action: a top-level block (a paragraph, a whole list, a heading with the block after it) found on at least `minShare` of the pages (default `0.5`) and on at least `minPages` pages (default `3`) stays only on the first page that has it. Repeats within a page, `**term**: details` facts and headings followed by another heading are always kept. |
| `maxSize`    | `number \| false`                     | `512000`   | Warn when the file is larger than this many bytes, naming the largest pages. |

For a site in English at `/` and German at `/de/`, with legal pages in the `Optional` section:

```js
agentMarkdown({
	llmsTxt: {
		locales: {
			en: {
				introFile: './src/llms-intro.en.md',
				sectionOrder: ['/docs', '/blog'],
				optional: ['/privacy', '/terms'],
			},
			de: {
				introFile: './src/llms-intro.de.md',
				sectionOrder: ['/de/docs', '/de/blog'],
				optional: ['/de/datenschutz', '/de/impressum'],
			},
		},
		sections: 'auto',
		full: { dedupe: true },
	},
});
```

The build warns about sections that match no page, `sectionOrder` entries that aren't sections, pages listed without a description, and pages in no file when there are several.

### Server

| Option               | Type                               | Default  | Description                                                                                                                                       |
| -------------------- | ---------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `contentNegotiation` | `boolean` | `true` | Serve Markdown for `Accept: text/markdown` in dev, on on-demand pages and in the generated Cloudflare Worker. |
| `contentSignal`      | `false \| string \| ContentSignal` | `false`  | Add a [`Content-Signal`](https://contentsignals.org) header to Markdown responses, for example `{ aiTrain: false, search: true, aiInput: true }`. |
| `middleware` | `boolean \| 'auto'` | `'auto'` | Inject the on-demand middleware and the `/[...path].md` route. `'auto'` does this for `output: 'server'`. See [On-demand pages in static projects](#on-demand-pages-in-static-projects). |

### Cloudflare

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `cloudflare` | `boolean \| CloudflareOptions` | `false` | Write deployment files for [Workers static assets](https://developers.cloudflare.com/workers/static-assets/). `true` enables everything below. |
| `cloudflare.headers` | `boolean` | `true` | Add a `/*.md` rule with `Content-Signal` to `_headers` when `contentSignal` is set. |
| `cloudflare.worker` | `boolean` | `true` | Write `_worker.js`, a Worker that answers `Accept: text/markdown` with the page's Markdown file, and add it to `.assetsignore`. Static output only. |
| `cloudflare.negotiation` | `'rewrite' \| 'redirect'` | `'rewrite'` | `'rewrite'` serves the Markdown at the page URL. `'redirect'` sends a `302` to the `.md` URL. |

See [Cloudflare Workers](#cloudflare-workers) for the Wrangler setup.

### Hooks

| Option          | Type                                    | Description                                                                                       |
| --------------- | --------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `rehypePlugins` | `PluggableList`                         | Run on the main content after removal and normalization, before conversion. To rescue a removed element, use `keepSelectors`. |
| `remarkPlugins` | `PluggableList`                         | Run on the Markdown tree, before serialization.                                                   |
| `transform`     | `(markdown, context) => string \| void` | Last step. Return a string to replace the output. `context` has `pathname`, `url` and `metadata`. |

```js
agentMarkdown({
	transform: (markdown, { url }) => `${markdown}\nSource: ${url}\n`,
});
```

Plugins can read the page metadata from `file.data.page`.

## Notes

### Hooks and on-demand pages

The on-demand middleware runs inside your server bundle. Functions can't be serialized into it. So `rehypePlugins`, `remarkPlugins` and `transform` apply to the build and to `astro dev`, but not to server-rendered pages. All other options apply everywhere. The integration warns about this when you use both.

### Dynamic routes

A dynamic on-demand page such as `/blog/[slug].astro` also matches `/blog/post.md`. The middleware treats that URL as the Markdown version of `/blog/post`, so the page never receives a slug ending in `.md`. If a page needs such slugs, add its path to `exclude`. Endpoints that serve `.md` files themselves are not affected.

### On-demand pages in static projects

With `output: 'static'`, the default, you can still render some pages on demand with an adapter and `export const prerender = false`. `middleware: 'auto'` doesn't cover this case. The `/[...path].md` route is itself rendered on demand, so injecting it would turn every static project with an adapter into a server build. Opt in explicitly:

```js
agentMarkdown({ middleware: true });
```

`middleware: true` requires an adapter. Without one, the config fails with an error.

### Content negotiation on static hosts

A static host serves files and ignores `Accept`, so negotiation needs something in front of it. For prerendered pages, the `.md` files cover most agents. If you also need `Accept: text/markdown` on prerendered URLs, run code in front of the static files that maps `/docs/intro/` to `/docs/intro.md` when the header asks for Markdown: [Routing Middleware](https://vercel.com/docs/routing-middleware) on Vercel, or an [Edge Function](https://docs.netlify.com/build/edge-functions/overview/) on Netlify. Rewrites in `vercel.json` don't work for this, because Vercel looks for a static file first and finds the HTML page. Send `Vary: Accept` with both versions, so caches keep them apart. On Cloudflare, the [`cloudflare` option](#cloudflare-workers) does this for you, or you can use [zone rules without a Worker](#cloudflare-without-a-worker).

The same applies to prerendered pages in a project with an adapter. The host serves their HTML before Astro runs.

### Cloudflare Workers

With `cloudflare: true`, a static build writes three extra files to `dist/`:

| File | Purpose |
| --- | --- |
| `_headers` | A `/*.md` rule with `Content-Signal`, when `contentSignal` is set. Appended to your own `public/_headers` if you have one. |
| `_worker.js` | A Worker that serves the page's Markdown file for `Accept: text/markdown` and adds `Vary: Accept` to HTML. It also completes the headers of static files: `charset=utf-8` on `.md` and `.txt` files and a canonical `Link` from each `.md` file to its page. It imports `astro-agent-markdown/cloudflare`, which Wrangler bundles (about 6 KiB). |
| `.assetsignore` | Lists `_worker.js`, so the Worker isn't uploaded as a public file. |

Static assets serve `.md` and `.txt` files as `text/markdown` and `text/plain` without a `charset` in production (`wrangler dev` adds one). The files are UTF-8, but clients that follow the HTTP defaults, such as Python's `requests`, decode them as ISO-8859-1 and garble every non-ASCII character. A `Content-Type` line in `_headers` can't fix this: its rules also apply to the HTML 404 page of a missing file. The Worker, or the zone rules [below](#cloudflare-without-a-worker), add the charset to successful responses only.

Point Wrangler at the generated Worker. `run_worker_first` sends page, `.md` and `.txt` requests to the Worker, while scripts and styles are still served directly as free static requests:

```jsonc
// wrangler.jsonc
{
  "name": "my-site",
  "compatibility_date": "2026-10-01",
  "main": "./dist/_worker.js",
  "assets": {
    "directory": "./dist",
    "binding": "ASSETS",
    "not_found_handling": "404-page",
    "run_worker_first": ["/*", "!/_astro/*"]
  }
}
```

```sh
astro build && wrangler deploy
```

Add `!/*.md` to keep `.md` files as free static requests; they then need the zone rules for the charset and canonical link. Exclude other folders of static files the same way, such as `!/images/*`.

The Worker reads only static files. It never converts HTML at request time, and it keeps `ETag` and conditional requests working. Pages without a Markdown file (excluded or opted out) fall back to HTML. With `negotiation: 'redirect'`, agents get a `302` to the `.md` URL instead.

If you already have a Worker, set `cloudflare: { worker: false }` and call `serveMarkdown` and `decorateResponse` yourself:

```ts
import { decorateResponse, serveMarkdown } from 'astro-agent-markdown/cloudflare';

export default {
  async fetch(request, env) {
    const markdown = await serveMarkdown(request, env.ASSETS);
    return markdown ?? decorateResponse(request, await env.ASSETS.fetch(request));
  },
};
```

`serveMarkdown`, `decorateResponse` and `createMarkdownWorker` accept `base`, `outputPath`, `trailingSlash`, `buildFormat`, `negotiation` and `contentSignal`. Use the same values as in your Astro config and the integration. The worker is skipped for server output: there, the Cloudflare adapter's Worker serves on-demand pages through the integration's middleware.

### Cloudflare without a Worker

You can also serve Markdown on Cloudflare without running any Worker code. All requests then stay free static asset requests. The trade-off is weaker content negotiation.

**`_headers` only.** Turn the Worker off and deploy the static assets as usual:

```js
agentMarkdown({ cloudflare: { worker: false } });
```

```jsonc
// wrangler.jsonc
{
  "name": "my-site",
  "compatibility_date": "2026-10-01",
  "assets": { "directory": "./dist", "not_found_handling": "404-page" }
}
```

Every page still has a `.md` URL with `Content-Signal`. Agents find it through `<link rel="alternate">` and `llms.txt`. Two things are missing: `Accept: text/markdown` on the page URL itself returns HTML, and `.md` and `.txt` files come without a charset. The build log reminds you of the second. The zone rules below fix both.

**Zone rules.** If the site runs on a custom domain, [URL rewrite rules](https://developers.cloudflare.com/rules/transform/url-rewrite/) can map negotiated requests to the Markdown files. These rules run before Workers and static assets. Create them in the zone, under **Rules** → **Transform Rules**, in this order:

1. **Home page** (URL rewrite, static path):

   ```
   When: any(http.request.headers["accept"][*] contains "text/markdown") and http.request.uri.path eq "/"
   Path: /index.md
   ```

2. **Other pages** (URL rewrite, dynamic path):

   ```
   When: any(http.request.headers["accept"][*] contains "text/markdown")
         and http.request.uri.path ne "/"
         and not http.request.uri.path contains "."
   Path: regex_replace(http.request.uri.path, "^(.+?)/?$", "${1}.md")
   ```

   This maps `/docs/intro/` and `/docs/intro` to `/docs/intro.md`. With `outputPath: 'nested'`, use `"${1}/index.md"` as the replacement. Paths containing a dot (assets, `.md` files) are skipped.

3. **`Vary` header** (response header modification), so caches keep HTML and Markdown apart:

   ```
   When: any(http.response.headers["content-type"][*] contains "text/html")
         or any(http.response.headers["content-type"][*] contains "text/markdown")
   Add header: Vary = Accept
   ```

4. **Charset** (two response header modifications). Limited to status 200, so the HTML 404 page keeps its type:

   ```
   When: ends_with(http.request.uri.path, ".md") and http.response.code eq 200
   Set static header: Content-Type = text/markdown; charset=utf-8

   When: ends_with(http.request.uri.path, ".txt") and http.response.code eq 200
   Set static header: Content-Type = text/plain; charset=utf-8
   ```

   These two rules don't depend on URL rewrites and work on any plan with a custom domain.

5. **Canonical link** (response header modification), optional, so search engines index the HTML page instead of the `.md` copy:

   ```
   When: ends_with(http.request.uri.path, ".md") and http.request.uri.path ne "/index.md"
         and http.response.code eq 200
   Set dynamic header: Link = concat("<https://example.com", substring(http.request.uri.path, 0, -3), "/>; rel=\"canonical\"")
   ```

   This fits the default `outputPath: 'sibling'` and pages with a trailing slash. Add a rule with the static value `<https://example.com/>; rel="canonical"` for `/index.md`.

Compared with the generated Worker, the rules have these limits:

- They need a zone (custom domain). Zone rules don't apply to `*.workers.dev`.
- There's no HTML fallback. Excluded or opted-out pages, and pages whose path contains a dot, return 404 to agents that ask for Markdown.
- `contains` checks only that `text/markdown` is listed. It ignores `q` weights. Browsers never send it, so they're not affected.
- Function availability can differ between Cloudflare plans. Test the rules on a staging hostname first.

[Redirect rules](https://developers.cloudflare.com/rules/url-forwarding/single-redirects/) can do the same with a `302` to the `.md` URL instead of a rewrite.

**Cloudflare's Markdown for Agents.** On Pro plans and higher, the zone setting [Markdown for Agents](https://developers.cloudflare.com/fundamentals/reference/markdown-for-agents/) converts HTML at the edge for `Accept: text/markdown`. It uses Cloudflare's own conversion, so this integration's selectors, hooks and frontmatter don't apply to those responses. The generated `.md` files and `llms.txt` still work alongside it.

### Existing files

A generated file never overwrites an existing one, such as `public/about.md` or `public/llms.txt`. The integration logs a warning and skips the page instead. In dev, `.md` files from `public/` and your own `.md` routes take precedence too.

## Programmatic API

The conversion pipeline is exported for use outside the integration, for example in your own middleware or in tests:

```js
import { htmlToMarkdown, prefersMarkdown } from 'astro-agent-markdown';

const page = await htmlToMarkdown(html, {
	url: 'https://example.com/docs/intro/',
	removeSelectors: ['.toc'],
});
page?.markdown; // string
page?.metadata; // { title, description, url, image, lang, jsonLd, … }

prefersMarkdown(request.headers.get('accept')); // boolean
```

`htmlToMarkdown` takes the content and output options listed above. It resolves to `null` for pages that wouldn't get a Markdown version.

## Contributing

Issues and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for the development setup, and [SECURITY.md](SECURITY.md) for reporting vulnerabilities.

## License

[MIT](LICENSE)
