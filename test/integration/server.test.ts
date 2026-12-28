import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import { build, preview } from 'astro';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

type PreviewServer = Awaited<ReturnType<typeof preview>>;

const root = fileURLToPath(new URL('../fixtures/server/', import.meta.url));

describe('on-demand rendering', () => {
	let server: PreviewServer;
	const get = (path: string, headers?: Record<string, string>) =>
		fetch(`http://localhost:${server.port}${path}`, { headers });

	beforeAll(async () => {
		await build({ root, logLevel: 'silent' });
		server = await preview({ root, logLevel: 'silent', server: { port: await freePort() } });
	});

	afterAll(async () => {
		await server?.stop();
	});

	it('advertises the Markdown version on HTML responses', async () => {
		const response = await get('/dynamic');
		expect(response.headers.get('content-type')).toMatch(/^text\/html/);
		expect(response.headers.get('vary')).toBe('Accept');
		expect(response.headers.get('link')).toBe('</dynamic.md>; rel="alternate"; type="text/markdown"');
	});

	it('negotiates Markdown with the Accept header', async () => {
		const response = await get('/dynamic?name=agent', { accept: 'text/markdown' });
		expect(response.status).toBe(200);
		expect(response.headers.get('content-type')).toBe('text/markdown; charset=utf-8');
		expect(response.headers.get('content-signal')).toBe('ai-train=no, search=yes, ai-input=yes');
		expect(response.headers.get('set-cookie')).toBe('visited=yes');
		expect(await response.text()).toContain('# Hello agent\n\nRendered at request time.');
	});

	it('serves /page.md for on-demand pages', async () => {
		const response = await get('/dynamic.md?name=extension');
		expect(response.headers.get('content-type')).toBe('text/markdown; charset=utf-8');
		const body = await response.text();
		expect(body).toContain('description: Rendered on demand');
		expect(body).toContain('# Hello extension');
		expect(body).not.toContain('Menu');
	});

	it('serves /page.md for dynamic routes, which capture it before the injected route', async () => {
		const response = await get('/users/abc.md');
		expect(response.headers.get('content-type')).toBe('text/markdown; charset=utf-8');
		expect(response.headers.get('link')).toContain('rel="canonical"');
		expect(await response.text()).toContain('# User abc\n');
	});

	it('supports paths outside ASCII', async () => {
		const path = `/users/${encodeURIComponent('żółw')}`;
		const page = await get(path);
		expect(page.status).toBe(200);
		expect(page.headers.get('link')).toBe(`<${path}.md>; rel="alternate"; type="text/markdown"`);
		expect(await (await get(`${path}.md`)).text()).toContain('# User żółw\n');
		expect(await (await get(`/${encodeURIComponent('zażółć')}.md`)).text()).toContain('# Static route\n');
	});

	it('leaves dynamic endpoints serving .md files alone', async () => {
		expect(await (await get('/files/readme.md')).text()).toBe('file readme.md');
	});

	it('answers 404 for opted-out prerendered pages below a dynamic route', async () => {
		expect((await get('/users/hidden')).status).toBe(200);
		expect((await get('/users/hidden.md')).status).toBe(404);
	});

	it('applies the middleware of the project to .md URLs', async () => {
		for (const path of ['/users/secret', '/users/secret.md', '/admin', '/admin.md']) {
			expect((await get(path)).status, path).toBe(401);
		}
	});

	it('returns 404 for unknown pages when the 404 page is prerendered', async () => {
		const missing = await get('/missing.md');
		expect(missing.status).toBe(404);
		expect((await get('/dynamic.md')).status).toBe(200);
	});

	it('serves generated files for prerendered pages', async () => {
		const response = await get('/index.md');
		expect(await response.text()).toContain('# Static home');
	});

	it('leaves non-HTML responses untouched', async () => {
		const response = await get('/api.json', { accept: 'text/markdown' });
		expect(await response.json()).toEqual({ ok: true });
	});
});

/** The preview server does not report the port it bound when given port 0. */
function freePort(): Promise<number> {
	return new Promise((resolve, reject) => {
		const probe = createServer().listen(0, () => {
			const address = probe.address();
			probe.close(() => (typeof address === 'object' && address ? resolve(address.port) : reject()));
		});
	});
}
