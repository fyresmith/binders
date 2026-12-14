import { applyOps, checkFormat, cleanPath, copyIn, diskList, diskPath, orderIn, isBinderNote, isFolderNote, keepPlaces, moveTo, orderChildren, readIndex, relPath, removeFrom, renameIn, restoreIn, settleNames, stepIndex, UnsupportedBinder } from '../src/model';
import { done, eq, ok } from './harness';

const j = (x: unknown) => JSON.stringify(x);

// recognising binder notes, and refusing newer formats
{
	ok(isBinderNote({ binder: 1 }), 'binder: 1 is a binder note');
	ok(isBinderNote({ binder: null }), 'a bare binder: property counts');
	ok(!isBinderNote({ title: 'x' }) && !isBinderNote(null) && !isBinderNote([]), 'other notes are not');
	const refused = (v: unknown) => { try { checkFormat({ binder: v }); return ''; } catch (e) { return e instanceof UnsupportedBinder ? e.message : 'other'; } };
	eq(refused(1), '', 'version 1 accepted');
	eq(refused(true), '', 'true accepted as version 1');
	ok(/newer version of Binders \(format 2\)/.test(refused(2)), 'version 2 refused');
	ok(/isn’t one Binders knows/.test(refused('2')) && /isn’t one Binders knows/.test(refused(0)), 'odd versions refused');
}

// reading the table of contents
{
	eq(cleanPath('./Part One//Arrival.md'), 'Part One/Arrival', 'paths tidied, .md dropped');
	eq(cleanPath('Part One\\'), 'Part One/', 'backslashes become slashes; a trailing slash marks a folder');
	eq(cleanPath(' Lead'), ' Lead', 'a name that starts with a space keeps it');
	eq(cleanPath('Trail '), 'Trail ', 'and one that ends with one');
	eq(cleanPath('Dir /Trail .md'), 'Dir /Trail ', 'in a folder named so too; the .md still goes');
	eq(cleanPath('Dir / '), 'Dir /', 'a part that is only spaces is no name: this is the folder');
	eq(j(readIndex({ binder: 1, contents: [' Lead', 'Mid', 'Trail ', 'Trail'] }).contents), j([' Lead', 'Mid', 'Trail ', 'Trail']), 'read as they are: “Trail ” and “Trail” are two notes');
	eq(j(orderChildren([' Lead', 'Mid', 'Trail '], '', ['Mid', 'Trail ', ' Lead'])), j([' Lead', 'Mid', 'Trail ']), 'and ordered by the list');
	// stray spaces typed round a name are still read, where what's meant is plain
	const there = new Set(['Prologue', 'Part One/', 'Part One/Arrival', ' Lead', 'Trail ', 'Trail']);
	eq(j(settleNames(['  Prologue  ', ' Part One / Arrival ', ' Lead', 'Trail ', 'Trail', ' Gone '], (x) => there.has(x))), j(['Prologue', 'Part One/Arrival', ' Lead', 'Trail ', 'Trail', ' Gone ']), 'an entry that names nothing as typed is read without its stray spaces; one that names a file is left');
	eq(j(settleNames(['Prologue', ' Prologue '], (x) => there.has(x))), j(['Prologue']), 'and counts once');
	const plain = ['Prologue', 'Part One/'];
	ok(settleNames(plain, (x) => there.has(x)) === plain, 'a list with nothing to settle is handed back as it is');
	const idx = readIndex({ binder: 1, contents: ['Prologue', 'Prologue', 7, '../escape', 'Part One/', 'Part One/Arrival.md'] });
	eq(j(idx.contents), j(['Prologue', '7', 'Part One/', 'Part One/Arrival']), 'duplicates and paths leaving the binder dropped; numbers read as names');
	eq(j(readIndex({ binder: 1, contents: [{ a: 1 }, ['x'], NaN, 'ok'] }).contents), j(['ok']), 'other non-strings dropped');
	// YAML reads a note named true or null as a boolean or nothing: they are still those names
	eq(j(readIndex({ binder: 1, contents: ['1984', true, 'no', null, 'Two'] }).contents), j(['1984', 'true', 'no', 'null', 'Two']), 'names YAML reads as true and null are kept, in place');
	// a name typed in the other Unicode form (decomposed é) is the same name as the composed one
		eq(j(readIndex({ binder: 1, contents: ['Cafe\u0301', 'Zed'] }).contents), j(['Caf\u00e9', 'Zed']), 'a hand-typed name is read in the composed form');
	// a bare "- " or "- true" is doubtful: a note of that name keeps its place, and junk is dropped on write; a quoted "true"
	// beside it is a name the writer meant, and numbers are names as they always were
	eq(j([...readIndex({ binder: 1, contents: ['1984', true, 'no', null, 'Two'] }).doubtful]), j(['true', 'null']), 'a true or null typed by hand is doubtful');
	eq(j([...readIndex({ binder: 1, contents: [true, 'true', null, 3.5] }).doubtful]), j(['null']), 'a quoted “true” beside a boolean one is not doubtful; a number is not doubtful');
	eq(j(readIndex({ binder: 1 }).contents), '[]', 'no contents: empty list');
}

