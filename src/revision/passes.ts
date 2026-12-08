import { Modal, Notice, Setting, TFile, TFolder, editorInfoField, type App } from 'obsidian';
import { StateEffect, StateField, type Extension } from '@codemirror/state';
import { Decoration, EditorView, ViewPlugin, WidgetType, type DecorationSet, type ViewUpdate } from '@codemirror/view';
import type BindersPlugin from '../main';
import { parts } from '../scene-text';
import { compare, reworded } from '../snapshot-text';
import { isScene, snapshotsOf, takeSnapshot } from '../snapshots';

/* PROTOTYPE: revision passes. "Start revision pass" takes a snapshot of every scene, named "Revision pass N". An
   editor then colours the words that are new since each pass's snapshot: a word that is new since pass 2 has pass
   2's colour, one that is new since pass 1 only has pass 1's. Nothing is written in a note: the colour is a
   decoration, worked out again a moment after the text changes. "Show revision deletions" also draws, struck
   through, what the newest pass's snapshot has and the note no longer does. */

const TITLE = /^Revision pass (\d+)$/;
const COLOURS = 5;

interface Base { n: number; body: string }
interface Mark { from: number; to: number; n: number }
/** Text that is gone: where it was, and whether it was a whole paragraph. */
interface Cut { at: number; text: string; block: boolean; n: number }

/** What the writer chose, kept on this device (a prototype: not in the plugin's settings). A colour of null is the theme's. */
interface Options { shown: boolean; cuts: boolean; colours: (string | null)[] }
const KEY = 'binders-revision-passes';
/** What a colour field shows for a pass whose colour is the theme's. */
const THEME = ['#e93147', '#086ddd', '#08b94e', '#7852ee', '#ec7500'];
let opt: Options = { shown: true, cuts: false, colours: THEME.map((): string | null => null) };
let theApp: App | null = null;

function applyColours(): void {
	opt.colours.forEach((c, i) => { if (c) document.body.style.setProperty(`--binders-pass-${i + 1}`, c); else document.body.style.removeProperty(`--binders-pass-${i + 1}`); });
}
function load(app: App): void {
	theApp = app;
	const had = app.loadLocalStorage(KEY) as Partial<Options> | null;
	if (had && typeof had === 'object') opt = { shown: had.shown !== false, cuts: had.cuts === true, colours: THEME.map((_, i) => (typeof had.colours?.[i] === 'string' ? had.colours[i] : null)) };
	applyColours();
}
function save(): void { theApp?.saveLocalStorage(KEY, opt); applyColours(); repaint(); }
const bases = new Map<string, Base[]>();
const live = new Set<Painter>();

const setPasses = StateEffect.define<{ marks: Mark[]; cuts: Cut[] }>();

class Gone extends WidgetType {
	constructor(private readonly cut: Cut) { super(); }
	eq(o: Gone): boolean { return o.cut.text === this.cut.text && o.cut.block === this.cut.block && o.cut.n === this.cut.n; }
	toDOM(): HTMLElement {
		const el = createEl(this.cut.block ? 'div' : 'span');
		el.className = `binders-pass-cut binders-pass-${((this.cut.n - 1) % COLOURS) + 1}${this.cut.block ? ' is-block' : ''}`;
		el.textContent = this.cut.block ? this.cut.text : this.cut.text + ' ';
		return el;
	}
}
const marks = Array.from({ length: COLOURS }, (_, i) => Decoration.mark({ class: `binders-pass binders-pass-${i + 1}` }));

const field = StateField.define<DecorationSet>({
	create: () => Decoration.none,
	update(value, tr) {
		value = value.map(tr.changes);
		for (const e of tr.effects) if (e.is(setPasses)) {
			const len = tr.state.doc.length;
			value = Decoration.set([
				...e.value.marks.filter((r) => r.from < r.to && r.to <= len).map((r) => marks[(r.n - 1) % COLOURS].range(r.from, r.to)),
				...e.value.cuts.filter((c) => c.at <= len).map((c) => Decoration.widget({ widget: new Gone(c), block: c.block, side: -1 }).range(c.at)),
			], true);
		}
		return value;
	},
	provide: (f) => EditorView.decorations.from(f),
});

