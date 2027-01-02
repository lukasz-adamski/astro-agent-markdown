# Netlify

[← README](../README.md)

How to deploy to [Netlify](https://www.netlify.com) so that agents can ask for Markdown with `Accept: text/markdown`. The `.md` files themselves need no setup.

- [Setup](#setup)
- [How it works](#how-it-works)
- [Check a deployment](#check-a-deployment)

## Setup

```js
agentMarkdown({ netlify: true });
```

No `netlify.toml` is needed for this. Netlify picks the generated files up when it builds the site. It works with and without the `@astrojs/netlify` adapter.

## How it works

`astro build` writes:

| File | Purpose |
| --- | --- |
| `.netlify/v1/edge-functions/astro-agent-markdown/` | An [edge function](https://docs.netlify.com/build/edge-functions/overview/) that serves the page's Markdown file. It is self-contained and has no npm dependencies. |
| `_headers`, in the published directory | `Vary: Accept` on all static files, so caches keep HTML and Markdown apart, and `Content-Signal` on `.md` files when `contentSignal` is set. Appended to your own `public/_headers` if you have one. |

Keep `.netlify/` in your `.gitignore`.

The edge function only runs for requests that list `text/markdown` in `Accept`. Browsers never do, so their requests don't count as invocations. It reads the `.md` file with a second request to your site, and never converts HTML at request time.

Agents get the HTML page when it has no Markdown file (excluded or opted out), when they prefer HTML according to the `q` weights, and when the function fails.

With `contentNegotiation: false`, only the `Content-Signal` rule is written.

Limits:

- `.md` files have no canonical `Link` header to their HTML page, unlike on [Cloudflare](cloudflare.md).
- Netlify doesn't run edge functions on sites with [Split Testing](https://docs.netlify.com/manage/monitoring/split-testing/) enabled.

## Check a deployment

Replace the URL with a page of your site:

```sh
# Markdown: text/markdown; charset=utf-8 and Vary: Accept
curl -sD - https://example.com/docs/intro/ -H "Accept: text/markdown"

# HTML, with Vary: Accept
curl -sI https://example.com/docs/intro/

# HTML, because it is preferred
curl -sI https://example.com/docs/intro/ -H "Accept: text/markdown;q=0.5, text/html"
```
