// The binder note's list when the world gets in the way: a sync that brings the list before the notes it names (#44),
// and a note that can't be written for a while, as one another program has open can't on Windows (#45). Here the note is
// made read-only on the disk, so it is Obsidian's own write that fails.
import { chmodSync, existsSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import { B, NOTE, VIEW, contents, file, flush, j, openView, tidy, until, reload } from './view-helpers.mjs';

export const specs = [];
export const tier = 'guard';
const test = (name, fn) => specs.push({ name: 'binder writes: ' + name, fn: async (p, h, t) => { try { await fn(p, h, t); } finally { for (const n of [NOTE, LF, PRO]) if (existsSync(join(p.vaultDir, n))) chmodSync(join(p.vaultDir, n), 0o644); await p.sleep(300); await tidy(p).catch(() => {}); } } });
const PRO = 'The Lighthouse/Prologue.md';
const LF = 'Longform demo/Index.md';
const L = 'The Lighthouse/';
const move = (p, how, path) => p.ev(`${B}.${how}(${file(path)}).then(() => 1)`);
const shown = (p) => p.ev(`${B}.orderedChildren(${file('The Lighthouse')}).map(f => f.name)`);
const notices = (p) => p.ev(`[...document.querySelectorAll('.notice')].map(n => n.textContent).join(' | ')`);
/** The list as another device's sync writes it, straight to the disk, and Obsidian having read it. */
async function arrives(p, names) {
	const at = join(p.vaultDir, NOTE);
	writeFileSync(at, readFileSync(at, 'utf8').replace(/^contents:\n/m, (m) => m + names.map((n) => `  - ${n}\n`).join('')));
	await until(p, `(app.metadataCache.getFileCache(${file(NOTE)})?.frontmatter?.contents || []).includes(${j(names[0])})`, 8000);
	await p.sleep(300);
}

test('notes a sync has listed but not brought yet keep their places when the writer moves something first', async (p, h, t) => {
	await arrives(p, ['New A', 'New B', 'New C']);
	await move(p, 'moveUp', L + 'Epilogue.md');
	await flush(p);
	const list = await contents(p);
	t.eq(j(list.slice(0, 3)), j(['New A', 'New B', 'New C']), 'still first in the list: ' + j(list));
	t.ok(list.indexOf('Epilogue') < list.indexOf('Part Two/'), 'and the move is written');
	for (const n of ['New A', 'New B', 'New C']) writeFileSync(join(p.vaultDir, L + n + '.md'), n + ' text.\n');
	await until(p, `!!${file(L + 'New C.md')}`, 8000);
	await p.sleep(600);
	t.eq(j((await shown(p)).slice(0, 4)), j(['New A.md', 'New B.md', 'New C.md', 'Prologue.md']), 'and they show where the other device put them');
});

test('a listed note that never comes is let go a week on, and one deleted here is let go at once', async (p, h, t) => {
	await arrives(p, ['Never']);
	await move(p, 'moveUp', L + 'Epilogue.md');
	await flush(p);
	t.ok((await contents(p)).includes('Never'), 'kept to begin with');
	await p.ev(`app.vault.delete(${file(L + 'Prologue.md')}).then(() => 1)`);
	await flush(p);
	t.ok(!(await contents(p)).includes('Prologue'), 'a note deleted here goes');
	await p.ev(`(() => { const all = app.loadLocalStorage('binders-awaited'); for (const k in all[${j(NOTE)}]) all[${j(NOTE)}][k] -= 8 * 864e5; app.saveLocalStorage('binders-awaited', all); return 1; })()`);
	await move(p, 'moveDown', L + 'Epilogue.md');
	await flush(p);
	t.ok(!(await contents(p)).includes('Never'), 'after a week the next write lets it go: ' + j(await contents(p)));
});

test('a move made while the binder note can’t be written is written when it can be, with what was moved meanwhile', async (p, h, t) => {
	const before = await contents(p);
	chmodSync(join(p.vaultDir, NOTE), 0o444);
	await move(p, 'moveDown', L + 'Prologue.md');
	await p.sleep(1200);
	t.eq(j(await contents(p)), j(before), 'nothing could be written yet');
	await move(p, 'moveUp', L + 'Epilogue.md');
	const want = await shown(p);
	t.eq(j(want), j(['Part One', 'Prologue.md', 'Epilogue.md', 'Part Two']), 'both moves show');
	t.ok(await until(p, `[...document.querySelectorAll('.notice')].some(n => n.textContent.includes('couldn’t be saved yet'))`, 20000), 'the writer is told: ' + await notices(p));
	chmodSync(join(p.vaultDir, NOTE), 0o644);
	t.ok(await until(p, `[...document.querySelectorAll('.notice')].some(n => n.textContent.includes('is saved'))`, 35000), 'and told when it is saved');
	t.eq(j((await contents(p)).filter((x) => !/\/./.test(x))), j(['Part One/', 'Prologue', 'Epilogue', 'Part Two/']), 'both moves are on the disk');
	await reload(p);
	t.eq(j(await shown(p)), j(want), 'and there after a restart');
	p.errors.length = 0; // (the failed writes are logged)
});

test('a Longform project’s order waits for its index note in the same way', async (p, h, t) => {
	const at = join(p.vaultDir, LF), before = readFileSync(at, 'utf8');
	const kids = () => p.ev(`(() => { const b = ${B}.all().find(b => b.note.path === ${j(LF)}); return ${B}.orderedChildren(b.folder).map(f => f.path); })()`);
	const was = await kids();
	chmodSync(at, 0o444);
	await move(p, 'moveDown', was[0]);
	await p.sleep(1200);
	const want = await kids();
	t.ok(j(want) !== j(was), 'the move shows');
	chmodSync(at, 0o644);
	for (let i = 0; i < 80 && readFileSync(at, 'utf8') === before; i++) await p.sleep(100);
	t.ok(readFileSync(at, 'utf8') !== before, 'and is written once it can be');
	t.eq(j(await kids()), j(want), 'as it showed');
	p.errors.length = 0;
});

const M = `${VIEW}.current`;
async function typeInManuscript(p, words) {
	await openView(p, 'The Lighthouse');
	await p.ev(`(() => { ${VIEW}.setMode('manuscript'); return 1; })()`);
	await until(p, `${M}?.scenes?.some(s => s.file.path === ${j(PRO)} && s.live)`, 8000);
	await p.ev(`(async () => { const m = ${M}; await m.focusScene(m.scenes.find(s => s.file.path === ${j(PRO)}), 'end'); return 1; })()`);
	await p.sleep(500);
	await p.type(words);
}
const comes = async (p, at, words, ms = 40000) => { for (let i = 0; i < ms / 200 && !readFileSync(at, 'utf8').includes(words); i++) await p.sleep(200); return readFileSync(at, 'utf8'); };

test('words typed in the manuscript while their note can’t be written are saved when it can be, with nothing more typed', async (p, h, t) => {
	const at = join(p.vaultDir, PRO), before = readFileSync(at, 'utf8');
	chmodSync(at, 0o444);
	await typeInManuscript(p, ' Typed while locked');
	await p.sleep(4000);
	t.eq(readFileSync(at, 'utf8'), before, 'not on the disk yet');
	chmodSync(at, 0o644);
	t.eq((await comes(p, at, 'Typed while locked')).split('Typed while locked').length - 1, 1, 'every word is in the note, once');
	p.errors.length = 0;
});

test('and they are saved when the manuscript was closed meanwhile; a note changed elsewhere by then keeps that change', async (p, h, t) => {
	const at = join(p.vaultDir, PRO);
	for (const elsewhere of [false, true]) {
		const words = elsewhere ? ' Second words.' : ' First words.';
		await typeInManuscript(p, words);
		chmodSync(at, 0o444);
		await p.ev(`(() => { ${VIEW}.setMode('corkboard'); return 1; })()`);
		await p.sleep(700);
		t.ok(!readFileSync(at, 'utf8').includes(words), 'not on the disk as it closes');
		chmodSync(at, 0o644);
		if (elsewhere) {
			const text = readFileSync(at, 'utf8') + '\nFrom another device.\n';
			writeFileSync(at, text);
			t.ok(await until(p, `[...document.querySelectorAll('.notice')].some(n => n.textContent.includes('File recovery'))`, 20000), 'the writer is told where the words are');
			t.eq(readFileSync(at, 'utf8'), text, 'the other device’s text is not written over');
		} else t.ok((await comes(p, at, words)).includes(words), 'the words are in the note');
	}
	p.errors.length = 0;
});
