# astro-agent-markdown

[![npm](https://img.shields.io/npm/v/astro-agent-markdown)](https://www.npmjs.com/package/astro-agent-markdown)
[![CI](https://github.com/lukasz-adamski/astro-agent-markdown/actions/workflows/ci.yml/badge.svg)](https://github.com/lukasz-adamski/astro-agent-markdown/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

An Astro integration that gives every page a clean Markdown version for AI agents, crawlers and other non-browser clients.

Pages stay as they are for people. Agents get the same content without navigation, scripts, styles or layout markup: fewer tokens, less noise. The idea comes from Cloudflare's [Markdown for Agents](https://developers.cloudflare.com/fundamentals/reference/markdown-for-agents/). This integration does the same thing inside Astro, so it doesn't depend on where you host.

**[Try it in your browser](https://lukasz-adamski.github.io/astro-agent-markdown/)**: paste the HTML of a page and see its Markdown.

```
/docs/install/      → HTML for browsers
/docs/install.md    → Markdown for agents
```

## Example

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

Starlight components such as tabs, asides and file trees are converted too. Content behind a click, such as inactive tabs and FAQ answers, is kept.

## Features

- **Static first.** At build time, a `.md` file is written next to every prerendered page. Any static host can serve it.
- **Generated from the final HTML**, whatever renders it: `.astro`, MDX, content collections, Starlight or components. If another integration post-processes HTML in `astro:build:done`, list it before this one.
- **Agent-friendly output.** YAML frontmatter from `<meta>` tags, absolute URLs, GFM tables, code fences with languages, and JSON-LD.
- **Discoverable.** `<link rel="alternate" type="text/markdown">` in every page, plus an optional [`llms.txt`](docs/llms-txt.md).
- **Configurable.** You choose the pages, the main content and the elements to remove. There are also rehype/remark plugins and a final `transform` hook.
- **Works in dev, on demand, on Cloudflare and on Netlify**, with content negotiation.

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
| `astro build` (prerendered pages) | static file | needs a server or edge rule ([details](docs/on-demand.md#content-negotiation-on-static-hosts)) | yes |
| `astro build` with `cloudflare` | static file | yes, with the generated Worker ([see below](#cloudflare-workers)) | yes |
| `astro build` with `netlify` | static file | yes, with the generated edge function ([see below](#netlify)) | yes |
| `astro dev` | yes | yes | yes |
| On-demand pages (`middleware`) | yes | yes | no ([details](docs/on-demand.md#hooks-and-on-demand-pages)) |

## Requesting Markdown

```sh
# Static file (works on any host)
curl https://example.com/docs/install.md

# Content negotiation (dev server, on-demand pages, Cloudflare Worker, Netlify edge function)
curl https://example.com/docs/install/ -H "Accept: text/markdown"
```

A request gets Markdown only when `text/markdown` is listed in `Accept` and is at least as preferred as `text/html`. Browsers never send it, so they keep getting HTML. Markdown responses also have `Vary: Accept` and, on `.md` URLs, a canonical `Link` to the HTML page ([all headers](docs/on-demand.md#response-headers)).

## Options

The defaults work for most sites. These are the options you're most likely to need:

| Option | Default | Description |
| --- | --- | --- |
| `include`, `exclude` | all pages | Glob patterns of pages to convert or skip. Redirects, error pages and `noindex` pages are skipped by default. |
| `contentSelector` | `main`, then `body` | CSS selectors for the main content. `data-markdown-content` marks it in your markup. |
| `removeSelectors` | `[]` | More elements to remove. Navigation, forms, scripts and hidden elements already are, and so is anything marked `data-markdown-ignore`. |
| `keepSelectors` | `[]` | Elements to keep even though the built-in list removes them. |
| `frontmatter` | `title`, `description`, `url`, `image` | Fields to emit, or `false`. |
| `llmsTxt` | `false` | Generate `/llms.txt`, and optionally `llms-full.txt`. |
| `contentSignal` | `false` | Add a [`Content-Signal`](https://contentsignals.org) header to Markdown responses. |
| `cloudflare` | `false` | Write the deployment files for Cloudflare Workers. |
| `netlify` | `false` | Write the deployment files for Netlify. |
| `middleware` | `'auto'` | Serve Markdown for on-demand pages. Set it to `true` in static projects with an adapter. |

```js
agentMarkdown({
	exclude: ['/admin/**'],
	removeSelectors: ['.toc', '.newsletter'],
	llmsTxt: { full: true },
	contentSignal: { aiTrain: false, search: true, aiInput: true },
});
```

## Cloudflare Workers

With `cloudflare: true`, a static build writes a small Worker that answers `Accept: text/markdown` from the static files. See [Cloudflare](docs/cloudflare.md) for the Wrangler setup and for use in an existing Worker.

### Cloudflare without a Worker

Zone rules can negotiate Markdown and add the missing `charset=utf-8` to `.md` and `.txt` files. See [Without a Worker](docs/cloudflare.md#without-a-worker).

## Netlify

With `netlify: true`, the build writes an edge function that answers `Accept: text/markdown` from the static files. It doesn't run for browsers, and needs no further setup. See [Netlify](docs/netlify.md).

## Documentation

- [Configuration](docs/configuration.md): every option, what is removed and kept, hooks, and `htmlToMarkdown` for use outside the integration
- [llms.txt](docs/llms-txt.md): sections, locales, several files and `llms-full.txt`
- [Cloudflare](docs/cloudflare.md): Workers static assets and zone rules
- [Netlify](docs/netlify.md): the generated edge function and how to check a deployment
- [Starlight](docs/starlight.md): what happens to its components, and use with `starlight-llms-txt`
- [On-demand pages and other hosts](docs/on-demand.md): response headers, dynamic routes, adapters and Vercel
- [Benchmark](benchmark/README.md): the output compared with other Astro integrations, including where this one falls short

## Contributing

Issues and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for the development setup, and [SECURITY.md](SECURITY.md) for reporting vulnerabilities.

## License

[MIT](LICENSE)
