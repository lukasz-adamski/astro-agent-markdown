# Cloudflare

[← README](../README.md)

How to deploy a static site to [Workers static assets](https://developers.cloudflare.com/workers/static-assets/) so that agents can ask for Markdown, [with the generated Worker](#with-the-generated-worker) or [without a Worker](#without-a-worker). The options are listed in [Configuration](configuration.md#cloudflare).

## With the generated Worker

With `cloudflare: true`, a static build writes three extra files to `dist/`:

| File | Purpose |
| --- | --- |
| `_headers` | A `/*.md` rule with `Content-Signal`, when `contentSignal` is set. Appended to your own `public/_headers` if you have one. |
| `_worker.js` | A Worker that serves the page's Markdown file for `Accept: text/markdown` and adds `Vary: Accept` to HTML. It also completes the headers of static files: `charset=utf-8` on `.md` and `.txt` files and a canonical `Link` from each `.md` file to its page. It imports `astro-agent-markdown/cloudflare`, which Wrangler bundles (about 6 KiB). |
| `.assetsignore` | Lists `_worker.js`, so the Worker isn't uploaded as a public file. |

Static assets serve `.md` and `.txt` files as `text/markdown` and `text/plain` without a `charset` in production (`wrangler dev` adds one). The files are UTF-8, but clients that follow the HTTP defaults, such as Python's `requests`, decode them as ISO-8859-1 and garble every non-ASCII character. A `Content-Type` line in `_headers` can't fix this: its rules also apply to the HTML 404 page of a missing file. The Worker, or the zone rules [below](#without-a-worker), add the charset to successful responses only.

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

## Without a Worker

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