// ordering a folder's children
{
	const contents = ['Prologue', 'Part One/', 'Part One/B', 'Part One/A', 'Epilogue'];
	eq(j(orderChildren(contents, '', ['Epilogue', 'Part One/', 'Prologue', 'Appendix'])), j(['Prologue', 'Part One/', 'Epilogue', 'Appendix']), 'listed first, in list order; unlisted after');
	eq(j(orderChildren(contents, 'Part One/', ['Part One/A', 'Part One/B', 'Part One/C'])), j(['Part One/B', 'Part One/A', 'Part One/C']), 'nested folders ordered by the list');
	// the file on disk in the decomposed form is found by the list's composed name
		eq(j(orderChildren(['Zed', 'Caf\u00e9'], '', ['Cafe\u0301', 'Alpha', 'Zed'])), j(['Zed', 'Cafe\u0301', 'Alpha']), 'a child in the other Unicode form is ordered by the list');
		eq(j(orderChildren(['Lists/Caf\u00e9', 'Lists/Zed'], 'Lists/', ['Zed', 'Cafe\u0301'])), j(['Cafe\u0301', 'Zed']), 'nested: a listed child in the other form is found too');
	eq(j(orderChildren([], '', ['Scene 10', 'Scene 2', 'scene 1'])), j(['scene 1', 'Scene 2', 'Scene 10']), 'unlisted items in natural name order');
	eq(j(orderChildren(['X/', 'X'], '', ['X', 'X/'])), j(['X/', 'X']), 'a note and a folder with the same name are told apart');
}

// renames, removals and moves
{
	const c = ['A', 'P/', 'P/x', 'P/y', 'B'];
	eq(j(renameIn(c, 'P/', 'Part/')), j(['A', 'Part/', 'Part/x', 'Part/y', 'B']), 'renaming a folder carries its contents');
	eq(j(renameIn(c, 'A', 'Alpha')), j(['Alpha', 'P/', 'P/x', 'P/y', 'B']), 'renaming a note keeps its place');
	eq(j(removeFrom(c, 'P/')), j(['A', 'B']), 'removing a folder removes its contents');
	const known = ['A', 'P/', 'P/x', 'P/y', 'B'];
	eq(j(moveTo(c, known, 'B', '', 0)), j(['B', 'A', 'P/', 'P/x', 'P/y']), 'move to the top');
	eq(j(moveTo(c, known, 'A', 'P/', 1)), j(['P/', 'P/x', 'P/A', 'P/y', 'B']), 'move into a folder, between its children');
	eq(j(moveTo(c, known, 'P/', '', 2)), j(['A', 'B', 'P/', 'P/x', 'P/y']), 'moving a folder brings its contents');
	eq(j(moveTo(['A'], ['A', 'B', 'C'], 'C', '', 0)), j(['C', 'A', 'B']), 'items the list did not mention get written down in place');
	eq(j(moveTo(c, known, 'P/y', 'P/', 0)), j(['A', 'P/', 'P/y', 'P/x', 'B']), 'reorder within a folder');
}

