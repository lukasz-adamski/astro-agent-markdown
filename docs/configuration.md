# Configuration

[← README](../README.md)

All options of the integration, except those of [`llms.txt`](llms-txt.md).

- [How pages are converted](#how-pages-are-converted)
- [Pages](#pages)
- [Content](#content)
- [Output](#output)
- [Server](#server)
- [Cloudflare](#cloudflare)
- [Netlify](#netlify)
- [Hooks](#hooks)
- [Existing files](#existing-files)
- [Programmatic API](#programmatic-api)

An example combining several options:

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

## How pages are converted

Every page goes through the same pipeline:

1. The rendered HTML is parsed. Metadata is read from `<head>`.
2. The main content is selected (`contentSelector`). Everything else is dropped.
3. Non-content elements are removed (`removeSelectors`), except those you keep (`keepSelectors`).
4. The markup is normalized: code languages, heading permalinks, asides, definition lists, empty formatting, missing spaces between elements, relative URLs.
5. The result is converted to Markdown, and frontmatter and JSON-LD are added.

## Pages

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

## Content

| Option                   | Type                 | Default                                                        | Description                                                          |
| ------------------------ | -------------------- | -------------------------------------------------------------- | -------------------------------------------------------------------- |
| `contentSelector`        | `string \| string[]` | `['[data-markdown-content]', 'main', '[role="main"]', 'body']` | CSS selectors for the main content. The first one that matches wins. |
| `removeSelectors`        | `string[]`           | `[]`                                                           | More elements to remove, added to the built-in list.                 |
| `keepSelectors`          | `string[]`           | `[]`                                                           | Elements exempt from removal, added to the built-in list. They still go with a removed ancestor (a `form`, `nav` or `[hidden]` element), and their descendants can still be removed. |
| `defaultRemoveSelectors` | `boolean`            | `true`                                                         | Whether to apply the built-in removal and keep lists.                |

Built-in removal list ([`DEFAULT_REMOVE_SELECTORS`](../src/core/selectors.ts)):

- scripts, styles, `<noscript>` and `<template>`
- embeds: `<iframe>`, `<object>`, `<embed>`, `<canvas>`, inline `<svg>`, `data:` images
- decorative images: `alt=""`, `role="presentation"`, `role="none"`
- page chrome: `<nav>`, `<footer>`, the page-level `<header>`, landmark roles
- form controls: `<form>`, `<button>`, `<input>`, `<select>`, `<textarea>`, `<dialog>`
- hidden content: `[hidden]`, `[aria-hidden="true"]`, except [content behind a click](#tabs-and-accordions)
- anything marked `[data-markdown-ignore]`

Built-in keep list ([`DEFAULT_KEEP_SELECTORS`](../src/core/selectors.ts)): buttons that label content, meaning buttons inside headings, accordion triggers (`[aria-expanded]`) and tabs (`[role="tab"]`). An FAQ question rendered as `<h3><button>…</button></h3>` stays in the heading. Buttons outside text, such as a row of tabs, become separate lines. The checkboxes of task lists are kept too: those in `.task-list-item`, and `disabled` ones in a list item. Hidden and `[data-markdown-ignore]` elements are still removed.

Text written for screen readers (`.sr-only`, `.visually-hidden`) is kept, because agents don't see the page either. Hide the visual duplicate with `aria-hidden="true"`, which is removed. Skip links (`a.sr-only[href^="#"]`, `.skip-link`) are removed.

Selectors are matched against the whole document. This is why `body > header` works even when `<body>` is the content root. They are matched by [hast-util-select](https://github.com/syntax-tree/hast-util-select), which supports only compound selectors inside `:not()` and `:is()`: use `keepSelectors: ['h2 button']`, not `button:not(h2 button)`. Invalid and unsupported selectors are rejected when the config loads.

You can also mark content directly in your markup:

```astro
<main>
  <article data-markdown-content>…</article>   <!-- use this as the content root -->
  <div class="share" data-markdown-ignore>…</div> <!-- leave this out -->
</main>
```

### Tabs and accordions

Content a reader can reveal with a click is kept, even though the page hides it at first:

- Tab panels (`[role="tabpanel"]`) are all kept. Each starts with the name of its tab, such as `**pnpm**`, found through `aria-labelledby` or `aria-controls`. The list of tabs is removed.
- Collapsed panels are kept when an element with `aria-expanded` points to them with `aria-controls` and stays in the content itself.

Popups are still removed: targets of elements with `aria-haspopup`, and elements with a role such as `menu`, `listbox` or `dialog`. So are panels matching another removal selector, such as `nav`, `form` or `[data-markdown-ignore]`. On pages without `<main>`, check that a menu opened by a button outside of `<header>` and `<nav>` doesn't end up in the Markdown.

## Output

| Option          | Type                            | Default                                    | Description                                                                                                                                                                                                        |
| --------------- | ------------------------------- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `frontmatter`   | `boolean \| FrontmatterField[]` | `['title', 'description', 'url', 'image']` | Fields to emit, in this order. Available fields: `title`, `description`, `url`, `image`, `lang`. `false` disables frontmatter.                                                                                      |
| `jsonLd`        | `boolean`                       | `true`                                     | Add `<script type="application/ld+json">` blocks at the end as a fenced `json` block.                                                                                                                              |
| `absoluteUrls` | `boolean` | `true` | Resolve links and image sources to absolute URLs using `site`. Without `site`, they become root-relative. |
| `markdown`      | `MarkdownFormatOptions`         | `{ bullet: '-', rule: '-' }`               | Formatting options for [`remark-stringify`](https://github.com/remarkjs/remark/tree/main/packages/remark-stringify#options): `bullet`, `emphasis`, `strong`, `fence`, `rule`, `listItemIndent`, `setext` and more. |
| `outputPath`    | `'sibling' \| 'nested'`         | `'sibling'`                                | `'sibling'` writes `/docs/intro.md`. `'nested'` writes `/docs/intro/index.md`. The home page is always `/index.md`.                                                                                                 |
| `alternateLink` | `boolean`                       | `true`                                     | Add `<link rel="alternate" type="text/markdown">` to generated HTML, and a `Link` header to on-demand responses.                                                                                                   |
| `llmsTxt`       | `boolean \| LlmsTxtOptions \| LlmsTxtOptions[]` | `false`                    | Generate `/llms.txt` listing every Markdown page. See [llms.txt](llms-txt.md).                                                                                                                                         |

Definition lists become one line per term (`**Time**: 2-4 weeks`). Fragment links such as `#pricing` point to the HTML page, because the ids they target exist only there. Placeholder links (`href="#"`) keep only their text.

How frontmatter fields are filled:

| Field         | Source, first match wins                                                       |
| ------------- | ------------------------------------------------------------------------------ |
| `title`       | `<meta name="title">`, then `og:title`, then `twitter:title`, then `<title>`   |
| `description` | `<meta name="description">`, then `og:description`, then `twitter:description` |
| `url`         | `<link rel="canonical">`, then `og:url`, then the page URL                     |
| `image`       | `og:image`, then `twitter:image`                                               |
| `lang`        | `<html lang>`                                                                  |

## Server

| Option               | Type                               | Default  | Description                                                                                                                                       |
| -------------------- | ---------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `contentNegotiation` | `boolean` | `true` | Serve Markdown for `Accept: text/markdown` in dev, on on-demand pages, in the generated Cloudflare Worker and in the Netlify edge function. |
| `contentSignal`      | `false \| string \| ContentSignal` | `false`  | Add a [`Content-Signal`](https://contentsignals.org) header to Markdown responses, for example `{ aiTrain: false, search: true, aiInput: true }`. |
| `middleware` | `boolean \| 'auto'` | `'auto'` | Inject the on-demand middleware and the `/[...path].md` route. `'auto'` does this for `output: 'server'`. See [On-demand pages in static projects](on-demand.md#on-demand-pages-in-static-projects). |

## Cloudflare

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `cloudflare` | `boolean \| CloudflareOptions` | `false` | Write deployment files for [Workers static assets](https://developers.cloudflare.com/workers/static-assets/). `true` enables everything below. |
| `cloudflare.headers` | `boolean` | `true` | Add a `/*.md` rule with `Content-Signal` to `_headers` when `contentSignal` is set. |
| `cloudflare.worker` | `boolean` | `true` | Write `_worker.js`, a Worker that answers `Accept: text/markdown` with the page's Markdown file, and add it to `.assetsignore`. Static output only. |
| `cloudflare.negotiation` | `'rewrite' \| 'redirect'` | `'rewrite'` | `'rewrite'` serves the Markdown at the page URL. `'redirect'` sends a `302` to the `.md` URL. |

See [Cloudflare](cloudflare.md) for the Wrangler setup.

## Netlify

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `netlify` | `boolean` | `false` | Write an edge function that answers `Accept: text/markdown` with the page's Markdown file, and `_headers` rules for `Vary` and `Content-Signal`. |

See [Netlify](netlify.md) for the details.

## Hooks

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

## Existing files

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

In a browser or an edge runtime, import it from `astro-agent-markdown/convert`. This entry point needs neither Node.js nor Astro, and it doesn't validate the options:

```js
import { htmlToMarkdown } from 'astro-agent-markdown/convert';
```

In a Web Worker, let your bundler resolve the `worker` export condition before `browser`. Otherwise a dependency (`decode-named-character-reference`) expects `document`. With Vite, set `resolve.conditions` to `['worker', ...defaultClientConditions]`.
