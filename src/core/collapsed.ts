import type { Element, ElementContent, Root } from 'hast';
import { select } from 'hast-util-select';
import { toString as hastToString } from 'hast-util-to-string';
import { SKIP, visit } from 'unist-util-visit';
import { MEDIA } from './selectors.js';

/** Roles of popups, which hold controls rather than content of the page. */
const POPUP_ROLES = new Set(['menu', 'listbox', 'dialog', 'alertdialog', 'tree', 'grid']);

/**
 * Unhides content a reader can reveal with a click: inactive tab panels, and
 * collapsed panels controlled by an `aria-expanded` element. Only elements
 * outside of removed ones count, so the panel of a button in the site header
 * stays hidden. Removal selectors other than `[hidden]` still apply to panels.
 *
 * @param matchRemoved Matches the elements to remove in the current document.
 * @returns The elements to remove, without the revealed panels.
 */
export function revealCollapsed(content: Element, matchRemoved: () => Set<Element>): Set<Element> {
	const { tabPanels, controlled } = findHiddenPanels(content);
	const removedWhenHidden = matchRemoved();
	if (!tabPanels.length && !controlled.size) return removedWhenHidden;

	const targets = new Set([...controlled.values()].flat());
	const properties = new Map([...targets].map((panel) => [panel, panel.properties]));
	for (const panel of [...tabPanels, ...targets]) {
		const { hidden, ariaHidden, ...visible } = panel.properties;
		panel.properties = visible;
	}
	const removed = matchRemoved();

	// Walks the content that stays, entering a panel once an element that controls it is found.
	const closed = new Set(targets);
	const reached = new Set<Element>();
	const queue = [content];
	for (const start of queue) {
		visit(start, 'element', (node) => {
			if (removed.has(node)) return SKIP;
			if (closed.has(node)) {
				reached.add(node);
				return SKIP;
			}
			for (const panel of controlled.get(node) ?? []) {
				if (closed.delete(panel) && reached.has(panel)) queue.push(panel);
			}
			return undefined;
		});
	}

	for (const panel of closed) {
		panel.properties = properties.get(panel) ?? panel.properties;
		if (removedWhenHidden.has(panel)) removed.add(panel);
	}
	return removed;
}

/** Hidden tab panels, and other hidden panels by the elements that control them. */
function findHiddenPanels(content: Element): { tabPanels: Element[]; controlled: Map<Element, Element[]> } {
	const tabPanels: Element[] = [];
	const controls: Element[] = [];
	const hidden = new Map<string, Element>();
	visit(content, 'element', (node) => {
		const { id, role, ariaExpanded } = node.properties;
		if (ariaExpanded !== undefined && !opensPopup(node)) controls.push(node);
		if (!isHidden(node)) return;
		if (role === 'tabpanel') tabPanels.push(node);
		else if (typeof id === 'string' && !hidden.has(id) && !isPopup(node)) hidden.set(id, node);
	});

	const controlled = new Map<Element, Element[]>();
	for (const control of controls) {
		const panels = idList(control.properties.ariaControls).flatMap((id) => hidden.get(id) ?? []);
		if (panels.length) controlled.set(control, panels);
	}
	return { tabPanels, controlled };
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

/** Removes `nodes` and the parents they leave without words or media, such as the list items around tabs. */
function removeWithEmptyParents(parent: Element, nodes: Set<Element>): boolean {
	const { length } = parent.children;
	let changed = false;
	parent.children = parent.children.filter((child) => {
		if (child.type !== 'element') return true;
		if (nodes.has(child)) return false;
		if (!removeWithEmptyParents(child, nodes)) return true;
		changed = true;
		return /[\p{L}\p{N}]/u.test(hastToString(child)) || select(MEDIA, child) !== undefined;
	});
	return changed || parent.children.length !== length;
}

function isHidden({ properties }: Element): boolean {
	return (properties.hidden !== undefined && properties.hidden !== false) || properties.ariaHidden === 'true';
}

/** A menu, dialog or list of options, possibly as the only child of a wrapper. */
function isPopup(element: Element): boolean {
	const { role, ariaModal } = element.properties;
	if (POPUP_ROLES.has(String(role)) || ariaModal === 'true' || element.tagName === 'dialog') return true;
	const children = element.children.filter((child) => child.type !== 'text' || child.value.trim() !== '');
	return children.length === 1 && children[0]?.type === 'element' && isPopup(children[0]);
}

/** `aria-haspopup` announces a menu, dialog or list of options. */
function opensPopup({ properties }: Element): boolean {
	return properties.ariaHasPopup !== undefined && properties.ariaHasPopup !== 'false';
}

function idList(value: Element['properties'][string]): string[] {
	return Array.isArray(value) ? value.map(String) : typeof value === 'string' ? value.split(/\s+/) : [];
}
