# On-demand pages and other hosts

[← README](../README.md)

- [Response headers](#response-headers)
- [Hooks and on-demand pages](#hooks-and-on-demand-pages)
- [Dynamic routes](#dynamic-routes)
- [On-demand pages in static projects](#on-demand-pages-in-static-projects)
- [Content negotiation on static hosts](#content-negotiation-on-static-hosts)

## Response headers

Markdown responses have these headers:

| Header           | Value                                       |
| ---------------- | ------------------------------------------- |
| `Content-Type`   | `text/markdown; charset=utf-8`              |
| `Vary`           | `Accept`, merged with existing values       |
| `Content-Signal` | only when the `contentSignal` option is set |
| `Link`           | `<page URL>; rel="canonical"` on `.md` URLs, so search engines index the HTML page instead of the copy |

`Content-Length`, `Content-Encoding`, `ETag` and `Last-Modified` are removed, because they describe the HTML body. Other headers are kept, including cookies.

## Hooks and on-demand pages

The on-demand middleware runs inside your server bundle. Functions can't be serialized into it. So `rehypePlugins`, `remarkPlugins` and `transform` apply to the build and to `astro dev`, but not to server-rendered pages. All other options apply everywhere. The integration warns about this when you use both.

## Dynamic routes

A dynamic on-demand page such as `/blog/[slug].astro` also matches `/blog/post.md`. The middleware treats that URL as the Markdown version of `/blog/post`, so the page never receives a slug ending in `.md`. If a page needs such slugs, add its path to `exclude`. Endpoints that serve `.md` files themselves are not affected.

## On-demand pages in static projects

With `output: 'static'`, the default, you can still render some pages on demand with an adapter and `export const prerender = false`. `middleware: 'auto'` doesn't cover this case. The `/[...path].md` route is itself rendered on demand, so injecting it would turn every static project with an adapter into a server build. Opt in explicitly:

```js
agentMarkdown({ middleware: true });
```

`middleware: true` requires an adapter. Without one, the config fails with an error.

## Content negotiation on static hosts

A static host serves files and ignores `Accept`, so negotiation needs something in front of it. For prerendered pages, the `.md` files cover most agents. If you also need `Accept: text/markdown` on prerendered URLs, run code in front of the static files that maps `/docs/intro/` to `/docs/intro.md` when the header asks for Markdown: [Routing Middleware](https://vercel.com/docs/routing-middleware) on Vercel, or an [Edge Function](https://docs.netlify.com/build/edge-functions/overview/) on Netlify. Rewrites in `vercel.json` don't work for this, because Vercel looks for a static file first and finds the HTML page. Send `Vary: Accept` with both versions, so caches keep them apart. On Cloudflare, the [`cloudflare` option](cloudflare.md) does this for you, or you can use [zone rules without a Worker](cloudflare.md#without-a-worker).

The same applies to prerendered pages in a project with an adapter. The host serves their HTML before Astro runs.
