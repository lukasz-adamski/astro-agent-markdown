export interface ConvertRequest {
	id: number;
	html: string;
	url: string;
}

export type ConvertResponse = { id: number } & (
	| { status: 'converted'; markdown: string; htmlTokens: number; markdownTokens: number }
	| { status: 'skipped' }
	| { status: 'failed'; message: string }
);
