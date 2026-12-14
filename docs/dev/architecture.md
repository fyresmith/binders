# Architecture

A map of the code as it is. Read this first if you are new: it says where things live, what each part owns and must
never do, how a change travels from a gesture to a file, and where the rules that keep writing safe are kept. The
design (what Binders is for, and how each feature behaves) is in [plan.md](plan.md); the file format in
[file-format.md](file-format.md); the parts of Obsidian we rely on that it doesn't document in
[internals.md](internals.md); building and testing in [development.md](development.md). The working rules are in
[AGENTS.md](../../AGENTS.md).

## The shape of it

Binders is one plugin: `src/main.ts` builds everything and hands each part what it needs. The parts sit in layers, and
code in a layer uses the layers below it, not the ones above. (There are a few sideways and circular imports between
neighbours, for example the store and `snapshots.ts`, which follow each other's renames; none goes up a layer.)

```
 main.ts, settings.ts                       the plugin: commands, menus, the settings tab
 ───────────────────────────────────────────────────────────────────────────────────
 view/BinderView.ts  ->  modes: corkboard.ts, lanes.ts, outliner.ts, manuscript.ts, timeline.ts     what the writer sees
 focus/focus.ts      view/snapshots.ts       view/actions.ts, card.ts, edit.ts, drag.ts, ...
 view/find-bar.ts, find-review.ts   find and replace: the bar and the review (find/replace.ts writes, find/highlight.ts marks)
 inspector/views.ts, contents-pane.ts       the sidebar: what's in hand, and the book with where you are
 ───────────────────────────────────────────────────────────────────────────────────
 binders.ts   the store: the only code that changes a binder (and its undo: history/)
 scenes.ts    splitting, merging, one note of many   snapshots.ts    taking and bringing back
 export/export.ts   a binder read as a book, made into a file, saved        view/export.ts   the Export window
 import/vault.ts    an import plan written to a new folder                view/import-window.ts   the Import window
 ───────────────────────────────────────────────────────────────────────────────────
 explorer.ts  patches Obsidian's file explorer (asks the store through `ExplorerSource`)
 view/editable-embed.ts   the live editors of the manuscript
 ───────────────────────────────────────────────────────────────────────────────────
 pure logic, no Obsidian: model.ts  longform.ts  scene-text.ts  snapshot-text.ts  settings-data.ts
   export/model.ts  markdown.ts  typography.ts  roles.ts  book.ts  picture.ts  docx.ts  docx-parts.ts
                    style.ts  details.ts  epub.ts  epub-text.ts  epub-css.ts  presets.ts
   find/search.ts  focus/session.ts  view/labels.ts  view/outliner-data.ts  view/outliner-summary.ts  view/lanes-data.ts  view/file-drag-data.ts
   view/timeline-data.ts  time/date.ts  filter/filter.ts
   docx/  import/{doc,docx,odt,rtf-doc,detect,text,manuscript,plan}.ts  import/scriv/
   view/tap-text.ts  view/words.ts  view/book-words.ts
```

Three rules hold the layers together:

1. **Pure logic has no Obsidian in it.** Everything in the bottom band imports nothing from `obsidian` (but
   `longform.ts` takes its `App` type for the one function at its end, `longformRunning`, and `view/words.ts` takes
   the plugin's type for the one function that asks its settings which way to count) and is covered by unit tests that run in Node. If a rule can be written as a function from data to
   data, it belongs there, and the vault-facing code is a thin layer that calls it.
2. **Only the store changes a binder.** Views and the explorer ask `plugin.binders` (`BinderStore`) to move, make,
   rename or label things. They never edit a binder note themselves.
3. **Undocumented Obsidian API is quarantined** in the modules named in
   [Where the undocumented parts are](#where-the-undocumented-parts-of-obsidian-are-used), each feature-detected, with a
   fallback and a test.

Not every file under `src/view/` is a view: `labels.ts`, `outliner-data.ts`, `outliner-summary.ts`, `lanes-data.ts`, `timeline-data.ts` and
`file-drag-data.ts` are pure and live there because they belong to one view's idea. The store, `settings-data.ts` and `scenes.ts` reach into
`view/` for those, and for `view/modals.ts` and `view/internals.ts`; they never reach for a view itself. (Focus mode, a
layer above, does use `BinderView`.)

## Module by module

Each entry says what the module owns and what it must never do.

### The plugin

| File | What it is | Must never |
|---|---|---|
| `src/main.ts` | `BindersPlugin`: the lifecycle (`onload` builds the store, the explorer patch, the views, focus mode), every command, the file and files menus, `openBinder`, and the small actions the commands run (make a binder, new scene, move up and down, undo). Every action runs through `tell()`, which shows a failure as a notice instead of failing silently. | Hold logic that a view or the store needs: commands call into them. |
| `src/shown-name.ts` | The name Binders shows for a note: `shownName(file)` is its title property (named in settings) else its file name, read through the metadata cache. Display only: paths, renames, links and anything that identifies a file keep using `basename`. `useShownNames` is called once on load; `shownNameAt(path, fallback)` is for pure builders handed paths (export's `book.ts`). Editing a shown name goes through `renameItem` (`src/view/actions.ts`), which writes the property for a note that has one |
| `src/settings-data.ts` | What the settings are (`BindersSettings`), their defaults, and `readSettings`, which makes whatever was saved whole again (missing keys get defaults; lists that aren't well formed are put right). Pure. | Import Obsidian. |
| `src/settings.ts` | The settings tab, declarative: Obsidian draws it from `getSettingDefinitions`. Renaming a label or status asks whether to rename it in the notes that use it. | Rewrite notes without asking. |

### The binder store

| File | What it is | Must never |
|---|---|---|
| `src/model.ts` | The binder note as data: `readIndex` (parse `contents`), `orderChildren`, and the operations on the list: `renameIn`, `relocate`, `removeFrom`, `moveTo`, `applyOps` (a batch of `ListOp`s). `FORMAT_VERSION` and `checkFormat`, which refuses a newer binder. Pure. | Import Obsidian, or normalise a newer format. |
| `src/binders.ts` | `BinderStore`, as `plugin.binders`. Finds binders (a note with `binder` in its properties; a Longform index note), keeps one `State` per binder (the list as the note has it, plus changes not yet written), follows the vault's `rename`, `delete` and `create` events and the metadata cache's `changed`, answers "what is in this folder, in what order", and does every change: `put`/`move`, `reorder` (a folder's items given a new order in one step and one write), `moveUp`/`moveDown`, `newScene`, `newFolder`, `duplicate`, `group`/`ungroup`, `makeBinder`, `convertToBinder`, `setProps`/`editProps`, `label`. Emits `changed` (batched) to anyone showing a binder. The file explains its API at the top. | Write anything but the binder note's `contents` (or a Longform index note's `longform.scenes`) and the properties a view's edit asks for; write a binder whose format is newer (`problem`); apply a change to a stale copy of the note (see [Invariants](#invariants-that-keep-writing-safe)). |
| `src/history/` | The history of what was done by hand to binders, in memory (`docs/dev/plan.md`, "Undo and redo"). `history.ts`: the entries (100 a binder, 32 MB in all) and the one way of taking an entry back or making it again: every step's check, then every apply, a refusal said once and then dropped. `types.ts`: `Entry`, `Step`, `Handler`. `order.ts`: a change to a binder's order (a drop, Move up, a sort kept, a label given by a drop): where each item was before and after, put back beside the neighbours it had; it reaches the store through `MoveHost`. `props.ts`: properties given by hand. `split.ts`: a split in the history (a list of the splits one command made, asked of `scenes.ts` through `SplitHost`; `scenes.ts`'s `settleSplit` is the one way a split is taken back or made again, for the editor's undo and the history alike). `merge.ts`: a merge made by hand (the first note's whole file before and after, the merged-away notes as `Kept`, the link notes' text before and after; made again and read back before the first is touched; a changed first note is offered the notes alongside). `remove.ts`: a delete made by hand (what went is kept byte for byte in memory, brought back only where nothing is, and the store's `reinstate` puts it in the list). `create.ts`: a note or folder made by hand (checked to be exactly as made before it is taken to the trash; kept bytes make it again; `History.repoint` points other entries at the new object). `rename.ts`: a rename made by hand, and the rules for a name (`nameProblem`), which the store's `rename` and the undo share. `made.ts`: a whole binder made by New binder (every file kept byte for byte; taken to the trash only while every file is still so and nothing was added; the binder note renamed with its folder is still the one made; no redo). Pure parts (`history.ts`, `values.ts`) are unit-tested. | Touch the vault itself except through the store, or undo part of an entry: nothing is changed unless every step can be. |
| `src/time/date.ts` | A scene's story date, pure: `readStoryDate` (ISO text, a year as a number, a date in words), `writeStoryDate` (the ISO text or number a note keeps), `storyKey` and `compareStoryDates` (order, a time within a day), `showStoryDate` (words), `parseStoryDate` and `whyNotStoryDate` (what a writer types). A `Calendar` is passed in: `GREGORIAN`, or a book's own from `src/time/calendar.ts`; `whyNotStoryDate` says what is wrong in the calendar's words. Read and set through `readStory` and `setStoryDate` in `src/view/props.ts`, which is the store's `setByHand`. Unit-tested. | Touch Obsidian, or write anything: it only works out dates. |
| `src/time/calendar.ts` | A book's own calendar and eras, pure: `readCalendarDef` and `writeCalendarDef` (the binder note's `calendar` and `eras`, and what can't be read in them), `makeCalendar` (a `Calendar`: months, leap rules, eras counting up or down, `yearName`, `yearFrom` for a year typed in an era), `calendarFrom` (made once per value), `eraOf`, `PRESETS`. The store's `calendarOf(item)` gives a binder's, and `calendarProblem(item)` says why one can't be read, which `props.ts` refuses to write story dates in. `src/view/calendar-form.ts` is the Calendar page of Binder settings (`src/view/binder-settings.ts`, with `binder-settings-pages.ts`, `binder-lists-page.ts` and `plan-form.ts`; a binder's own labels and statuses are read by `src/binder-lists.ts` and the store's `labelsOf`/`statusesOf`). Unit-tested (`tests/calendar.test.ts`). | Rewrite a scene's date when the calendar changes: only the dialog's "Move their dates with their months", ticked, does. |
| `src/properties.ts` | `editProperties`: the one way a property is written to a scene. Goes through Obsidian's own writer, except for the two kinds of note that writer would damage: a note that opens with a `---` block that is text (the properties are added as a new block above it) and a note that starts with a byte-order mark (its block is rewritten in place). | Call `processFrontMatter` on a scene anywhere else. |
| `src/structures.ts` | Binder templates (docs/templates.md): Binders' own two (`OWN`, as data), the writer's (binders and Longform projects in the templates folder; `structures`), `makeFrom` (a new binder from one, or empty: files copied byte for byte, the binder note last, no `Snapshots`; then the store's `recordMade`, one change in its history) and `saveAs` ("Save as binder template": a copy in the templates folder, the notes' text left out unless asked). | Copy from a template in a newer format, or into the binder it copies; write anywhere but the new folder. |
| `src/templates.ts` | Templates for new notes, vault side: the templates folder and the date formats (Obsidian's Templates core plugin, Templater's folder as the fallback), `noteTemplates`, `ownTemplate` and `templateFor` (a folder's `template`, inherited from the nearest folder above that says one, an empty one saying none), `fill`, and `templaterWillWrite` (is Templater about to write into a note just made). Undocumented settings, quarantined here (internals.md). The store's `newSceneByHand` makes a note from a template, and its `rename` fills `{{title}}` again with the name typed. | Run Templater's code, or write a note itself. |
| `src/template-text.ts` | A template's text made into a note's: `fillVars` (`{{title}}`, `{{date}}`, `{{time}}`, with or without a format, as the core plugin fills them), `stripKeys` (Binders' own `binder` and `contents` taken out, every other byte kept). Pure, unit-tested. | Import Obsidian. |
| `src/longform.ts` | Longform projects as data: reading `longform` properties, flattening and nesting `scenes`, the shown order, groups, the plan for "Convert to binder". Pure, except `longformRunning` (see internals). | Write anything but `longform.scenes`; keep any other key of `longform` out of what it hands back to be written. |
| `src/longform-convert.ts` | The "Convert to binder" dialog. | Convert without saying first what will happen. |

### The file explorer

| File | What it is | Must never |
|---|---|---|
| `src/explorer.ts` | The core file explorer: binder order (patches the explorer view's `getSortedFolderItems`), hiding binder and folder notes and `Snapshots` folders, the "binder" tag, label dots, the click that opens a folder's view, and dragging to reorder with an insertion line. It knows binders only through `ExplorerSource`, which the store implements, so it imports nothing of Binders'. Everything undocumented is in its "Internals" block. | Throw when the explorer isn't what it expects: it says so once and leaves Obsidian's own order. Leave anything behind when the plugin unloads. |

### Scenes and snapshots (the vault side)

| File | What it is | Must never |
|---|---|---|
| `src/scene-text.ts` | The text rules for scene work: where properties end and text begins, `splitAt`, `joinBodies`, `synopsisFrom`, names for new notes, link repointing, comment stripping, and `compile` (a binder's text as one note: export's "One note"). Pure; these are the places writing could be lost, so every rule is unit-tested. | Import Obsidian. |
| `src/scenes.ts` | Split, merge, synopsis from text and one note of many (`oneNoteText`, `writeOneNote`) where the rules meet the vault; `isExported`, which reads `export: false` and `compile: false`. Ordered so text exists twice before it exists once: a split's second half is saved in its own note before the first lets go of it, and merged notes are trashed only after the merged note has been read back. `saveOpen` writes pending typing (a tab, the manuscript) before anything reads a note from disk. | Delete or overwrite a note before its text exists somewhere else. |
| `src/snapshot-text.ts` | A snapshot's file name and contents (`snapshotName`, `snapshotFile`, `readSnapshot`) and `compare`, which diffs two texts as prose. Pure. | Import Obsidian. |
| `src/binder-snapshot-text.ts` | A snapshot of a folder or binder as a file (`writeFolderSnapshot`, `parseFolderSnapshot`, `fingerprint`: read by lengths, every note checked) and `changes`, which says what is different between two states of a folder, following a renamed or moved note by its text. Pure. | Import Obsidian; trust a file's lengths without its fingerprints. |
| `src/binder-snapshot-journal.ts` | The written plan of a snapshot being brought back whole (`Bringing back.binder-journal` in the binder's "Snapshots"): written before the first change, marked finished after the last, read when Binders loads so a bringing back that was cut short is said and can be finished or put back. Nothing is done on its word. |
| `src/binder-snapshots.ts` | Snapshots of a folder or binder, vault side: `stateNow` (the folder as it stands, read as bytes), `takeFolderSnapshot` (one file, read back and compared), the list from file names, reading one (a folder's part of a binder's), naming, deleting, `makeFromSnapshot` and `remakeNote`. | Change a snapshot file once written; rename or delete one in a newer format; write to a note that is there (one note's text goes through `snapshots.ts`); make anything from a file that doesn't match its fingerprints. |
| `src/snapshots.ts` | Snapshots, vault side: `takeSnapshot`, `rewrite`, `bringBack`, naming, following a renamed or moved note, and the leftovers of notes that are gone. Reads a snapshot back from disk before doing anything else; replaces a note's text only through the editor it is open in (one Undo) or in one write that refuses if the note changed. | Change a snapshot file once written; replace a note's text before it is in a snapshot. |

### Export

The design is [export.md](export.md). One model, read by every writer; the pure parts are tested in Node, and the
word-for-word test (development.md) holds each writer to "no word dropped, repeated or reordered".

| File | What it is | Must never |
|---|---|---|
| `src/export/model.ts` | The book model: `Book`, its `Section`s (part, chapter, front and back matter), `Block`s and `Inline`s, footnotes, warnings, the outline "Contents" shows; word counts and numbers in words. Pure. | Know how anything looks: a style decides that, in a writer. |
| `src/export/markdown.ts` | A note's text read for a book (`parseBody`): micromark with footnotes, tables and strikethrough, and Obsidian's own syntax taken out first and put back as the model has it. A new line is a new paragraph; only a fenced block is code; a rule is a scene break. Pure. | Lose a word: what it can't set is kept as typed, and said in a warning. |
| `src/export/typography.ts` | Quotes curled for the book's language, dashes, ellipses. Pure. | Change anything but those characters; touch code. |
| `src/export/roles.ts` | The structure rule: `guessStructure` from a binder's shape, `assignRoles` (with `export-as` and what is left out), `titleFrom` a name. Pure. | |
| `src/export/book.ts` | `buildBook`: the binder's items, read and given roles, joined into sections; embeds and pictures brought in through a `Resolver`; footnotes numbered in the order of their marks; warnings with their note. Pure. | Read a file itself. |
| `src/export/picture.ts` | A picture's kind and size from its first bytes (PNG, JPEG, GIF). Pure. | |
| `src/export/style.ts` | Book styles as data, under the names a `.bookstyle` file has (`BookStyle`; built in: `CLASSIC`, `MODERN`); `bookHeading` (the heading pattern: `{number}`, `{number:words}`, `{number:roman}`, `{title}`, `/`), the few words export writes in the book's language (`bookWord`), which languages and paragraphs run right to left. Pure. | Know what an ebook or a page looks like: the writers read it. |
| `src/export/details.ts` | Book details as the binder note's properties: `readDetails`, `applyDetails` (only `DETAIL_PROPS`; an empty one is taken out), `languageTag` (a checked tag or null), the languages offered. Pure. | Write to a note (that is `saveDetails` in `export.ts`). |
| `src/export/epub.ts`, `epub-text.ts`, `epub-css.ts` | The ebook writer: a book as an EPUB 3, written by hand as text and zipped with fflate (`mimetype` first, stored). `epub.ts` is the package, the navigation document (the contents page too), the NCX, the cover and the accessibility metadata; `epub-text.ts` a section as XHTML (headings, first words, breaks, footnotes as pop-up notes, links inside the book, pictures); `epub-css.ts` a style as a stylesheet. Pure. | Set a typeface, a size, a colour or justification: those are the reader's. |
| `src/export/docx.ts`, `docx-parts.ts` | The Word writer: a book as a .docx in standard manuscript format, written by hand as text and zipped with fflate. `docx-parts.ts` has the styles (the four manuscript styles; `first-page.ts` has what the short story's title on the first page needs, shared with the PDF's pages and the preview), numbering, settings and the package's small files. Pure. | Change the order of elements inside `w:pPr`, `w:rPr`, `w:style` or `w:sectPr` without checking it against the schema: Word refuses a file for that. |
| `src/export/export.ts` | Export where it meets the vault: `readBook` (what is typed is saved first, the binder is read in its order, what notes embed is found as Obsidian finds it), `manuscript`, and `save`: the system's dialog or the Exports folder, the places remembered on this device, the share sheet. | Write to a note, its text or its properties. Replace a file export didn't write without asking. |
| `src/export/scriv/` | The Scrivener project. `project.ts` (`writeScriv`: a binder's items with what Binders knows of each, into the project's files; what goes to Draft and what to Research), `scrivx.ts` (the `.scrivx` and `compile.xml` as text), `rtf.ts` (a note's blocks as RTF, with Scrivener's inline footnotes and annotations), `text.ts` (the Markdown reader with comments and tab-led paragraphs kept through it), `parts.ts` (the format's open choices, one constant each; ids, dates, colors), `styles-xml.ts` (Scrivener's own default styles file). All pure. `vault.ts` is where it meets Obsidian: `readScriv` reads the binder (properties, folder notes, snapshots, pictures), `saveScriv` puts the project where it goes. | Write to a note; write into a project that isn't as export left it; go through the book model (a project is the binder, not a book). |
| `src/view/export-scriv.ts` | The Export window's Scrivener kind: its two switches, its bar, its preview (the binder as Scrivener will list it) and its export. `view/export.ts` asks here for each. | |
| `src/export/pages/` | The pages a PDF is made of, and the window shows (docs/dev/export.md, "Pages and PDF, as built"). `fill.ts`: the paginator's deciding, pure, over a `Host` that measures. `dom.ts`: that host on real page boxes, and a finished page's lines made fast. `flow.ts`: the book as flat blocks. `geometry.ts`, `css.ts`, `furniture.ts`: the page's measures, a style as the pages' stylesheet, heads and numbers (pure). `hyphenate.ts`, `patterns.ts`: hyphenation. `fonts.ts`: the two families, from `src/export/fonts/`. `layout.ts`: a style on a page size (`bookPages`, `manuscriptPages`), the pages' own document (`openStage`), filling it (`layPages`). | Let a theme's CSS reach a page; measure before the faces are loaded; decide anything in `dom.ts`, or measure anything in `fill.ts`. |
| `src/export/pdf.ts`, `pdf-info.ts` | Printing laid-out pages to a PDF through a hidden `<webview>` (golden rule 5: `printer()` is null where there is none), and the title and author written into the file (pure). Reached through `plugin.exportHost`, so a test can take the printer away. | Lay anything out: it is handed pages. Try anything when `printer()` is null. |
| `src/import/source.ts` | A zip's files by their path (`readZip`: the directory is read by hand and held to the limits before anything is unpacked; a filter says what is inflated; the wording of what it refuses is passed in), and a Scrivener project in hand (`zipSource`, `projectSource`). Pure. | Use a file's path in a zip as a path to write to. |
| `src/import/plan.ts`, `markdown.ts` | What every import hands `writeImport`: `ImportPlan`, `PlannedNote`, names made safe (`safeName`, `inBinder`), a note as it is written (`note`, `link`); and `escapeMarkdown`. Pure. | Know where a plan came from. |
| `src/docx/` | A Word file read: `xml.ts` (a streaming reader: events, refuses DOCTYPEs, entities it doesn't know and mismatched tags), `package.ts` (the zip by its relationships; media never inflated; an older or locked file refused), `styles.ts` (a style's name, outline level and indents through `basedOn`; the lists' numbering), `read.ts` (`readDocx`: paragraphs with every tracked change and comment anchor left in place), `settle.ts` (`settle(file, 'final' or 'original')`). Pure. | Resolve a revision in `read.ts`; inflate a picture the plan doesn't ask for. |
| `src/import/definitions.ts`, `src/split-text.ts` | Footnotes and links at a text's foot put with the pieces that mark them (`moveDefinitions`), and a note cut into pieces for "Split at headings..." (`planSplit`, `choicesFor`: the import's units and slicing, so the pieces joined are the text). Pure. | Cut anywhere but at a unit; rewrite anything but the definitions. |
| `src/import/doc.ts`, `docx.ts` | The source document a reader hands the importer (`SourceDoc`, `Para`, `Run`), and a Word file as the Markdown text and units the manuscript import cuts (`docToScan`, `readWord`). Pure. | Cut the text: `manuscript.ts` does. |
| `src/import/odt.ts`, `rtf-doc.ts` | An OpenDocument file (`.odt`, `.ott`, `.fodt`) and a rich text file read into the Word reader's `DocxFile` (tracked changes still in place), so `settle`, `docToScan` and the window are Word's; `readDocument` and `documentKind` in `docx.ts` choose the reader by the file's name. The rich text tokenizer and code pages are `scriv/rtf.ts`'s. docs/dev/import.md has what each reads. Pure. | Read the vault; resolve a revision (`settle` does); take a heading style's own bold, or a program's own numbers, for the writer's. |
| `src/import/detect.ts`, `text.ts`, `manuscript.ts` | Import a manuscript: where chapters, parts and scenes start (`detect`: the rules R0 to R6 over `Unit`s, docs/dev/import.md); Markdown and plain text as units, and their encoding (`scanMarkdown`, `scanPlain`, `decodeText`); and the text as the binder it will be (`planManuscript`). Pure. | Rewrite the text it cuts: the pieces are slices of it. |
| `src/import/scriv/` | Import from Scrivener, the pure part. `xml.ts` and `rtf.ts`: small readers that refuse what they don't understand in the index and keep the words in a text (`escapeMarkdown`: only what Obsidian would take for markup). `project.ts`: the index read (`ReadProject`, `ReadItem`). `plan.ts`: the project as the binder it will be, every file with its bytes (`planImport`), names made safe (`safeName`, `inBinder`). The format's constants are export's (`src/export/scriv/parts.ts`). | Read the vault or the disk; write anything; lose words it can't convert (the original file is always in the plan). |
| `src/import/vault.ts` | A plan written into the vault (`writeImport`): only new files in a new folder, checked to be inside it, read back, and the binder note last, so an import that stops is plain notes and no binder. | Write to a file that exists; delete anything, even after a failure. |
| `src/import/desktop.ts` | Choosing a project's folder on a computer and reading it: Electron's dialog and Node's `fs`, read only (golden rule 5). `importDesktop()` is null when anything is missing. Reached through `plugin.importHost`, so a test can stand in for the dialog. | Write; follow a link out of the project. |
| `src/view/import-window.ts` | The second dialog of every import, over an `ImportJob`: the Export window's layout (its classes) with the choices, the binder as a tree, a note as it will read, and Import. | Know what kind of import it is. |
| `src/view/import-scrivener.ts`, `import-manuscript.ts` | "Import from Scrivener" and "Import a manuscript": each a small dialog to choose the source and a job for the window. The manuscript one is also reached from a note's menu (`importNote`) or a Word, OpenDocument or rich text file's menu (`importDocx`). | Write to the vault itself (`writeImport` does); change the source file or note. |
| `src/export/desktop.ts` | The save dialog and the disk, on a computer: Electron's and Node's, asked for only when used (golden rule 5). `writeFolder` writes a folder of files (a Scrivener project) whole or not at all. `desktop()` is null when anything is missing. Reached through `plugin.exportHost`, so a test can stand in for the dialog. | Be imported for anything but saving an export; throw when something isn't there. |
| `src/export/style-rows.ts` | What a style is made of, one row each: the property a `.bookstyle` file has for it, what the editor calls it, the values it takes (`GROUPS`, `readValue`); a style as its values and back (`toBookStyle`, `toManuscriptStyle`); the built-in styles by name (`BUILT_IN`). Pure. | Let the editor, the file and the check drift apart: they are this one table. |
| `src/export/style-file.ts` | A style's file: `readStyleFile`, `writeStyleFile` (a line at a time; everything else in the file stays), `resolveStyle` (the file's differences over what it is based on, with what couldn't be read), `listStyles`, `standalone`. Pure. | Parse a file and write it out again; use a newer or a broken file. |
| `src/export/styles.ts` | The vault's styles (`plugin.styles`, class `Styles`): the styles folder kept read and read again on every change in it; `get`, `list`, `book`, `manuscript`; what the editor asks (`set`, `reset`, `duplicate`, `rename`, `remove`, `add`, `shared`); `isStylesFolder` for the explorer; `moveTo` for the setting. | Write anything but a style's file (and, on a rename or a delete, `book-style`/`manuscript-style` in the binder notes that named it); write a newer or broken file. |
| `src/view/export-style-editor.ts` | The style editor (`drawStyleEditor`): the Export window's sidebar while a style is edited, on Bases' "Configure view" classes with a fallback; its menu (duplicate, rename, reset, share, add from a file, show the file, delete); `styleRow` (the window's Style row), `dress` and `runningHead` (what the preview's drawing leaves to the style). | Keep a style anywhere but through `plugin.styles`; have a Save. |
| `src/view/export-as.ts` | "Export as": the one menu (`exportAsItems`: Automatic, the roles, Leave out) for Contents, a card's and a row's menu and the outliner's column; `saidRole`. It writes through `writeExportAs` in `props.ts`. | Write a property itself. |
| `src/view/export-contents.ts` | "Contents" in the Export window (`drawContents`): the made pages, every item with its role, a row that opens its note and a role that opens "Export as". | |
| `src/view/export-again.ts` | "Export again" (`exportAgain`): the last export of a binder made once more with no window. | Remember a place "without asking": it only goes where the last one went. |
| `src/view/book-details.ts` | Book details (`BookDetailsModal`): Obsidian's setting rows over the binder note's own properties, kept as they are changed; `pickCover`. A binder that can't be written (a newer format, a Longform project) is shown and not changed. | |
| `src/export/presets.ts` | A binder's exports (the binder note's `exports`): `readPresets` (the five kinds, one each, until a binder has written some), `editPresets` (new, set, rename, delete, each from the list as the note has it, keeping what it can't read), `takes` (which front and back matter an export takes), `followInExports` and `renameStyleInExports` (a folder, a note or a style renamed). Pure. | Hold a look of its own: an export names a vault-wide style. |
| `src/view/export-presets.ts` | The exports where they meet the vault: `presetsOf` and `editExports` (only `exports` written), `work` (an export worked out into what `readBook` takes: its style, page, file, what goes out through a saved filter's `Subset`, which front and back matter), `followExports` (renames, after Obsidian's own link updating), the export last chosen on this device, `placeOf` and `fileOf` (each export's own place and file name), and "Export with..." (`PresetSuggest`). The window, Export again and the command all work an export out here. | Write any property but `exports`. |
| `src/view/export.ts`, `export-preview.ts` | The Export window (`ExportModal`): Obsidian's two-pane dialog with the book's exports (the five kinds until the writer names others), their choices (with what goes out and an ISBN), where the file goes, the warnings; the bar, Contents, and the preview (`export-preview.ts` draws a manuscript's text on paper from the book model, the outline, and, for a PDF, the pages themselves: `drawPages`). A phone has the choices first and the preview second. | Write anything itself: it asks `export/export.ts` and `scenes.ts`. |

### The binder view

| File | What it is | Must never |
|---|---|---|
| `src/view/BinderView.ts` | The view shell (`binders-view`): toolbar, mode switcher, "Arrange" menu, filter, the folder's synopsis, view state (kept in the workspace), history, and the store subscription that makes the current mode refresh. Mounts one mode from `plugin.modeFactories`. | Draw a mode's content, or edit a binder. |
| `src/view/mode.ts` | The contract between the view and its modes: `ModeContext` (what a mode may ask of the view) and `BinderMode` (what a view may ask of a mode). | Import any mode. |
| `src/view/corkboard.ts` | The corkboard grid. Cards in binder order, a folder as one card, drag and keyboard reorder, editing in place. | Redraw while something is being typed or dragged. |
| `src/view/lanes.ts`, `lanes-data.ts` | The corkboard arranged by label: one line per label, the cards along them. `lanes-data.ts` is the pure model (the lines, the places, what a drop means); `lanes.ts` draws it. Not a mode of its own: `BinderView` picks it from the corkboard's `arrange` option. | |
| `src/view/card.ts` | The index card both boards draw, and what they share: `held` (the first five notes and folders a folder's card names, under the filter's view of them), `passing` (the notes a filter lets through), `crumbAt` (the breadcrumb's crumb under a pointer, as a drop target). | |
| `src/view/timeline.ts`, `timeline-data.ts` | The timeline: the scenes of a folder along story time, in one of two shapes (time down, time across; a narrow pane has down only), the undated in a tray. `timeline-data.ts` is the pure model on `src/time/date.ts`: the dates in order and a day's scenes in theirs (`timeline`), which stretches are drawn short (`stoodOut`: long beside the two before and the two after), the years (`yearsOf`), where each card stands across (`planAcross`), and what a drag asks (`whereAcross`, `dropTargets` and `unfoldTargets` for what a gap unfolds into, `slotAt` for a place among a day's cards, `dayAfterDrop`, `planDrop` for what a drop writes, `dropWords` for the tag). `timeline.ts` also carries the drag (`startDrag`, `dragTo`, `locate`, `aim`, `endDrag`, `commit`, and Alt+arrows in `nudge`): the cards in hand are exempt from `sync`, a stretch unfolds by `draw` again with `this.opening` set (a room in the plan across, `AcrossPlan.opening`), and a drop writes through `setStoryPlaces` (`props.ts`) as one history step. `src/time/shift.ts` and `src/view/shift-dates.ts` are "Shift story dates...". `timeline.ts` draws it: every card's place is worked out (`layOut`), and only the cards within about a screen and a half of what is in sight exist (`sync`); the selection and the keys go through the scenes (`order`, `spots`), not the cards. | Write a story date, or anything else, by being opened, scrolled, filtered or switched (dates are set from the item menu or a drag, which writes only `story-date` and `story-order`); flow the cards with the page's own layout, which would need them all to exist. |
| `src/view/outliner.ts`, `outliner-model.ts`, `outliner-columns.ts`, `outliner-data.ts`, `outliner-summary.ts` | The outliner: rows of a tree table, editing in place, sorting, folding, dragging, and its last row of summaries (`drawFoot`, `summaryMenu`). `outliner-columns.ts` is its header (a column's menu, sorting, resizing, reordering, which columns show) and asks the outliner only through `ColumnsHost`. `outliner-model.ts` (`OutlinerModel`) is what the outliner knows about its rows: which there are (folded, filtered, sorted) and what each column holds for an item, from the mode's context. `outliner-data.ts` is the pure part: which columns exist, how values sort, read and are typed, and the sorting, folding and adding up of rows. `outliner-summary.ts` is pure too: the summaries a column can show (Bases' list, and "By value"), their arithmetic, and `tally`, which groups the values of a property over notes as the filter does, so that a value chosen (`ModeContext.narrow`, through `ModeContext.tally`) shows exactly the notes counted under it. The Revision column counts through `Revision.openFor` and `list` (`OutlinerModel.revision`). | Group values any other way than the filter does: the counts would stop agreeing with what a value chosen shows. |
| `src/view/manuscript-synopses.ts` | What the manuscript's Synopses display draws: each note's and folder's synopsis as the cards' own field (`edit.ts`), saved through the store, drawn again only when the property changed and never while typed in. The switch (`showSynopses` in `manuscript.ts`) stays with the editors: it writes every editor's typing and checks the disk before taking them away, and refuses if it cannot. | Write a note's text; take an editor away before its typing is on disk. |
| `src/view/manuscript.ts` | The manuscript: every note as a section of one scrolling page, live editors only near the viewport (on a phone, only on the section that was tapped), caret and keyboard handling across sections, saving on every route out (switching mode, closing, quitting). | Mount an editor except through `editable-embed.ts`; leave unsaved typing behind. |
| `src/view/editable-embed.ts` | One live editor on one note, built from Obsidian's own editable embed. Merges outside edits into unsaved typing, keeps undo history across remounts, writes pending typing before it lets go. | Be used by anything but the manuscript and snapshots (`liveEditors`); trust Obsidian's embed without `embedSupported()`. |
| `src/view/tap-text.ts` | Where a tap on a section's rendered text is in the note's source: `sourceOffset`, which finds the place by the words drawn around it (the editor and the rendered text don't break lines at the same words). Pure. | Touch the DOM or Obsidian. |
| `src/view/actions.ts` | What can be done to a note or folder, the same on a card and in a row: the item menu, renaming, deleting, status, label, target, properties. Views say how their own parts work through `Hooks`. | |
| `src/view/drag.ts` | A press that may become a drag (mouse, pen, or a finger's long press), and the glide after a redraw. Reads the pointer only. | Decide what a drag does. |
| `src/view/file-drag.ts`, `file-drag-data.ts` | A card or row dragged out of the view becomes a file drag Obsidian understands (a canvas, a tab, bookmarks, the explorer). `file-drag-data.ts` holds the pure geometry. | Do anything while the pointer is inside the view. |
| `src/view/edit.ts` | Text edited in place (a title, a synopsis, a cell). What's typed stays in the field until it is saved; a failed save keeps it. | Drop typed text. |
| `src/filter/conditions.ts`, `names.ts`, `filter.ts`, `saved.ts` | Filters, pure over plain data. `names.ts` is the link identity rule (what a value names; shared with the inspector). `conditions.ts` is kinds, Bases' operators, matching with an injected link resolver and kind lookup, reading and writing a filter. `filter.ts` reads the 0.51 state (two lists) as conditions and writes it back in that shape while it fits. `saved.ts` edits the binder note's `filters` list (save, rename, duplicate, delete, move, renaming a value) without dropping what it doesn't understand. | Know about notes, views or menus. |
| `src/view/subset.ts`, `filter-popover.ts`, `filter-picker.ts`, `manuscript-filter.ts` | `Subset` holds a view's filter over the binder's notes: a note's value for a property, a property's kind (the inspector's `kindOf`), link resolution cached until the binder changes, the field list, and what stays until a refresh (`shows`, `stale`, `letGo`); `subsetOf` is the seam for what comes next. The popover is Bases' classes on elements of our own, over a host (`FilterHost`); the picker is its searchable list; `manuscript-filter.ts` draws the "not shown" lines and the no-longer-matches line. The binder note's `filters` is read and written by `BinderStore` (`savedFilters`, `editFilters`, `updateFilter`), and the view follows it (`followSaved`). | Write a note, or keep a saved filter itself. |
| `src/view/labels.ts` | Labels and statuses: the palette, colors, reading what notes and settings hold. Pure. | |
| `src/view/words.ts` | Word counts as Obsidian's status bar counts them (`countWords`), and `wordsIn`: a text's words by the way the setting "Count words as the exported book does" says. Pure. | |
| `src/view/book-words.ts` | A note's words as the exported book has them: export's own reader and `countWords`, with a light path for lines of plain prose so a count stays fast (`docs/dev/plan.md`, "What a word of the book is"). Pure. | Decide what a word is, or what is in the book: that is `src/export/`'s. |
| `src/view/word-counter.ts` | `WordCounter`: each note counted the way the setting says, kept by modification time and read in the background; a note's count in the book (what it embeds, the title of the chapter it opens). | Block a view on disk reads. |
| `src/view/modals.ts` | Small dialogs in Obsidian's own style: confirm, ask for text, pick a color, new label. | |
| `src/view/new-binder.ts` | "New binder"'s prompt (`StartPicker`, Obsidian's `SuggestModal`): "Empty binder" first, then Binders' templates and the writer's; a template of a newer format listed and not made from. | Make anything before a row is chosen. |
| `src/view/template-items.ts` | The New menu's "New note from template" and "Template for new notes" (every mode's), `setTemplate` (a folder's choice, through the store's `setByHand`), and the "Save as binder template" dialog. | Change a menu's length by what is chosen. |
| `src/view/bring-back.ts` | The screens that bring a snapshot of a folder or binder back: what will change, said before it does (`BringBackModal`), and the offer to finish one cut short (`InterruptedModal`, `showInterrupted`, asked at load). `binder-snapshot-util.ts` holds the small helpers both screens share. | Write a file: `src/binder-snapshots.ts` does. |
| `src/view/binder-snapshots.ts` | Snapshots of a folder or binder, writer side: `takeFolder`, the dialog (the note's, with the contents as a tree, the changes at each row's end, one note opened into the prose comparison, "Read", "Compare with"), the menu items and the header button's menu. | Write a file itself: it asks `src/binder-snapshots.ts`, and `src/snapshots.ts` for one note's text. |
| `src/view/snapshots.ts` | Snapshots, writer side: "Take a snapshot", "Rewrite", the Snapshots dialog and its diff, a snapshot opened in a pane (`SnapshotView`), the menu items, notes that are gone. | Write snapshot files itself: it asks `src/snapshots.ts`. |
| `src/view/windows.ts` | What belongs to the window a view is in when that is a window of its own: `watchSize` observes an element's size from its own window and follows it when its tab moves to another. | Use the main `window`'s observers or frames for a view that may be in a popout. |
| `src/view/internals.ts` | Undocumented Obsidian API the views use: submenus, keeping a menu open, opening settings, header titles, the vault's trash, link and Vim settings, the history dialogs' classes. Each function checks for what it needs and falls back. | Throw if something is missing. |

### The inspector and the contents

Two views for the sidebar. They read the binder view and the workspace, and write only through the functions the
cards and rows write through.

| File | What it is | Must never |
|---|---|---|
| `src/inspector/follow.ts` | `Follow`, one for the plugin (`plugin.inspect`): which tab the writer was last in (never a sidebar's) and what is in hand there (`Target`: the section with the cursor or at the top of the page, selected cards or rows, a folder, a note in a tab). Tells the panes by `on('target')`. `rev` goes up when the data may have changed, and not when only the place did. | Change anything; follow a sidebar's own tab. |
| `src/inspector/views.ts` | `FollowingView`, the base of both views (it saves open fields on every way out, as `BinderView` does), `InspectorView` (`binders-inspector`), "Show inspector". | |
| `src/inspector/place.ts` | `placeSide`: both tabs put among the right sidebar's whenever a binder view opens or is restored, if neither sidebar has them, unless the setting is off. | Open the sidebar, bring a tab to the front, or add a second of either. |
| `src/inspector/scene-pane.ts` | The inspector's pane: synopsis, label, status, target, export and role, notes, a note's snapshots, for one item or several. Fields are `view/edit.ts`'s; menus and writes are `view/actions.ts`'s and `view/props.ts`'s. | Save a field to any note but the one it was opened on; draw while a field is being typed in; turn to another item before what's typed is saved. |
| `src/inspector/pinned-props.ts` | `PinnedRows`: the writer's own properties pinned by the binder (the binder note's `inspector`), as rows under the pane's own, for one note or several (a mixed list is diffed by `mixed.ts`); writes through `writeKeys`, pins through the store's `editProps`, and never over a row the keyboard is in. `pins.ts`: reading and writing the list, Binders' own names (pure). `mixed.ts`: what several lists share and a change to it (pure, compares by link identity from `filter/conditions.ts`). `property-fields.ts`: the fallback field. `side.ts`: a link opened beside the writing. | Write a note's text, or the pins in a Longform index note or a binder of a newer format. |
| `src/inspector/roles.ts` | The role each item plays in an export, as `export/roles.ts` assigns it, read from properties alone. | Read a note's text. |
| `src/inspector/revision-pane.ts`, `go.ts` | `RevisionView` (`binders-revision`), the third following view, opened only by "Show revision tasks": the unfinished tasks under their scenes (`Revision.list`), a box ticks one character, a click goes by `goToItem` (`go.ts`, shared with the contents), `said` puts a message in the foot instead of a notice over the buttons. Relies on `Follow`'s `target`, `lastBinder` and the `target` event, no more. | Put it in the sidebar unasked; write the note from the pane except through `Revision.tick`. |
| `src/revision/tasks.ts`, `store.ts`, `capture.ts`, `walk.ts` | The revision note (docs/dev/file-format.md, "Revision tasks"): `tasks.ts` is pure (read, the one-character tick, the appended item); `store.ts` finds the note through the binder note's `revision`, reads it again on any change, places tasks in the book (`list`, `openFor`, the `changed` event: the seams for a filter and an outliner count), and holds the two writes (`add`/`put`, `tick`/`tickLine`) and `takeOut`; `capture.ts` is the prompt (`add` is the one entry point); `walk.ts` is next, previous and done. `BinderStore.items` leaves the note out of the book. | Write the note any other way; take a line out except by `takeOut`. |
| `src/history/revision.ts` | Undo and redo of an added task and of a tick, exact: the line must be as the step left it. | Remove anything else. |
| `src/inspector/contents-pane.ts` | `ContentsPane` and `ContentsView` (`binders-contents`): the binder as a tree in reading order, the mark, a click that goes there in the open binder view, folding (kept in the view's state), the keys. Rows are kept and put right (`sync`); a change of place only moves the mark. | Reorder, rename or delete anything; draw the whole list again for a change. |
| `src/view/props.ts` | Reading and writing a note's card data and its notes under the property names in settings: the one way, for the binder view and the inspector. | |

### Focus mode

| File | What it is | Must never |
|---|---|---|
| `src/focus/focus.ts` | `Focus`: in and out, the classes on `<body>` and the tab, typewriter scrolling, the scenes before and after, the place and the counts, dimming, fullscreen, its commands and menu, the day's words. A state of the view already open, never a view of its own. | Close, collapse or save anything of Obsidian's; remount the editor being typed in; keep any state that says focus is on. |
| `src/focus/session.ts` | The day's words, "the last line", the excerpts of the scenes before and after, a goal as typed. Pure. | Import Obsidian. |
| `src/focus/dom.ts` | Obsidian's own page and editor as far as focus mode reaches into them (the column a note's text is in, the room under its last line, where the cursor is on screen). | |
| `styles.css` | One style sheet for the whole plugin. Focus mode's hiding of Obsidian's window is one block in it, by class name. | Use `!important`, `all:`, scrollbar styling. |

### The progress record

| File | What it is | Must never |
|---|---|---|
| `src/progress/recorder.ts` | `Progress` (`plugin.progress`): sees what a writer does and keeps it. One CodeMirror listener on every Markdown editor counts typing; the vault's events give notes made, gone, renamed and moved (in and out of a binder); `BinderStore.editProps` gives status, label and target; `move` and `reorder` give the order; the commands (snapshot, export, import, bringing back, split, merge, duplicate, Replace all) tell it. `during(kind, work)` marks what Binders does itself, so it is an event and never writing. Writes every three minutes while there is something new, on leaving the binder, when the app goes to the background and on unload. | Throw into the editor; read or keep a note's text; write a note; do anything slower than a few map additions at a key. |
| `src/progress/record.ts` | `BinderRecord`: one binder's files in `Snapshots/History` on disk. Reads this device's and the other devices'; writes this device's own to a temporary name and moves it into place; fails quietly and tries again. | Write another device's file; replace a file it has not read; write where `Snapshots` has the writer's own notes in it. |
| `src/progress/ledger.ts` | One device's year in memory: the days (words by note, hours, sittings, the day's total) and events, and the file's text. Pure. | Import Obsidian. |
| `src/progress/format.ts` | The file format and its version; parsing that survives a file cut short or edited; file names. A newer version is read as far as it is understood. Pure. | Throw on a bad line. |
| `src/progress/merge.ts` | Adds the devices' files together into the days and events the window reads (`toHistory` gives the shape `model.ts` describes); follows renames; the binder's total is the one stamped last. Pure. | |
| `src/progress/count.ts` | What a change in an editor does to a note's words, and the fifty-word rule (more is brought in or taken out, not written or cut). Pure. | |
| `src/progress/day.ts` | The day, which ends at four in the morning, local time. Pure. | |
| `src/progress/model.ts` | The shape the window reads (`History`: days, marks, statuses), and days as numbers. Pure. | |
| `src/progress/stats.ts` | Everything the window says, from a history: a row for every calendar day (the binder's totals as stamped, a folder's counted back from its words now), the story on the chart (away, the best thirty days, the deepest cut), the records, the hours and weekdays, the parts, the statuses; and the plan to a deadline, which nothing shows yet. Pure. | Say of a book what only a record that saw it begin can say (`baseOf`). |
| `src/progress/text.ts` | What the text says of itself today: reading time, scenes, sentences, speech. Pure. | Guess at names. |
| `src/view/progress.ts` | `ProgressModal`: the window. Reads the record through `plugin.progress.read` (a binder not recorded now through a `BinderRecord` of its own, to show what was kept before), draws again when the record changes or a note is written, and decides what shows: a small dialog with the reason when there is no record, the first two weeks, then each part of the page when it has something to say. | Write anything: a note, a property, the record. |
| `src/view/progress-charts.ts` | The charts, by hand as SVG in classes the stylesheet colors from the theme: the book's life, the calendar, the first days, the bars, a part's row of squares, the statuses; and the table behind each. | Import a chart library; hold state. |

The record is in the binder's `Snapshots` folder, so it is out of the file explorer, the binder's contents, its order, its counts, exports and imports as the snapshots are; `followSnapshots` and `isOwn` (`src/snapshots.ts`) leave the history files alone, since a scene called "History" keeps its snapshots in the same folder. The format is in [file-format.md](file-format.md#the-record-of-a-binders-writing-binders-history-1).

### Find and replace

| File | What it is | Must never |
|---|---|---|
| `src/find/search.ts` | Where a query stands in a note's text (`findIn`): after the properties, and not wholly inside what is guarded (where a link or embed leads, a tag, code, a comment: `shielded`); `findPlain` for text as drawn; `Edit`, `apply` and `inverse` (the changes of a replace, and the changes that take them back). Pure. | Import Obsidian, read a pattern in a query, look through properties. |
| `src/find/replace.ts` | `replaceEdits`: makes a note's edits in the editor it is open in (one transaction, so the cursor stays and Undo there works) or in one `vault.process`, only if the note is exactly the text that was searched; false, with nothing written, if not. | Write a note that has changed since it was searched; write without being asked by Replace all or Replace. |
| `src/find/highlight.ts` | How a match is shown: a CodeMirror decoration in an editor; in drawn text the browser's `CSS.highlights`, else a `<mark>` taken off before the next draw (`paint`). `rangesIn` finds a query in rendered text with the same guarded stretches. | Leave a mark in the page when the bar closes. |
| `src/view/find-board.ts` | `BoardFind`: what the find bar found, marked on the corkboard's cards and the outliner's rows (those in sight and a screen either side; a folder stands for what is in it), re-marked when the page scrolls or is drawn again. The view owns one and tells it the mode and the body. | Mark the manuscript: that is `manuscript.ts`'s. |
| `src/view/find-bar.ts` | `FindBar`: Obsidian's find bar by its own classes, over a `FindHost` (what is looked through, where the reader is, how matches are shown and gone to, what a replace all is kept in a snapshot of). Looks through the notes in order, reads an open editor's text before the disk's, replaces one (through its host) and all: the review, a snapshot, each note, then "Replaced N in M notes. Undo". | Replace without the review and a snapshot; replace in a note whose text is not what was shown; replace in a binder that is read only. |
| `src/view/find-review.ts` | The review dialog, built from the Snapshots dialog's parts: every change in context. | Change anything: closing it replaces nothing. |
| `src/view/BinderView.ts` (`showSearch`, `findHost`, `markBoard`), `src/view/manuscript.ts` (`found`, `goFound`, `replaceFound`), `src/focus/find.ts` | The hosts: the binder view (the manuscript's sections; the cards and rows of the boards, marked only where they are in sight) and a note in focus mode with the scenes before and after showing. | |

### Paragraphs

| Module | Owns | Must never |
|---|---|---|
| `src/paragraphs/paragraphs.ts` | `installParagraphs`: the editor extension that gives an editor on a binder's note its reading of tab lines and its first-line indents (and takes them away when the note or the settings change), the post-processor for reading view, `forRender` for what Binders renders itself. | Write to a note. Touch an editor whose note isn't in a binder. |
| `src/paragraphs/mode.ts`, `src/paragraphs/language.ts` | Obsidian's Markdown mode wrapped so a line begun with a tab is read as a paragraph; the language made from it. The undocumented part. | Throw: anything not as expected is null, and the lines stay code. |
| `src/paragraphs/first-line.ts` | "Indent paragraphs" in the editor: which lines are paragraphs that follow a paragraph. | Put anything in the text. |
| `src/paragraphs/text.ts` | Which lines of a text are paragraphs begun with a tab; the text made ready for a renderer; whether a link meant a renamed file; links on those lines repointed. Pure. | Import Obsidian. |
| `src/paragraphs/rename.ts` | Links in tab paragraphs following a rename: the one place a note's text is rewritten without a command (golden rule 3). | Change anything but a link's note; write before Obsidian has finished with the note, or over unsaved typing; guess when a link is ambiguous. |

## How a change travels

Three journeys cover almost everything. In each, the file on disk is the source of truth and every view is told, never
trusted.

### A drag on the corkboard to the binder note on disk

1. `drag.ts` reads the pointer. Past a few pixels (or after a long press by touch) it calls the corkboard's `PressHost`
   hooks; the corkboard works out the drop: which folder, and before which card.
2. On drop the corkboard calls `store.put(items, folder, anchor, depth)`. `put` runs through `store.change(...)`, which
   (via `MoveHistory`) first records where each item is.
3. For each item `store.move` checks the move can be made (not into itself, no name clash, not a binder or folder
   note), moves the file with `fileManager.renameFile` if the folder changed (so links follow), and queues a `ListOp`
   (`move`) with what the binder held when the move was made.
4. `queue` clears the cached order and emits `changed` (one event for the batch). Every view and the explorer redraw
   from the new order at once; the cards glide to their places. Nothing has been written to the binder note yet.
5. 300 ms later (`DEBOUNCE`) `write` applies all the queued operations to **what the binder note says at that moment**
   (not to a copy kept earlier) inside `fileManager.processFrontMatter`, which writes `contents` and nothing else. If the
   note's `binder` version is newer it throws before writing.
6. The metadata cache reports the note changed; the store re-reads it and, if the order is what it already showed, says
   nothing more.

Moving a folder of 40 notes is 40 `ListOp`s and one write. "Move up", a drop in the outliner or the explorer, and a
label dragged across the lines of the board by label take the same road (`put`, `move`, or `label`).

### A keystroke in the manuscript to the note on disk

1. A section near the viewport has a live editor, made by `mountEditor` from Obsidian's own editable embed
   (`editable-embed.ts`). The keystroke is Obsidian's: CodeMirror, undo, formatting and links behave as in a note.
2. The embed's `save(text)` runs on each update; Obsidian's debounced write puts the note on disk. Binders' wrapper
   reports the typing (for the word count) and keeps track of the write in flight, so that `flush()` can wait for it.
3. When the note changes from outside this editor (another app, sync, a tab of the same note) the embed's
   `onFileChanged` is replaced by ours: it always goes through Obsidian's three-way merge when the editor has unsaved
   typing, and passes the merged text to other views of the note.
4. On every route out (a mode switch, closing the view, the plugin unloading, quitting) pending typing is written
   first, and a new editor for the same note waits for that write. `flush()` loops until nothing is unsaved: words
   typed during a write in flight are written by the next one, not left behind. Whatever reads, copies, merges or
   deletes a note calls `saveOpen` (`scenes.ts`) first, which asks every manuscript's editors to `saveEditors`
   (their flushes, and the last write of an editor that has just gone) and every tab of the note to `saveTab` (it
   waits for the tab's own write in flight, and writes nothing if the tab holds nothing the file doesn't). As the page
   itself leaves (a reload, a closed window) on a computer, nothing is started: a write there is in two steps, and
   one cut off between them would leave the note empty, so the note stays as last saved, as in a tab of its own.
   Quitting asks for the writes first and waits for them.
5. Sections far from the viewport are rendered text, not editors. They are re-rendered when the file changes
   (`manuscript.ts`, `onModify`).

If the embed API isn't there (checked by `embedSupported()`), the manuscript is read-only rendered Markdown and clicking
a section opens the note.

### An outside edit back into every view

1. Someone changes a note or the binder note outside Binders (a text editor, sync, another plugin).
2. Obsidian's metadata cache reports `changed`. The store (`onMeta`) re-reads the binder note's `contents`, and
   emits `changed` only if the order or the binder's state is different from what it showed. A `rename`, `delete` or
   `create` in the vault is followed the same way: the store turns it into `ListOp`s so an item keeps its place, then
   writes them.
3. `BinderView` hears `changed` (for its folder or one above it) and the cache's `changed` (for a note in it), and
   schedules `mode.refresh()`. A mode updates in place, keeping scroll and selection, and **waits while something is
   being typed or dragged**.
4. The explorer hears the same `changed` and re-sorts. Focus mode redraws its own numbers.
5. In the manuscript, a section with a live editor merges the outside edit (step 3 above); a rendered one is drawn again.

## Where the undocumented parts of Obsidian are used

The full table (what each internal is, how it is detected, the fallback, the test) is
[internals.md](internals.md). This is the map of where to look:

| Module | What it reaches into |
|---|---|
| `src/explorer.ts` | The file explorer view: `getSortedFolderItems`, `fileItems`, `requestSort`, `startRenameFile`, `onFileOpen`, a folder item's `collapsed`/`toggleCollapsed`/`setCollapsed`, `tree.handleItemSelection`, the explorer's DOM, `app.dragManager` for dragging, and `app.plugins.plugins` (whether Folder notes is running). |
| `src/view/file-drag.ts` | `app.dragManager` in full (`dragFile`, `dragFolder`, `dragFiles`, `onDragStart`, `onDragEnd`, `ghostEl`), drag events made by hand, and a few class names (a canvas, bookmarks, tabs). |
| `src/view/editable-embed.ts` | `app.embedRegistry.embedByExtension.md`, the embed's own methods and fields, `workspace.unsetActiveEditor`, `workspace.onQuickPreview`, Obsidian's cache of undo histories, a tab's `lastSavedData`. |
| `src/import/desktop.ts` | Electron's `remote.dialog.showOpenDialog`, and Node's `fs` (`readFile`, `readdir`, `lstat`) and `path`, through `nodeRequire` in `src/export/desktop.ts`. Null when anything is missing: a zipped backup, through the browser's file chooser, is the way then. |
| `src/export/desktop.ts` | Electron's `remote.dialog.showSaveDialog` and `shell`, Node's `fs` and `path`: saving an export where the writer says, a file or (a Scrivener project) a folder of files. |
| `src/view/export-style-editor.ts` | The class names of Bases' "Configure view" form (detected by `configLook` in `internals.ts`, with Binders' own rules as the fallback). |
| `src/export/pdf.ts` | Electron's `<webview>` tag, its `executeJavaScript` and `printToPDF`: a book's pages printed to a PDF. |
| `src/view/internals.ts` | `MenuItem.setSubmenu`, a menu's `items`, `select` and `dom`, `app.setting`, `vault.getConfig` (`trashOption`, `alwaysUpdateLinks`, `vimMode`, `readableLineLength`), `leaf.updateHeader`, `titleEl`, the history dialogs' class names. |
| `src/focus/dom.ts` | The editor's `cm`, the structure of a note's page, the editor's bottom padding. |
| `src/view/BinderView.ts` (`showSearch`), `src/view/editable-embed.ts` (`onSearch`), `src/focus/find.ts` (`hookSearch`), `src/find/highlight.ts` | A view's `showSearch(replace)` that Obsidian's search commands call, the embed's and a note tab's replaced on the instance; the classes of Obsidian's find bar; `CSS.highlights` (a web API, missing on iOS before 17.2: marks instead). |
| `src/paragraphs/mode.ts`, `src/paragraphs/language.ts` | The state of Obsidian's Markdown mode (`indentation`, `indentationDiff`, `list`, `quote`) and its token `hmd-indented-code`; that the editor's language is a stream language. |
| `src/longform.ts` | `app.plugins.plugins` (is Longform running). |
| `src/templates.ts` | `app.internalPlugins.getEnabledPluginById('templates').options` (the Templates core plugin's folder and date and time formats), and `app.plugins.plugins['templater-obsidian'].settings` (Templater's folder, "Trigger on new file creation", its folder templates). |
| `src/inspector/property-widgets.ts` | `app.metadataTypeManager.getTypeInfo`, `getAssignedWidget` and the widgets it returns (`type`, `icon`, `name`, `render`): Obsidian's own editor for a property's type. Binders' own field (`property-fields.ts`) when they are missing. |
| `src/inspector/scene-pane.ts`, `src/inspector/contents-pane.ts`, `styles.css` | No API: the class names of Obsidian's own sidebar views, for their look (`metadata-property`, `tree-item`, `pane-empty`). |
| `src/view/manuscript.ts`, `src/view/drag.ts`, `src/focus/focus.ts`, `styles.css` | A few class names of Obsidian's own window, each with a fallback. |

When you add one, put it in one of those places (or a new module named for it), feature-detect it, give it a
fallback, add a row to `internals.md`, and add an e2e test. That is golden rule 5.

## Invariants that keep writing safe

These are the rules the code is held to. A change that breaks one needs a new test that shows why it is safe.

1. **Binders writes few things.** A binder note's `contents`, its own properties (and a folder note's), the properties
   you edit in a view, a Longform index note's `longform.scenes`, snapshot files, the notes that scene work creates,
   the file an export makes (and never a note it read), and
   note text only through an editor you are typing in, or a snapshot-guarded replace (a bringing back, or a Replace all).
2. **Apply, don't overwrite.** Changes to a list are kept as operations and applied inside `processFrontMatter` to what
   the note says then, so an outside edit made in the meantime is not lost. A write drops entries whose item is gone.
   One never seen on this device keeps its place for a week (a sync may bring the list first: `keepPlaces`), and if
   more than half are missing, with no rename or delete to account for it, they are kept. A write that fails puts its
   operations back and is tried again (`failed`).
3. **A newer format is never touched.** `checkFormat` runs before every write; the binder is read-only (`problem`) and
   every change reports why.
4. **Text exists twice before it exists once.** Split, merge and snapshot "Rewrite" and "Bring back" put the text
   somewhere safe, read it back, and only then let the first copy go.
5. **Nothing waits in a buffer at the end.** The store flushes pending writes when the plugin unloads; the manuscript
   writes pending typing on every route out; a new editor waits for the previous one's write.
6. **Undo is all or nothing.** Undo changes nothing unless every step of the entry can be taken back (`History.undo`
   runs every step's `check` before any `apply`), and refuses with the reason if a place was taken, a folder is gone, or
   a value was changed since.
7. **Degrade, don't break.** Every undocumented API is detected; when one is missing the feature falls back (alphabetical
   explorer, read-only manuscript, no typewriter line) and says so once.
8. **Leave nothing behind.** Focus mode changes no state of Obsidian's; unloading removes the explorer patch, the icons
   and dots, and the classes.
9. **A save waits for the words typed during a write in flight.** A flush is done only when nothing is unsaved and
   no write is on its way; one that returned earlier would let a read, a merge or a delete go ahead on old text.
10. **A merge is against what the editor holds.** An outside change is merged (three ways) with the text in the editor
    and what was last saved, not with a copy kept earlier, so typing and the outside edit both survive.
11. **A block that isn't properties is text, everywhere.** One rule (`scene-text.ts`) says where a note's properties end;
    merge, split, export, snapshots, the manuscript and focus mode all use it.
12. **Nothing is started as the page goes.** See the keystroke journey, step 4.
13. **A property write never drops text.** `editProperties` is the one way a property is written to a scene; for the
    two kinds of note Obsidian's writer would damage, it writes the block itself.
14. **A replace is made only on what was shown.** Replace all shows its changes, takes a snapshot, and changes a note only if its text is exactly what was searched (`find/replace.ts`); a note that has changed since is left and counted. What a query does not reach (properties, link targets, tags, code, comments) is left byte for byte.
15. **Never block a view on the disk.** Word counts read in the background, redraws are batched, and only the rows or
   cards that changed are drawn.

## How the tests map onto it

| Layer | Unit tests (`tests/*.test.ts`, run in Node) | End-to-end specs (`tests/e2e/specs*.mjs`, real Obsidian) |
|---|---|---|
| Binder model | `model`, `qa-model` | `specs-binders`, `specs-qa-store` |
| Longform | `longform` | `specs-longform` |
| Settings, labels, words | `view` | `specs` (settings tab), `specs-labels`, `specs-qa3-labels` |
| Scene work | `scene-text` | `specs-scenes`, `specs-qa3-scenes` |
| Export | `export-model`, `export-style`, `export-styles` (the style file format), `export-docx` and `export-epub` (the word-for-word tests; EPUBCheck) | `specs-export`, `specs-export-styles` (the style editor and style files), `specs-export-as`, `specs-export-again` |
| Paragraphs | `paragraphs` | `specs-paragraphs` |
| Scrivener import | `import-scrivener` | `specs-import-scrivener` |
| Manuscript import | `import-source`, `import-detect`, `import-manuscript`, `import-docx`, `import-odt`, `import-rtf`, `import-libreoffice`, `import-roundtrip` | `specs-import-manuscript`, `specs-import-formats` |
| Snapshots | `snapshot-text` | `specs-snapshots` |
| Snapshots of a folder or binder | `binder-snapshot-text` | `specs-binder-snapshots` |
| Find and replace | `find-search` | `specs-find-replace` (and `specs-qa2-manuscript`, "find opens the view’s own bar…") |
| Focus mode | `focus-session` | `specs-focus` |
| The progress record | `progress-record` | `specs-progress-record` |
| The progress window | `progress-stats`, `styles` | `specs-progress-window` (its records are made by `tests/e2e/progress-history.mjs`, as real history files) |
| Explorer patch | | `specs-explorer`, `specs-qa2-explorer`, `specs-qa4-explorer` |
| Binder view shell | | `specs-view`, `specs-a11y`, `specs-themes` |
| Corkboard and lanes | `lanes` | `specs-corkboard`, `specs-lanes`, `specs-qa-corkboard`, `specs-qa2-corkboard`, `specs-qa5-cork` |
| Outliner | `outliner` | `specs-outliner`, `specs-qa3-outliner`, `specs-qa5-outliner`, `specs-outliner-summaries` |
| Timeline | `timeline`, `story-shift`, `calendar` | `specs-timeline`, `specs-timeline-phone`, `specs-timeline-drag`, `specs-timeline-writing`, `specs-timeline-calendar` (and a case each in `specs-perf` and `specs-a11y`) |
| Manuscript and embed | | `specs-manuscript`, `specs-qa-manuscript`, `specs-qa2-manuscript`, `specs-qa4-manuscript`, `specs-qa5-manuscript` |
| Dragging between views | `file-drag` | `specs-card-file-drag` |
| Phones and tablets | | `specs-mobile`, `specs-qa4-mobile`, `specs-qa5-tablet`, `specs-qa5-nav`, `specs-qa4-journey` |
| Speed on a large binder | | `specs-perf` |
| The inspector and the contents | `view` (the notes setting), `outliner` (the Notes column) | `specs-inspector` |
| The sixth QA round, by area (2026-10-02) | | `specs-qa6-writing` (nothing typed is lost), `specs-qa6-scale` (thousands of notes), `specs-qa6-store`, `specs-qa6-boards`, `specs-qa6-menus` (every menu item, command and setting), `specs-qa6-phone`, `specs-qa6-tablet` (also keyboard, screen readers, themes), `specs-qa6-features` (snapshots, focus mode, scene work) |
| The test tools themselves | `demo-vault` | `specs-driver`, `specs-hover` |

`tests/e2e/driver.mjs` and `view-helpers.mjs` are the harness (`run.mjs` runs spec files in one Obsidian, `run-all.mjs`
splits the whole suite over several); `tests/harness.ts` and `tests/obsidian-stub.ts` are the
unit tests'. Which spec file covers what, how to run them, and the list of failures still open
(`tests/e2e/open-findings.json`) are in [development.md](development.md). Anything that touches how notes are read,
written, renamed or edited has an e2e test that checks the file on disk, not only what the screen shows.

## Where to add things

- **A new rule about text or order:** a pure function in `model.ts`, `scene-text.ts` or a `-data.ts` file, with a unit
  test first. Then call it from the store or a view.
- **A new change to a binder:** a method on `BinderStore` (so it is queued, batched, undoable if made by hand, and
  refuses a newer format). Not a write from a view.
- **A new mode of the binder view:** a `ModeFactory` in `plugin.modeFactories` and a `BinderMode`, as `outliner.ts` is;
  its pure parts in a `-data.ts` file.
- **A new command:** `src/main.ts` (focus mode's and the snapshots' are registered where they live), no default hotkey,
  sentence-case name without the plugin's name, and a `checkCallback` that returns false where it doesn't apply.
- **A new setting:** `settings-data.ts` first (field, default, reading it back, unit test), then `settings.ts`.
- **Anything of Obsidian's that isn't in its API:** see the invariants above and golden rule 5.
