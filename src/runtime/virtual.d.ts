declare module 'virtual:astro-agent-markdown/config' {
	export const config: import('../core/http.js').HandlerConfig;
	/** `true` when running `astro dev`, which converts pages in its own middleware. */
	export const isDev: boolean;
	/** Page routes in priority order. */
	export const pageRoutes: import('./extension.js').PageRoute[];
}