// folder notes and the binder note are never part of the list
{
	ok(isFolderNote('Part One/Part One') && isFolderNote('A/B/B'), 'folder notes recognised');
	ok(!isFolderNote('Part One/Arrival') && !isFolderNote('Novel') && !isFolderNote('A/A/') && !isFolderNote('A/B/A'), 'others are not');
	ok(!isFolderNote('Part One/Part One.png'), 'only notes (other files keep their extension)');
	const idx = readIndex({ binder: 1, contents: ['Novel', 'Prologue', 'Part One/', 'Part One/Part One', 'Part One/Arrival'] }, 'Novel');
	eq(j(idx.contents), j(['Prologue', 'Part One/', 'Part One/Arrival']), 'binder note and folder notes dropped from the list');
}

// paths relative to the binder
{
	eq(relPath('Books/Novel', 'Books/Novel/Part One/Arrival.md', false), 'Part One/Arrival', 'notes lose .md');
	eq(relPath('Books/Novel', 'Books/Novel/Part One', true), 'Part One/', 'folders gain /');
	eq(relPath('Books/Novel', 'Books/Novel/map.png', false), 'map.png', 'other files keep their extension');
	eq(relPath('Books/Novel', 'Books/Novella/x.md', false), null, 'a folder with a longer name is not inside');
	eq(relPath('Books/Novel', 'Books/Novel', true), null, 'the binder folder itself is not inside');
	eq(relPath('', 'x.md', false), null, 'the vault root is never a binder');
	eq(diskPath('Part One/Arrival'), 'Part One/Arrival', 'written as is');
	eq(diskPath('notes.md'), 'notes.md.md', 'a note named notes.md.md is written in full, as reading drops one .md');
	eq(diskPath('A.md/'), 'A.md/', 'folders as they are');
}

// a folder copied beside itself by something other than Binders (Obsidian's "Make a copy")
{
	const c = ['A', 'P/', 'P/y', 'P/S/', 'P/S/k', 'P/x', 'B'];
	eq(j(copyIn(c, 'P/', 'P 1/')), j(['A', 'P/', 'P/y', 'P/S/', 'P/S/k', 'P/x', 'P 1/', 'P 1/y', 'P 1/S/', 'P 1/S/k', 'P 1/x', 'B']), 'the copy goes right after its original, in its order, folders inside too');
	eq(j(copyIn(copyIn(c, 'P/', 'P 1/'), 'P/', 'P 1/')), j(copyIn(c, 'P/', 'P 1/')), 'followed twice, nothing more happens');
	eq(j(copyIn(['A', 'B'], 'P/', 'P 1/')), j(['A', 'B']), 'an original the list doesn’t mention has no order to give');
	eq(j(copyIn(['P/', 'P/x'], 'P/', 'P/')), j(['P/', 'P/x']), 'a folder isn’t a copy of itself');
	eq(j(copyIn(['P/', 'P/x'], 'P/x', 'P/x 1')), j(['P/', 'P/x']), 'only folders');
	eq(j(copyIn(['P/', 'P/x', 'P 10/', 'P 10/x'], 'P/', 'P 1/')), j(['P/', 'P/x', 'P 1/', 'P 1/x', 'P 10/', 'P 10/x']), 'a folder whose name starts the same is another folder');
	// what the list already says about the copy is kept: only what it lacks is added
	const listed = ['P 1/', 'P 1/x', 'P 1/y', 'A', 'P/', 'P/y', 'P/S/', 'P/S/k', 'P/x', 'B'];
	eq(j(copyIn(listed, 'P/', 'P 1/')), j(['P 1/', 'P 1/x', 'P 1/y', 'P 1/S/', 'P 1/S/k', 'A', 'P/', 'P/y', 'P/S/', 'P/S/k', 'P/x', 'B']), 'a copy already listed stays where it is, its entries in the order they have; one it lacks goes after the entry before it in the original');
	eq(j(copyIn(['P/', 'P/a', 'P/b', 'P/c', 'P 1/', 'P 1/c', 'P 1/own'], 'P/', 'P 1/')), j(['P/', 'P/a', 'P/b', 'P/c', 'P 1/', 'P 1/a', 'P 1/b', 'P 1/c', 'P 1/own']), 'entries before the first it has go first; what only the copy has stays');
	const full = ['P/', 'P/a', 'P/b', 'P 1/', 'P 1/b', 'P 1/a'];
	ok(copyIn(full, 'P/', 'P 1/') === full, 'a copy that lists everything, in another order, is left exactly as it is');
	// through a batch, with the moves and renames around it
	eq(j(applyOps(c, [{ op: 'copy', from: 'P/', to: 'P 1/' }, { op: 'rename', from: 'P 1/', to: 'Q/' }], [])), j(['A', 'P/', 'P/y', 'P/S/', 'P/S/k', 'P/x', 'Q/', 'Q/y', 'Q/S/', 'Q/S/k', 'Q/x', 'B']), 'a copy renamed before the list is written keeps its place and its order');
	eq(j(applyOps(c, [{ op: 'copy', from: 'P/', to: 'P 1/' }, { op: 'append', item: 'P 1/', inner: ['P 1/x', 'P 1/y'] }], [])), j(copyIn(c, 'P/', 'P 1/')), 'and one the store appends as well is listed once');
	eq(new Set(applyOps(c, [{ op: 'copy', from: 'P/', to: 'P 1/' }, { op: 'copy', from: 'P/', to: 'P 1/' }], [])).size, 12, 'no entry twice');
	ok(c.every((x) => copyIn(c, 'P/', 'P 1/').includes(x)), 'no entry of the list is lost');
}

