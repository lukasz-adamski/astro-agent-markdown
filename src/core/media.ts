import type { Element, Root } from 'hast';
import { select } from 'hast-util-select';
import { toString as hastToString } from 'hast-util-to-string';
import { SKIP, visit } from 'unist-util-visit';
import { decodePathname } from './routing.js';

const PLAYERS = new Set(['video', 'audio']);

/**
 * `<video>` and `<audio>` become links to their file, with their fallback
 * content as the text. Most have none, which would leave `[](/intro.mp4)`, so
 * they are labelled with their accessible name or file name. Players without a
 * file to link to are removed. Inside of a link, where Markdown allows no other
 * link, they only stay as the text of a link that has no other content.
 */
export function labelMedia(tree: Root): void {
	visit(tree, 'element', (node, index, parent) => {
		if (node.tagName === 'a') {
			unlinkMedia(node);
			return SKIP;
		}
		if (!isPlayer(node) || !parent || index === undefined || hasContent(node)) return undefined;
		if (!source(node)) {
			parent.children.splice(index, 1);
			return [SKIP, index];
		}
		node.children.push({ type: 'text', value: label(node) });
		return SKIP;
	});
}

function unlinkMedia(link: Element): void {
	const players: { player: Element; parent: Element }[] = [];
	visit(link, 'element', (node, _, parent) => {
		if (!isPlayer(node) || parent?.type !== 'element') return undefined;
		players.push({ player: node, parent });
		return SKIP;
	});
	for (const { player, parent } of players) {
		const index = parent.children.indexOf(player);
		parent.children.splice(index, 1);
		if (!hasContent(link)) parent.children.splice(index, 0, { type: 'text', value: label(player) });
	}
}

function isPlayer(element: Element): boolean {
	return PLAYERS.has(element.tagName);
}

/** Whether the element has text, images or links, not counting players. */
function hasContent({ children }: Element): boolean {
	const content: Root = { type: 'root', children };
	return hastToString(content).trim() !== '' || select('img, a', content) !== undefined;
}

function label(player: Element): string {
	const { ariaLabel, title } = player.properties;
	const fileName = source(player)
		?.replace(/[?#].*$/, '')
		.split('/')
		.pop();
	const names = [ariaLabel, title, decodePathname(fileName ?? ''), player.tagName];
	return names.map((name) => String(name ?? '').trim()).find(Boolean) ?? '';
}

/** The file the player links to, unless it is embedded in the page. */
function source(player: Element): string | undefined {
	const value = player.properties.src || select('source[src]', player)?.properties.src;
	return typeof value === 'string' && !value.startsWith('data:') ? value : undefined;
}
