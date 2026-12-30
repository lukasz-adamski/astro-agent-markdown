import type { Element, ElementContent, Root } from 'hast';
import { toString as hastToString } from 'hast-util-to-string';
import { SKIP, visit } from 'unist-util-visit';

/** Roles of popups, which hold controls rather than content of the page. */
const POPUP_ROLES = new Set(['menu', 'listbox', 'dialog', 'alertdialog', 'tree', 'grid']);

/**
 * Unhides content a reader can reveal with a click: inactive tab panels, and
 * collapsed panels controlled by an `aria-expanded` element. Only elements
 * outside of removed ones count, so the panel of a button in the site header
 * stays hidden. Removal selectors other than `[hidden]` still apply to panels.
 *
 * @returns Whether anything was unhidden, which can expose further panels.
 */
export function revealCollapsed(content: Element, removed: Set<Element>): boolean {
	const hidden = new Map<string, Element>();
	const panels: Element[] = [];
	const controlled: string[] = [];

	visit(content, 'element', (node) => {
		const { id } = node.properties;
		if (typeof id === 'string' && isHidden(node) && !hidden.has(id)) hidden.set(id, node);
	});
	visit(content, 'element', (node) => {
		if (node.properties.role === 'tabpanel' && isHidden(node)) panels.push(node);
		if (removed.has(node)) return SKIP;
		if (node.properties.ariaExpanded !== undefined && !opensPopup(node)) {
			controlled.push(...idList(node.properties.ariaControls));
		}
		return undefined;
	});

	for (const id of controlled) {
		const target = hidden.get(id);
		if (target && !POPUP_ROLES.has(String(target.properties.role))) panels.push(target);
	}
	for (const panel of panels) {
		delete panel.properties.hidden;
		delete panel.properties.ariaHidden;
	}
	return panels.length > 0;
}

/**
 * Puts the name of each tab above its panel, `**pnpm**`, and removes the tab,
 * as a list of tabs says nothing without the panels. Tabs without a panel stay.
 *
 * @param tabs Tabs of the document, including those outside of the content.
 */
export function labelTabPanels(content: Element, tabs: Element[]): void {
	const panels: { panel: Element; parent: Element }[] = [];
	visit(content, 'element', (node, _index, parent) => {
		if (node.properties.role === 'tabpanel' && parent?.type === 'element') panels.push({ panel: node, parent });
	});

	const labelled = new Set<Element>();
	for (const { panel, parent } of panels) {
		const tab = findTab(panel, tabs);
		const label = tab && hastToString(tab).replace(/\s+/g, ' ').trim();
		if (!label) continue;
		labelled.add(tab);
		if (startsWithBlock(panel, label)) continue;
		parent.children.splice(parent.children.indexOf(panel), 0, {
			type: 'element',
			tagName: 'p',
			properties: {},
			children: [{ type: 'element', tagName: 'strong', properties: {}, children: [{ type: 'text', value: label }] }],
		});
	}
	if (labelled.size) removeWithEmptyParents(content, labelled);
}

export function findTabs(tree: Root): Element[] {
	const tabs: Element[] = [];
	visit(tree, 'element', (node) => {
		if (node.properties.role === 'tab') tabs.push(node);
	});
	return tabs;
}

function findTab(panel: Element, tabs: Element[]): Element | undefined {
	const labels = idList(panel.properties.ariaLabelledBy);
	const { id } = panel.properties;
	return (
		tabs.find((tab) => typeof tab.properties.id === 'string' && labels.includes(tab.properties.id)) ??
		tabs.find((tab) => typeof id === 'string' && idList(tab.properties.ariaControls).includes(id))
	);
}

/** Whether the first block of `element` is exactly `text`, such as a heading repeating the tab. */
function startsWithBlock(element: Element, text: string): boolean {
	let current: ElementContent | undefined = element;
	while (current?.type === 'element') {
		if (hastToString(current).trim() === text) return true;
		current = current.children.find((child) => child.type !== 'text' || child.value.trim() !== '');
	}
	return false;
}

/** Removes `nodes` and the parents they leave without text, such as the list items around tabs. */
function removeWithEmptyParents(parent: Element, nodes: Set<Element>): boolean {
	const { length } = parent.children;
	let changed = false;
	parent.children = parent.children.filter((child) => {
		if (child.type !== 'element') return true;
		if (nodes.has(child)) return false;
		if (!removeWithEmptyParents(child, nodes)) return true;
		changed = true;
		return hastToString(child).trim() !== '';
	});
	return changed || parent.children.length !== length;
}

function isHidden({ properties }: Element): boolean {
	return (properties.hidden !== undefined && properties.hidden !== false) || properties.ariaHidden === 'true';
}

/** `aria-haspopup` announces a menu, dialog or list of options. */
function opensPopup({ properties }: Element): boolean {
	return properties.ariaHasPopup !== undefined && properties.ariaHasPopup !== 'false';
}

function idList(value: Element['properties'][string]): string[] {
	return Array.isArray(value) ? value.map(String) : typeof value === 'string' ? value.split(/\s+/) : [];
}