// a file deleted and made again a moment later goes back where it stood
{
	const c = ['A', 'P/', 'P/x', 'P/z', 'B'];
	eq(j(restoreIn(c, 'P/y', 'P/x', 'P/z')), j(['A', 'P/', 'P/x', 'P/y', 'P/z', 'B']), 'after the entry that stood before it');
	eq(j(restoreIn(c, 'P/y', 'P/gone', 'P/z')), j(['A', 'P/', 'P/x', 'P/y', 'P/z', 'B']), 'or before the one that stood after it');
	eq(j(restoreIn(c, 'P/a', null, 'P/gone')), j(['A', 'P/', 'P/a', 'P/x', 'P/z', 'B']), 'first, if it was first');
	eq(j(restoreIn(c, 'P/q', 'P/gone', null)), j(['A', 'P/', 'P/x', 'P/z', 'P/q', 'B']), 'last in its folder, with neither neighbour left');
	eq(j(restoreIn(c, 'C', 'P/', 'B')), j(['A', 'P/', 'P/x', 'P/z', 'C', 'B']), 'after a folder means after everything in it');
	ok(restoreIn(['A', 'P/', 'P/z', 'P/y', 'P/x', 'B'], 'P/y', 'P/x', 'P/z') !== null && j(restoreIn(['A', 'P/', 'P/z', 'P/y', 'P/x', 'B'], 'P/y', 'P/x', 'P/z')) === j(['A', 'P/', 'P/z', 'P/y', 'P/x', 'B']), 'a list that mentions it already is left exactly as it is');
	eq(j(applyOps(['A', 'B', 'C'], [{ op: 'remove', item: 'B' }, { op: 'restore', item: 'B', prev: 'A', next: 'C' }], ['A', 'B', 'C'])), j(['A', 'B', 'C']), 'deleted and made again in one batch: as it was');
	eq(j(applyOps(['C', 'B', 'A'], [{ op: 'remove', item: 'B' }, { op: 'restore', item: 'B', prev: 'A', next: 'C' }], ['A', 'B', 'C'])), j(['C', 'A', 'B']), 'on a list reordered meanwhile: beside the neighbour it had');
}