/** A note's pass snapshots, oldest pass first: for each pass, the first snapshot taken with its name. */
async function basesOf(plugin: BindersPlugin, file: TFile): Promise<Base[]> {
	const had = bases.get(file.path);
	if (had) return had;
	const out = new Map<number, Base>();
	if (isScene(plugin, file)) for (const s of (await snapshotsOf(plugin, file)).reverse()) {
		const m = TITLE.exec(s.title);
		if (m && !out.has(Number(m[1]))) out.set(Number(m[1]), { n: Number(m[1]), body: s.body });
	}
	const list = [...out.values()].sort((a, b) => a.n - b.n);
	bases.set(file.path, list);
	return list;
}

/** Where, in `after`, the words are that `before` doesn't have (`add`), and what `before` has that `after`
    doesn't, with the place in `after` it was at (`cut`). */
function changes(before: string, after: string): { add: [number, number][]; cut: { at: number; text: string; block: boolean }[] } {
	const lines: { at: number; text: string }[] = [];
	let at = 0;
	for (const l of after.split('\n')) { if (l.trim()) lines.push({ at, text: l.trimEnd() }); at += l.length + 1; }
	const rows = compare(before, after), add: [number, number][] = [], cut: { at: number; text: string; block: boolean }[] = [];
	if (rows.filter((r) => r.kind !== 'old').length !== lines.length) return { add, cut };
	const lead = (t: string) => t.length - t.trimStart().length, some = (i: number) => !!rows[i]?.pieces.some((p) => p.changed);
	let k = 0;
	rows.forEach((r, i) => {
		// (a reworded paragraph is an old row and then a new row, at least one of them with words marked)
		const pair = r.kind === 'old' ? rows[i + 1]?.kind === 'new' && (some(i) || some(i + 1)) : r.kind === 'new' && rows[i - 1]?.kind === 'old' && (some(i - 1) || some(i));
		if (r.kind === 'old') {
			if (!pair) { cut.push({ at: k < lines.length ? lines[k].at : after.length, text: r.pieces.map((p) => p.text).join(''), block: true }); return; }
			// the words taken out, each run where it was among the new paragraph's words
			const line = lines[k], starts: number[] = [], re = /\S+\s*/g, base = line.at + lead(line.text);
			for (let m = re.exec(line.text.trimStart()); m; m = re.exec(line.text.trimStart())) starts.push(base + m.index);
			let w = 0;
			for (const st of reworded(r.pieces, rows[i + 1].pieces)) {
				if (st.kind === 'old') cut.push({ at: w < starts.length ? starts[w] : line.at + line.text.length, text: st.words.join(' '), block: false });
				else w += st.words.length;
			}
			return;
		}
		const line = lines[k++];
		if (r.kind === 'same') return;
		if (!pair) { add.push([line.at + lead(line.text), line.at + line.text.length]); return; }
		let p = line.at + lead(line.text);
		for (const piece of r.pieces) { if (piece.changed) add.push([p, p + piece.text.length]); p += piece.text.length; }
	});
	return { add, cut };
}

function marksFor(text: string, list: Base[]): { marks: Mark[]; cuts: Cut[] } {
	const off = parts(text).front.length, body = text.slice(off), level = new Uint8Array(body.length);
	const per = list.map((b) => changes(b.body.replace(/\r\n?/g, '\n'), body)), cuts: Cut[] = [];
	if (opt.shown) per.forEach((c, i) => { for (const [from, to] of c.add) level.fill(list[i].n, from, to); });
	// What a pass's snapshot has and the note doesn't was taken out in that pass or a later one: from the newest
	// back, each pass is given what no later pass already has at that place.
	const later = new Map<string, string[]>();
	if (opt.cuts) for (let i = per.length - 1; i >= 0; i--) {
		const mine: [string, string][] = [];
		for (const x of per[i].cut) {
			const key = String(x.at) + ':' + String(x.block);
			let text = x.text;
			for (const t of later.get(key) ?? []) text = text === t ? '' : text.replace(t, ' ');
			text = x.block ? text : text.replace(/\s+/g, ' ').trim();
			if (text.trim()) cuts.push({ at: off + x.at, text, block: x.block, n: list[i].n });
			mine.push([key, x.text]);
		}
		for (const [key, t] of mine) later.set(key, [...(later.get(key) ?? []), t]);
	}
	const out: Mark[] = [];
	for (let i = 0; i < level.length;) {
		let j = i + 1;
		while (j < level.length && level[j] === level[i]) j++;
		if (level[i]) out.push({ from: off + i, to: off + j, n: level[i] });
		i = j;
	}
	return { marks: out, cuts };
}

