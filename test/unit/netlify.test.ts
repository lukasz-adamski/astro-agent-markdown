import { afterEach, describe, expect, it, vi } from 'vitest';
import { createEdgeFunction } from '../../src/netlify/edge-function.js';

const request = (path: string, headers: Record<string, string> = {}, method = 'GET') =>
	new Request(`https://example.com${path}`, { method, headers: { accept: 'text/markdown', ...headers } });

/** Replaces the request to the site made by the edge function. */
function stubSite(body: string | null, init: ResponseInit) {
	const site = vi.fn(async (_request: Request) => new Response(body, init));
	vi.stubGlobal('fetch', site);
	return site;
}

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('createEdgeFunction', () => {
	it('serves the Markdown file at the page URL', async () => {
		const site = stubSite('# Intro\n', { headers: { 'content-type': 'text/markdown' } });
		const options = { base: '/docs', outputPath: 'nested', contentSignal: 'search=yes' } as const;
		const response = await createEdgeFunction(options)(request('/docs/intro/', { cookie: 'a=b' }));
		expect(site.mock.calls[0]?.[0].url).toBe('https://example.com/docs/intro/index.md');
		expect(site.mock.calls[0]?.[0].headers.get('cookie')).toBe('a=b');
		expect(await response?.text()).toBe('# Intro\n');
		expect(Object.fromEntries(response?.headers ?? [])).toEqual({
			'content-signal': 'search=yes',
			'content-type': 'text/markdown; charset=utf-8',
			vary: 'Accept',
		});
	});

	it('drops the encoding of the response, which fetch has already decoded', async () => {
		const headers = { 'content-type': 'text/markdown', 'content-encoding': 'gzip', 'content-length': '5' };
		const site = stubSite('# Intro\n', { headers });
		const response = await createEdgeFunction()(request('/intro/', { 'accept-encoding': 'zstd' }));
		expect(site.mock.calls[0]?.[0].headers.has('accept-encoding')).toBe(false);
		expect(response?.headers.has('content-encoding')).toBe(false);
		expect(response?.headers.has('content-length')).toBe(false);
	});

	it('keeps HEAD and conditional requests', async () => {
		const site = stubSite(null, { status: 304, headers: { etag: '"a"' } });
		const response = await createEdgeFunction()(request('/intro/', { 'if-none-match': '"a"' }, 'HEAD'));
		expect(site.mock.calls[0]?.[0].method).toBe('HEAD');
		expect(site.mock.calls[0]?.[0].headers.get('if-none-match')).toBe('"a"');
		expect(response?.status).toBe(304);
	});

	it('continues to the site when there is no Markdown to serve', async () => {
		const html = { headers: { 'content-type': 'text/html' } };
		const site = stubSite('<h1>Not found</h1>', { status: 404, ...html });
		const edgeFunction = createEdgeFunction();
		expect(await edgeFunction(request('/private/'))).toBeUndefined();
		stubSite('<h1>App</h1>', html);
		expect(await edgeFunction(request('/private/'))).toBeUndefined();
		expect(await edgeFunction(request('/intro/', { accept: 'text/markdown;q=0.5, text/html' }))).toBeUndefined();
		expect(await edgeFunction(request('/intro/', {}, 'POST'))).toBeUndefined();
		expect(site).toHaveBeenCalledTimes(1);
	});
});