// a folder's children given a new order in one step
{
	const c = ['A', 'P/', 'P/y', 'P/S/', 'P/S/k', 'P/x', 'B', 'C'], known = [...c];
	eq(j(orderIn(c, known, '', ['C', 'B', 'P/', 'A'])), j(['C', 'B', 'P/', 'P/y', 'P/S/', 'P/S/k', 'P/x', 'A']), 'the top level reversed: a folder takes everything in it along');
	eq(j(orderIn(c, known, 'P/', ['P/x', 'P/S/', 'P/y'])), j(['A', 'P/', 'P/x', 'P/S/', 'P/S/k', 'P/y', 'B', 'C']), 'inside a folder: nothing outside it moves');
	eq(j(orderIn(c, known, '', ['C'])), j(['C', 'A', 'P/', 'P/y', 'P/S/', 'P/S/k', 'P/x', 'B']), 'items left out keep their order, after the ones given');
	eq(j(orderIn(c, known, '', ['Gone', 'B', 'B'])), j(['B', 'A', 'P/', 'P/y', 'P/S/', 'P/S/k', 'P/x', 'C']), 'a name that isn’t there is skipped, one given twice counts once');
	eq(j(orderIn(['A'], ['A', 'B', 'C'], '', ['C', 'B', 'A'])), j(['C', 'B', 'A']), 'items the list didn’t mention are written down, in the new order');
	eq(j(orderIn(['A', 'Missing', 'B'], ['A', 'B'], '', ['B', 'A'])), j(['B', 'A']), 'an entry that names nothing goes, as in a move');
	eq(j(orderIn(c, known, 'Q/', ['Q/x'])), j(c), 'a folder with nothing in it: the list as it was');
	const sorted = orderIn(c, known, '', ['C', 'B', 'P/', 'A']);
	ok(sorted.length === c.length && c.every((x) => sorted.includes(x)) && new Set(sorted).size === sorted.length, 'no entry lost, none twice');
	eq(j(applyOps(c, [{ op: 'order', folder: '', items: ['C', 'B', 'P/', 'A'], known }, { op: 'rename', from: 'C', to: 'Z' }], known.map((x) => (x === 'C' ? 'Z' : x)))), j(['Z', 'B', 'P/', 'P/y', 'P/S/', 'P/S/k', 'P/x', 'A']), 'in a batch, with a rename after it');
	// as many moves, one apiece, give the same list
	let byMoves = c;
	['C', 'B', 'P/', 'A'].forEach((x, i) => { byMoves = applyOps(byMoves, [{ op: 'move', item: x, folder: '', index: i, known }], known); });
	eq(j(byMoves), j(sorted), 'the same list a move apiece gives');
	// big: one pass
	const big = Array.from({ length: 5000 }, (_, i) => 'N' + i), t0 = Date.now();
	const rev = orderIn(big, big, '', [...big].reverse());
	ok(rev[0] === 'N4999' && rev.length === 5000 && Date.now() - t0 < 500, `5,000 items reversed in one pass (${Date.now() - t0} ms)`);
}

// a file and the note named after it are two entries
{
	const keys = ['P/', 'P/paper.pdf', 'P/Arrival', 'P/paper.pdf.md', 'notes.md', 'v1.2'];
	eq(j(diskList(keys)), j(['P/', 'P/paper.pdf', 'P/Arrival', 'P/paper.pdf.md', 'notes.md.md', 'v1.2']), 'written: the note under its own file name beside the file’s entry; any other name that ends in .md with one more, as ever');
	eq(j(readIndex({ binder: 1, contents: diskList(keys) }).contents), j(keys), 'and read back as the same entries');
	eq(j(readIndex({ binder: 1, contents: ['P/paper.pdf.md'] }).contents), j(['P/paper.pdf']), 'an entry with .md and no bare one beside it is read without it, as ever');
	eq(j(readIndex({ binder: 1, contents: diskList(['P/paper.pdf.md']) }).contents), j(['P/paper.pdf.md']), 'the note listed alone keeps its entry too (written with one more .md)');
	eq(j(readIndex({ binder: 1, contents: ['Arrival', 'Arrival.md', 'Other.md'] }).contents), j(['Arrival', 'Arrival.md', 'Other']), 'typed by hand both ways: two entries (the second names nothing unless there is such a pair)');
	for (const list of [keys, ['a.md', 'a'], ['a', 'a.md', 'a.md.md'], ['x.md/', 'x.md/y.md']]) eq(j(readIndex({ binder: 1, contents: diskList(list) }).contents), j(list), `round trip: ${j(list)}`);
}