class Painter {
	private timer = 0;
	private gone = false;
	constructor(private readonly view: EditorView, private readonly plugin: BindersPlugin) { live.add(this); this.later(0); }
	update(u: ViewUpdate): void { if (u.docChanged) this.later(300); }
	later(ms: number): void { window.clearTimeout(this.timer); this.timer = window.setTimeout(() => { void this.paint(); }, ms); }
	private async paint(): Promise<void> {
		const file = this.view.state.field(editorInfoField, false)?.file ?? null;
		const list = (opt.shown || opt.cuts) && file ? await basesOf(this.plugin, file) : [];
		if (this.gone) return;
		const next = list.length ? marksFor(this.view.state.doc.toString(), list) : { marks: [], cuts: [] };
		if (!next.marks.length && !next.cuts.length && !this.view.state.field(field).size) return;
		this.view.dispatch({ effects: setPasses.of(next) });
	}
	destroy(): void { this.gone = true; window.clearTimeout(this.timer); live.delete(this); }
}

export const passes = (plugin: BindersPlugin): Extension => { load(plugin.app); return [field, ViewPlugin.define((view) => new Painter(view, plugin))]; };

function repaint(): void { bases.clear(); for (const p of live) p.later(0); }

export function togglePasses(): void {
	opt.shown = !opt.shown;
	save();
	new Notice(opt.shown ? 'Revision colours shown.' : 'Revision colours hidden.');
}

export function toggleCuts(): void {
	opt.cuts = !opt.cuts;
	save();
	new Notice(opt.cuts ? 'Revision deletions shown.' : 'Revision deletions hidden.');
}

/** The options' rows, drawn into a row that already has its name: in the dialog here, and in Binders' settings. */
export const PASS_TEXT = {
	shown: ['Colour what was added', 'The words that are new since each revision pass started.'],
	cuts: ['Show what was taken out', 'Struck through, where it was. Nothing is put back in the note.'],
} as const;
export const PASS_COUNT = COLOURS;
export function shownRow(row: Setting): void { row.addToggle((t) => t.setValue(opt.shown).onChange((v) => { opt.shown = v; save(); })); }
export function cutsRow(row: Setting): void { row.addToggle((t) => t.setValue(opt.cuts).onChange((v) => { opt.cuts = v; save(); })); }
export function colourRow(row: Setting, i: number): void {
	let quiet = false;
	row.addColorPicker((c) => {
		c.setValue(opt.colours[i] ?? THEME[i]).onChange((v) => { if (quiet) return; opt.colours[i] = v; save(); });
		row.addExtraButton((b) => b.setIcon('rotate-ccw').setTooltip('Use the theme’s colour').onClick(() => { quiet = true; c.setValue(THEME[i]); quiet = false; opt.colours[i] = null; save(); }));
	});
}

/** The options: what is shown, and each pass's colour. */
export class PassOptionsModal extends Modal {
	onOpen(): void {
		this.setTitle('Revision passes');
		const el = this.contentEl;
		shownRow(new Setting(el).setName(PASS_TEXT.shown[0]).setDesc(PASS_TEXT.shown[1]));
		cutsRow(new Setting(el).setName(PASS_TEXT.cuts[0]).setDesc(PASS_TEXT.cuts[1]));
		for (let i = 0; i < PASS_COUNT; i++) colourRow(new Setting(el).setName(`Pass ${i + 1}`), i);
	}
	onClose(): void { this.contentEl.empty(); }
}

/** Takes a snapshot of every scene of the binder, named for the next pass. */
export async function startPass(plugin: BindersPlugin, folder: TFolder): Promise<void> {
	const scenes: TFile[] = [];
	const walk = (f: TFolder) => { for (const c of plugin.binders.orderedChildren(f) ?? []) { if (c instanceof TFolder) walk(c); else if (isScene(plugin, c)) scenes.push(c); } };
	walk(folder);
	let n = 0;
	for (const s of scenes) for (const x of await snapshotsOf(plugin, s)) { const m = TITLE.exec(x.title); if (m) n = Math.max(n, Number(m[1])); }
	n++;
	let made = 0;
	try {
		for (const s of scenes) if ((await takeSnapshot(plugin, s, `Revision pass ${n}`))?.made) made++;
	} catch (e) {
		new Notice(e instanceof Error ? e.message : String(e));
	}
	repaint();
	new Notice(`Revision pass ${n} started: ${made} ${made === 1 ? 'note' : 'notes'} kept.`);
}
