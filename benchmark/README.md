# Benchmark

Compares the Markdown that Astro integrations generate for the same static site. Every integration runs with its default options and a pinned version.

```sh
cd benchmark
pnpm install --frozen-lockfile
pnpm start
```

The command builds the site once per integration, writes the generated Markdown to [`results/`](results) and updates the tables below. Node.js 22.12 or later is required.

## How to read it

- The site has three pages: [`index`](src/content/docs/index.mdx) with Starlight components, [`reference`](src/pages/reference.astro) with plain HTML, and [`about`](src/pages/about.astro) without a `<main>` element.
- Each row is one check from [`cases.js`](cases.js): ✓ passed, – not passed. Checks accept every common Markdown syntax, such as `*` for lists or indented code. They aren't weighted, so the number of passed checks is not a score.
- The pages and checks were written by the author of `astro-agent-markdown`, and they cover cases that it was built to handle. Your pages may contain others, so compare the output for your own site.
- Some differences are choices, not defects. Keeping a `hidden` element or a form label may be what you want, and most integrations have options that change it.
- Only the content of the Markdown files is compared, not `llms.txt`, content negotiation, on-demand pages or the detection of agents.

## Results

<!-- results:start -->

### Kept content

|  | `astro-agent-markdown` 0.3.0 | `@puralex/astro-markdown-for-agents` 0.4.0 | `astro-llms-md` 3.0.4 | `astro-llms-txt` 1.0.1 | `astro-madao` 0.4.1 |
| --- | :-: | :-: | :-: | :-: | :-: |
| Inactive tab | ✓ | ✓ | ✓ | ✓ | ✓ |
| Name of a tab next to its content | ✓ | – | – | – | – |
| State of a task list | ✓ | – | – | ✓ | – |
| Title of a callout | ✓ | – | ✓ | – | ✓ |
| Closed `<details>` | ✓ | ✓ | ✓ | ✓ | ✓ |
| Collapsed FAQ answer | ✓ | ✓ | ✓ | ✓ | ✓ |
| Heading with a button inside | ✓ | ✓ | ✓ | – | ✓ |
| Text in an inline SVG | – | ✓ | – | – | ✓ |
| Link to an embedded video | – | – | – | – | – |

### Structure

|  | `astro-agent-markdown` 0.3.0 | `@puralex/astro-markdown-for-agents` 0.4.0 | `astro-llms-md` 3.0.4 | `astro-llms-txt` 1.0.1 | `astro-madao` 0.4.1 |
| --- | :-: | :-: | :-: | :-: | :-: |
| Code block on its own lines | ✓ | – | ✓ | ✓ | ✓ |
| Language of highlighted code | ✓ | – | – | ✓ | – |
| Language from `class="language-ts"` | ✓ | – | ✓ | ✓ | – |
| Table | ✓ | ✓ | ✓ | ✓ | – |
| List with three levels | ✓ | – | ✓ | ✓ | ✓ |
| List starting at 3 | ✓ | – | ✓ | ✓ | ✓ |
| Strikethrough | ✓ | – | – | ✓ | – |
| Space between a link and its description | ✓ | – | – | – | – |
| Space between a folder and its label | ✓ | – | – | – | – |
| Absolute links and images | ✓ | – | – | ✓ | – |

### Left out

|  | `astro-agent-markdown` 0.3.0 | `@puralex/astro-markdown-for-agents` 0.4.0 | `astro-llms-md` 3.0.4 | `astro-llms-txt` 1.0.1 | `astro-madao` 0.4.1 |
| --- | :-: | :-: | :-: | :-: | :-: |
| Navigation inside `<main>` | ✓ | ✓ | – | ✓ | – |
| Header and footer without `<main>` | ✓ | ✓ | – | ✓ | – |
| Form labels and buttons | ✓ | – | – | – | – |
| Plain `hidden` element | ✓ | – | – | – | – |
| Decorative image (`alt=""`) | ✓ | – | – | – | – |
| Links without text | – | ✓ | ✓ | ✓ | ✓ |
| Links to tabs that only exist in the HTML | ✓ | – | – | – | – |

### Tokens

| Page | HTML | `astro-agent-markdown` 0.3.0 | `@puralex/astro-markdown-for-agents` 0.4.0 | `astro-llms-md` 3.0.4 | `astro-llms-txt` 1.0.1 | `astro-madao` 0.4.1 |
| --- | :-: | :-: | :-: | :-: | :-: | :-: |
| `index` | 10952 | 187 | 151 | 202 | 201 | 168 |
| `reference` | 720 | 274 | 205 | 241 | 243 | 215 |
| `about` | 108 | 22 | 8 | 33 | 25 | 19 |

<!-- results:end -->

Tokens are counted with the `o200k_base` encoding; other models count differently. Fewer tokens aren't always better: a shorter file can mean missing content. Absolute links, frontmatter and JSON-LD make the output of `astro-agent-markdown` longer than most others here.

### Where `astro-agent-markdown` falls short

- Text inside an inline `<svg>` is lost, because inline SVG elements are removed. Repeat it in a caption if it matters.
- A `<video>` without fallback text becomes a link without text.
- Embedded videos are lost, because `<iframe>` elements are removed. None of the compared integrations keep them by default. `keepSelectors: ['iframe']` turns them into links.

## Not in the tables

[`astro-slop`](https://github.com/yaroslav/astro-slop) takes a different approach. You write a `.md.ts` endpoint for each page or route, usually from the Markdown source of a content collection, and it provides the helpers. The result depends on these endpoints, so there are no default files to compare. Its latest version at the time of writing, 0.2.1, supports Astro 6, while this benchmark uses Astro 7.

## Corrections

If a check is unfair or a result is out of date, please [open an issue](https://github.com/lukasz-adamski/astro-agent-markdown/issues).