// batches of changes
{
	const c = ['A', 'P/', 'P/x', 'B'];
	const known = ['A', 'P/', 'P/x', 'B'];
	eq(j(applyOps(c, [{ op: 'rename', from: 'A', to: 'Alpha' }, { op: 'remove', item: 'B' }], known)), j(['Alpha', 'P/', 'P/x']), 'applied in order');
	eq(j(applyOps(c, [{ op: 'append', item: 'C' }, { op: 'append', item: 'P/y' }], known)), j(['A', 'P/', 'P/x', 'P/y', 'B', 'C']), 'appended at the end of their folder');
	eq(j(applyOps(c, [{ op: 'append', item: 'A' }], known)), j(c), 'appending a listed item changes nothing');
	// changes close together, written in one go: a move is worked out against the binder as it was when it was made
	{
		const was = ['A', 'P/', 'P/x', 'B'];
		eq(j(applyOps(c, [{ op: 'move', item: 'B', folder: '', index: 0, known: was }, { op: 'rename', from: 'A', to: 'A2' }], ['A2', 'P/', 'P/x', 'B'])), j(['B', 'A2', 'P/', 'P/x']), 'a note renamed right after another was moved keeps its place');
		// (moving a note into a folder is its rename there, then its place among what the folder holds)
		eq(j(applyOps(c, [{ op: 'rename', from: 'A', to: 'P/A' }, { op: 'move', item: 'P/A', folder: 'P/', index: 0, known: ['P/', 'P/x', 'P/A', 'B'] }, { op: 'rename', from: 'P/', to: 'Q/' }], ['Q/', 'Q/x', 'Q/A', 'B'])), j(['Q/', 'Q/A', 'Q/x', 'B']), 'a folder renamed right after a move keeps its place and its items’ order');
		eq(j(applyOps(c, [{ op: 'move', item: 'P/x', folder: '', index: 2, known: was }, { op: 'remove', item: 'P/' }], ['A', 'x', 'B'])), j(['A', 'x', 'B']), 'a moved note keeps the place it was put when a folder before it leaves');
		eq(j(applyOps(['A', 'A', 'B', 'A'], [], ['A', 'B'])), j(['A', 'B']), 'no entry is ever listed twice');
	}
	// a new item put somewhere and renamed before the list is written (a new folder, named in place): `known` has its new name
	eq(j(applyOps(c, [{ op: 'move', item: 'New/', folder: '', index: Infinity }, { op: 'rename', from: 'New/', to: 'Part/' }], [...known, 'Part/'])), j([...c, 'Part/']), 'an item moved, then renamed, is listed once');
	eq(j(applyOps(c, [{ op: 'move', item: 'New', folder: '', index: 0 }, { op: 'rename', from: 'New', to: 'First' }], [...known, 'First'])), j(['First', ...c]), 'at the place it was put');
	eq(j(applyOps(c, [{ op: 'append', item: 'Q/a' }, { op: 'append', item: 'Q/' }, { op: 'append', item: 'Q/b' }], known)), j([...c, 'Q/']), 'a folder moved in comes in alone, whatever order the events arrive in');
	eq(j(applyOps(c, [{ op: 'append', item: 'Q/', inner: ['Q/b', 'Q/S/', 'Q/S/z', 'Q/a', 'elsewhere'] }, { op: 'append', item: 'Q/a' }, { op: 'append', item: 'Q/b' }], known)), j([...c, 'Q/', 'Q/b', 'Q/S/', 'Q/S/z', 'Q/a']), 'a folder from another binder brings its order');
	eq(j(applyOps(c, [{ op: 'rename', from: 'P/', to: 'R/' }, { op: 'rename', from: 'P/x', to: 'R/x' }], known)), j(['A', 'R/', 'R/x', 'B']), 'a folder rename and then its children’s renames');
	eq(j(applyOps(c, [{ op: 'rename', from: 'P/x', to: 'R/x' }, { op: 'rename', from: 'P/', to: 'R/' }], known)), j(['A', 'R/', 'R/x', 'B']), 'or the other way round');
	eq(j(applyOps(c, [{ op: 'move', item: 'B', folder: '', index: 0 }], known)), j(['B', 'A', 'P/', 'P/x']), 'moves');
	eq(j(applyOps(c, [], known)), j(c), 'no changes');
}

