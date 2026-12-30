import type { Element, ElementContent, Root } from 'hast';

/** One end of the text of a node. */
interface Edge {
	char: string;
	/** The text is shown to screen readers only. */
	hidden: boolean;
}

export interface SpacingRules {
	/** Elements that flow with the text around them. */
	phrasing: Set<string>;
	isVisuallyHidden(element: Element): boolean;
}

/** Elements whose whitespace is significant. */
const VERBATIM = new Set(['pre', 'code', 'kbd', 'samp']);

/** Set off by position rather than by a space. */
const ATTACHED = new Set(['sub', 'sup']);

/** Characters before and after which a missing space is noticeable. */
const BEFORE_SPACE = /[\p{L}\p{N}\p{Pe}\p{Pf}.,:;!?%]/u;
const AFTER_SPACE = /[\p{L}\p{N}\p{Ps}\p{Pi}\p{Sc}]/u;

/**
 * Adds the space that styles put between adjacent inline elements:
 * - between screen-reader text and the word next to it, as in
 *   `<span class="sr-only">Directory</span>src`;
 * - after a link followed by another element, when their parent has no text of
 *   its own and so lays out elements rather than a sentence, as in
 *   `<div><a>Title</a><span>Description</span></div>`.
 *
 * A space at the end of a link moves after it: `[Title ](/)Text` → `[Title](/) Text`,
 * or is dropped before punctuation.
 * Words split by markup, such as `<a>plugin</a>s`, are left alone.
 */
export function separateAdjacent(parent: Root | Element, rules: SpacingRules): void {
	if (parent.type === 'element' && VERBATIM.has(parent.tagName)) return;
	const isLayout = !parent.children.some((child) => child.type === 'text' && child.value.trim() !== '');

	const children: ElementContent[] = [];
	let previous: ElementContent | undefined;
	for (const child of parent.children as ElementContent[]) {
		if (child.type === 'element') separateAdjacent(child, rules);
		const start = edge(child, 'start', rules);
		if (start === undefined) {
			children.push(child);
			continue;
		}
		const end = previous && edge(previous, 'end', rules);
		if (previous && start && end) {
			const hasInnerSpace = isLink(previous) && /\s/.test(end.char);
			if (hasInnerSpace) trimEnd(previous as Element);
			if (hasInnerSpace ? AFTER_SPACE.test(start.char) : needsSpace(previous, end, child, start, isLayout)) {
				children.push({ type: 'text', value: ' ' });
			}
		}
		children.push(child);
		previous = child;
	}
	parent.children = children;
}

function needsSpace(left: ElementContent, end: Edge, right: ElementContent, start: Edge, isLayout: boolean): boolean {
	if (!BEFORE_SPACE.test(end.char) || !AFTER_SPACE.test(start.char)) return false;
	if (end.hidden !== start.hidden) return true;
	return isLayout && isLink(left) && right.type === 'element' && !ATTACHED.has(right.tagName);
}

function isLink(node: ElementContent | undefined): boolean {
	return node?.type === 'element' && node.tagName === 'a';
}

/** Removes the whitespace at the end of the last text in `element`. */
function trimEnd(element: Element): void {
	const last = element.children.findLast((child) => child.type === 'element' || child.type === 'text');
	if (last?.type === 'element') trimEnd(last);
	else if (last) last.value = last.value.trimEnd();
}

/** `undefined` for nodes without content, `null` when a block or media element is at the edge. */
function edge(node: ElementContent, side: 'start' | 'end', rules: SpacingRules): Edge | null | undefined {
	if (node.type === 'text') {
		const char = side === 'start' ? [...node.value.slice(0, 2)][0] : [...node.value.slice(-2)].at(-1);
		return char === undefined ? undefined : { char, hidden: false };
	}
	if (node.type !== 'element') return undefined;
	if (!rules.phrasing.has(node.tagName) || node.tagName === 'img' || node.tagName === 'br') return null;

	const children = side === 'start' ? node.children : node.children.toReversed();
	for (const child of children) {
		const found = edge(child, side, rules);
		if (found === undefined) continue;
		return found && { char: found.char, hidden: found.hidden || rules.isVisuallyHidden(node) };
	}
	return undefined;
}
