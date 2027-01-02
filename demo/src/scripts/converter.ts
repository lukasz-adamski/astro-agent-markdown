import { EXAMPLE } from './example';
import type { ConvertRequest, ConvertResponse } from './messages';

const DELAY = 200;

function find<T extends HTMLElement>(id: string): T {
	const element = document.getElementById(id);
	if (!element) throw new Error(`Missing #${id}`);
	return element as T;
}

const html = find<HTMLTextAreaElement>('html');
const url = find<HTMLInputElement>('url');
const markdown = find<HTMLTextAreaElement>('markdown');
const status = find('status');
const copy = find<HTMLButtonElement>('copy');

const worker = new Worker(new URL('./convert.worker.ts', import.meta.url), { type: 'module' });
let latest = 0;
let timer: number | undefined;

function convert(): void {
	latest++;
	if (!html.value.trim()) {
		show('', 'Paste the HTML of a page to see its Markdown.');
		return;
	}
	if (url.value && !URL.canParse(url.value)) {
		show('', 'Enter a complete page URL, such as https://example.com/docs/.');
		return;
	}
	worker.postMessage({ id: latest, html: html.value, url: url.value } satisfies ConvertRequest);
}

function schedule(): void {
	window.clearTimeout(timer);
	timer = window.setTimeout(convert, DELAY);
}

function show(text: string, message: string): void {
	markdown.value = text;
	status.textContent = message;
	copy.disabled = text === '';
}

function describe(htmlTokens: number, markdownTokens: number): string {
	const change = Math.round((1 - markdownTokens / htmlTokens) * 100);
	const comparison = change >= 0 ? `${change}% fewer` : `${-change}% more`;
	return `${htmlTokens.toLocaleString('en')} → ${markdownTokens.toLocaleString('en')} tokens, ${comparison}`;
}

worker.addEventListener('message', ({ data }: MessageEvent<ConvertResponse>) => {
	if (data.id !== latest) return;
	if (data.status === 'converted') show(data.markdown, describe(data.htmlTokens, data.markdownTokens));
	else if (data.status === 'skipped')
		show('', 'This page gets no Markdown version: it is a redirect, noindex or opted out.');
	else show('', `Conversion failed: ${data.message}`);
});
worker.addEventListener('error', () => show('', 'The converter could not be loaded. Reload the page to try again.'));

html.addEventListener('input', schedule);
url.addEventListener('input', schedule);
find('example').addEventListener('click', () => {
	html.value = EXAMPLE;
	convert();
});
copy.addEventListener('click', async () => {
	await navigator.clipboard.writeText(markdown.value);
	copy.textContent = 'Copied';
	window.setTimeout(() => {
		copy.textContent = 'Copy';
	}, 1500);
});

if (!html.value) html.value = EXAMPLE;
convert();
