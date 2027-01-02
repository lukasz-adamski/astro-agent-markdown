# llms.txt

[← README](../README.md)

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