// one step up or down
{
	const s = ['a', 'b', 'c'];
	eq(stepIndex(s, 'b', -1), 0, 'up');
	eq(stepIndex(s, 'b', 1), 2, 'down');
	eq(stepIndex(s, 'a', -1), null, 'the first can’t go up');
	eq(stepIndex(s, 'c', 1), null, 'the last can’t go down');
	eq(stepIndex(s, 'z', 1), null, 'not there');
}

// ordering the folders of a big binder one after another costs the list once, not once for each folder (a redraw asks
// for all 200 folders of a 5,000-note binder, and was 200 passes over 5,200 entries). Measured against the same
// run's first call, so a slow machine proves nothing either way.
{
	const contents: string[] = [], kids: string[][] = [];
	for (let d = 0; d < 200; d++) { contents.push(`Part ${d}/`); kids.push([]); for (let n = 0; n < 25; n++) { contents.push(`Part ${d}/Scene ${n}`); kids[d].push(`Part ${d}/Scene ${24 - n}`); } }
	const first = (() => { const t0 = performance.now(); orderChildren(contents, 'Part 0/', kids[0]); return performance.now() - t0; })();
	const t0 = performance.now();
	for (let d = 1; d < 200; d++) orderChildren(contents, `Part ${d}/`, kids[d]);
	const rest = performance.now() - t0;
	ok(rest < 40 * first + 5, `199 more folders of the same list took ${rest.toFixed(1)} ms, the first took ${first.toFixed(1)} ms (limit: 40 times as long)`);
	eq(j(orderChildren(contents, 'Part 7/', kids[7])), j(Array.from({ length: 25 }, (_, n) => `Part 7/Scene ${n}`)), 'and the order is still the list’s');
	const again = contents.slice(); again.reverse();
	eq(j(orderChildren(again, 'Part 7/', kids[7])), j(Array.from({ length: 25 }, (_, n) => `Part 7/Scene ${24 - n}`)), 'a different list is read again');
}

// notes a sync has yet to bring keep their places through a write
{
	const run = (list: string[], ops: Parameters<typeof applyOps>[1], there: string[]) => {
		const has = new Set(there);
		return j(keepPlaces(list, applyOps(list, ops, there).filter((p) => has.has(p)), ops, (p) => !has.has(p)));
	};
	eq(run(['N1', 'N2', 'A', 'B', 'C'], [{ op: 'move', item: 'C', folder: '', index: 1 }], ['A', 'B', 'C']), j(['N1', 'N2', 'A', 'C', 'B']), 'three at the top stay there, in order');
	eq(run(['A', 'N', 'B', 'C'], [{ op: 'move', item: 'A', folder: '', index: 2 }], ['A', 'B', 'C']), j(['N', 'B', 'C', 'A']), 'the neighbour before was moved: it stays by the one after');
	eq(run(['P/', 'P/x', 'P/N', 'P/y', 'B'], [{ op: 'move', item: 'P/', folder: '', index: 1 }], ['P/', 'P/x', 'P/y', 'B']), j(['B', 'P/', 'P/x', 'P/N', 'P/y']), 'one in a folder that is moved goes with it');
	eq(run(['P/', 'P/x', 'P/N', 'B'], [{ op: 'rename', from: 'P/', to: 'Q/' }], ['Q/', 'Q/x', 'B']), j(['Q/', 'Q/x', 'Q/N', 'B']), 'and follows the folder’s new name');
	eq(run(['P/', 'P/N', 'B'], [{ op: 'remove', item: 'P/' }], ['B']), j(['B']), 'a folder deleted takes it along');
	eq(run(['A', 'G/', 'G/n', 'G/m', 'B'], [{ op: 'move', item: 'B', folder: '', index: 0 }], ['A', 'B']), j(['B', 'A', 'G/', 'G/n', 'G/m']), 'a whole folder yet to come, with its order');
}

done('model');
