import type { MiddlewareHandler } from 'astro';

const PROTECTED = new Set(['/admin', '/users/secret']);

export const onRequest: MiddlewareHandler = ({ url }, next) =>
	PROTECTED.has(url.pathname.replace(/\/$/, '')) ? new Response('Unauthorized', { status: 401 }) : next();
