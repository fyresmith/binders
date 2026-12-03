// Helpers for the binder view specs (specs-view.mjs, specs-corkboard.mjs).
import { expand, real } from './menu-routes.mjs';
export const j = (x) => JSON.stringify(x);
export const PL = `app.plugins.plugins.binders`;
export const B = `${PL}.binders`;
export const NOTE = 'The Lighthouse/The Lighthouse.md';
export const file = (path) => `app.vault.getAbstractFileByPath(${j(path)})`;
/** The binder view in the active tab (or the first one open). */
export const VIEW = `(app.workspace.getLeavesOfType('binders-view').find(l => l === app.workspace.getMostRecentLeaf()) || app.workspace.getLeavesOfType('binders-view')[0])?.view`;

/** Polls an expression until it's truthy; returns its last value. */
export async function until(p, expr, ms = 3000) {
	let v;
	for (let i = 0; i < ms / 50; i++) { v = await p.ev(expr).catch(() => undefined); if (v) return v; await p.sleep(50); }
	return v;
}
export const read = (p, path) => p.ev(`app.vault.adapter.read(${j(path)})`);
export const exists = (p, path) => p.ev(`app.vault.adapter.exists(${j(path)})`);
/** Every note's text, by path. */
export const texts = (p) => p.ev(`(async () => { const o = {}; for (const f of app.vault.getMarkdownFiles()) o[f.path] = await app.vault.adapter.read(f.path); return o; })()`);
/** A note's frontmatter and body, split by hand so we test the bytes on disk. */
export function split(text) {
	const m = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(text);
	return m ? { yaml: m[1], body: m[2] } : { yaml: '', body: text };
}
/** The `contents` list as written on disk. */
export async function contents(p, path = NOTE) {
	const lines = split(await read(p, path)).yaml.split('\n');
	const i = lines.findIndex((l) => /^contents:/.test(l)), out = [];
	if (i < 0) return out;
	for (const l of lines.slice(i + 1)) { const m = /^\s+- (.*)$/.exec(l); if (!m) break; out.push(m[1].replace(/^(["'])(.*)\1$/, '$2')); }
	return out;
}
/** Presses a button of the dialog that's asking something, in whichever window it opened (the settings have their own
    in Obsidian 1.13). True if there was one. */
export const answer = (p, button) => p.ev(`(async () => {
	const tab = app.setting?.activeTab?.containerEl, docs = [...new Set([document, tab?.ownerDocument].filter(Boolean))];
	for (let i = 0; i < 30; i++) {
		for (const d of docs) {
			const m = [...d.querySelectorAll('.modal')].filter(m => !tab || !m.contains(tab)).pop();
			const b = m && [...m.querySelectorAll('button')].find(b => b.textContent === ${j(button)});
			if (b) { b.click(); await new Promise(r => setTimeout(r, 300)); return true; }
		}
		await new Promise(r => setTimeout(r, 100));
	}
	return false;
})()`);
export const flush = (p) => p.ev(`${B}.flush().then(() => 1)`);
/** Removes folders and notes a test made (the runner restores the rest), then writes anything pending. Obsidian's
    "File system operation timed out" (a slow disk, as on GitHub's runners) is let go: the test has passed by now, and the
    runner puts the vault back before the next test anyway. Any other error, and a flush that never ends (the runner's
    limit fails that test), still fail the test. */
export async function tidy(p) {
	await p.ev(`(async () => {
		const slow = (e) => /File system operation timed out/i.test(String(e?.message ?? e));
		const keep = new Set(['The Lighthouse', 'The Lighthouse/Part One', 'The Lighthouse/Part Two', 'Longform demo']);
		const extra = app.vault.getAllLoadedFiles().filter(f => f.children && f.path !== '/' && !keep.has(f.path));
		try { for (const f of extra.sort((a, b) => b.path.length - a.path.length)) if (app.vault.getAbstractFileByPath(f.path)) await app.vault.delete(f, true); } catch (e) { if (!slow(e)) throw e; }
		try { await ${B}.flush(); } catch (e) { if (!slow(e)) throw e; }
	})().then(() => 1)`);
	await p.sleep(100);
}
export const withTidy = (fn) => async (p, h, t) => { try { await fn(p, h, t); } finally { await tidy(p); } };

/** Opens the binder view on a folder, as the plugin does, and waits for it to draw. */
export async function openView(p, folder = 'The Lighthouse', newLeaf = false) {
	await p.ev(`(async () => { await ${B}.ready; await ${PL}.openBinder(${file(folder)}, ${j(newLeaf)}); })().then(() => 1)`);
	await until(p, `!!document.querySelector('.workspace-leaf.mod-active .binders-view .binders-toolbar')`);
	await p.sleep(250);
}
/** State of the active binder view. */
export const viewState = (p) => p.ev(`(() => { const l = app.workspace.getLeavesOfType('binders-view').find(l => l === app.workspace.getMostRecentLeaf()) || app.workspace.getLeavesOfType('binders-view')[0]; return l ? l.getViewState().state : null; })()`);
/** Cards shown, in order: their paths. */
export const cards = (p) => p.ev(`[...document.querySelectorAll('.workspace-leaf.mod-active .binders-card[data-path]')].map(c => c.dataset.path)`);
export const selected = (p) => p.ev(`[...document.querySelectorAll('.workspace-leaf.mod-active .binders-card.is-selected')].map(c => c.dataset.path)`);
export const card = (path) => `.workspace-leaf.mod-active .binders-card[data-path="${path}"]`;
/** Titles of the visible menu's items. */
export const menuItems = (p) => p.ev(`[...document.querySelectorAll('.menu .menu-item-title')].map(e => e.textContent)`);
/** Every title a menu on screen offers, drawers included (Move, Snapshots, Export as, More, Cards, Export): each drawer is
    opened by the pointer, so this is for a computer's menu. For asking "is this action offered?" of a grouped menu. */
export async function menuItemsAll(p) {
	const out = new Set(await menuItems(p));
	const drawers = await p.ev(`[...document.querySelectorAll('.menu .menu-item.has-submenu')].map(e => e.querySelector('.menu-item-title')?.textContent).filter(t => ${j(['Move', 'Snapshots', 'Export as', 'More', 'Cards', 'Export'])}.includes(t))`);
	for (const d of drawers) {
		const at = await p.ev(`(() => { const it = [...document.querySelectorAll('.menu .menu-item')].find(e => e.querySelector('.menu-item-title')?.textContent === ${j(d)}); if (!it) return null; const r = it.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
		if (!at) continue;
		await p.move(at.x, at.y, 3);
		await p.sleep(450);
		for (const t of await menuItems(p)) out.add(t);
	}
	// (the drawers are shut again: the pointer rests on a plain row of the first menu, as the menu was found)
	const rest = await p.ev(`(() => { const m = document.querySelector('.menu'); const it = m && [...m.querySelectorAll('.menu-item:not(.has-submenu):not(.is-label)')][0]; if (!it) return null; const r = it.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
	if (rest && drawers.length) { await p.move(rest.x, rest.y, 3); await p.sleep(350); }
	return [...out];
}
/** Clicks the visible menu item with this title (in the last menu shown, e.g. a submenu). A row in a drawer (menu-routes.mjs)
    is found by opening the drawer first. */
export async function clickMenu(p, title) {
	const path = await expand(p, [title]);
	for (let i = 0; i < path.length - 1; i++) await hoverMenu(p, await real(p, path[i]));
	title = await real(p, path[path.length - 1]);
	const ok = await p.ev(`(() => { const all = [...document.querySelectorAll('.menu .menu-item')].filter(e => e.querySelector('.menu-item-title')?.textContent === ${j(title)}); const it = all[all.length - 1]; if (!it) return false; it.click(); return true; })()`);
	if (!ok) throw new Error(`no menu item “${title}”: ` + (await menuItems(p)).join(', '));
	await p.sleep(200);
}
/** A new note from "New" (or "New note", where that is all it would offer) in the binder view's toolbar: after the card or row in hand, or last. Its title is left
    ready to type over; with `name`, that is typed and Enter pressed. (A mouse; a touch test taps the button itself.) */
export async function newNote(p, name = null, leaf = '.workspace-leaf.mod-active') {
	const btn = await p.at(`${leaf} .binders-new-button`);
	// (where New would offer only a note, the button is “New note” and makes it at once, with no menu)
	const direct = await p.ev(`document.querySelector('${leaf} .binders-new-button')?.getAttribute('aria-label') === 'New note'`);
	await p.click(btn.x, btn.y);
	if (!direct) {
		await until(p, `!!document.querySelector('.menu')`);
		await clickMenu(p, 'New note');
	}
	await until(p, `document.activeElement?.matches('${leaf} :is(.binders-card[data-path], .binders-outliner-row) input')`);
	if (name == null) return;
	await p.type(name);
	await p.key('Enter');
}

/** Hovers a menu item (opens its submenu); a row that is in a drawer, or a drawer that was renamed ("Move to" is "Move"),
    is found through menu-routes.mjs. */
export async function hoverMenu(p, title) {
	const path = await expand(p, [title]);
	for (const t of path) await hoverOne(p, await real(p, t));
}
async function hoverOne(p, title) {
	const at = await p.ev(`(() => { const it = [...document.querySelectorAll('.menu .menu-item')].find(e => e.querySelector('.menu-item-title')?.textContent === ${j(title)}); if (!it) return null; const r = it.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
	if (!at) throw new Error(`no menu item “${title}”`);
	await p.move(at.x, at.y, 3);
	await p.click(at.x, at.y);
	await p.sleep(300);
}
/** Closes open menus as a person would (Escape), so Obsidian forgets them too. */
export async function closeMenus(p) {
	for (let i = 0; i < 3 && (await p.ev(`document.querySelectorAll('.menu').length`)); i++) { await p.key('Escape'); await p.sleep(150); }
}
/** Checks every note but the ones named is byte-for-byte what it was; `moved` maps old paths to new ones. */
export function same(t, before, after, { skip = [], moved = {} } = {}) {
	for (const [path, text] of Object.entries(before)) {
		if (skip.includes(path)) continue;
		t.eq(after[moved[path] ?? path], text, `“${path}” is unchanged`);
	}
}
/** Sets the frontmatter of a note as an external app would, bypassing Obsidian. */
export const writeRaw = (p, path, text) => p.ev(`app.vault.adapter.write(${j(path)}, ${j(text)}).then(() => 1)`);
/** Reloads Obsidian (mobile or desktop), waiting for Binders to be back. */
export async function reload(p, mobile = null) {
	await p.ev(`(() => { setTimeout(() => ${mobile == null ? 'location.reload()' : `app.emulateMobile(${mobile})`}, 50); return 1; })()`);
	await p.sleep(1500);
	for (let i = 0; i < 80; i++) { if (await p.ev(`!!(window.app && app.workspace?.layoutReady && app.plugins?.plugins?.binders?.explorer${mobile == null ? '' : ` && app.isMobile === ${mobile}`})`).catch(() => false)) break; await p.sleep(250); }
	await p.ev(`app.plugins.plugins.binders.binders.ready.then(() => 1)`);
	await p.sleep(800);
	p.errors.length = 0; // a reload logs Electron's own warnings again
}

/** Waits until what a selector matches has stopped moving and changing size (a layout settles after a resize, a
    scroll or a redraw, later the busier the machine is). Returns its last rect, or null if it never settles in `ms`. */
export async function settled(p, sel, { still = 300, ms = 6000 } = {}) {
	let last = '', since = Date.now();
	for (const t0 = Date.now(); Date.now() - t0 < ms; await p.sleep(50)) {
		const r = await p.ev(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height, innerWidth, innerHeight].map(Math.round).join(); })()`).catch(() => null);
		if (r !== last) { last = r; since = Date.now(); } else if (r && Date.now() - since >= still) return r;
	}
	return null;
}
