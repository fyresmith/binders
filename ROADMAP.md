# Roadmap

The path from a first draft to a finished novel in Obsidian: what is released, what is built on `main`, and what
comes next. Updated 2026-10-15: what 0.52.0 released is checked off.

Binders is a **public beta** (0.x). The [changelog](CHANGELOG.md) records releases; `manifest.json` names the published
plugin. Work under **Unreleased** is implemented on `main` but is not yet installed through Obsidian or BRAT.
The remaining major features below come before 1.0, followed by hardening (the maintainer's decision, 2026-10-10).
1.0.0 is the first stable release, and the maintainer calls it.

## Principles for every addition

- **Start with a repeated writing task.** Show the shortest useful interaction and test it in a novel-sized binder.
- **Keep writing in ordinary files.** Notes, links, properties, checkboxes and readable metadata remain useful with
  Binders disabled. Manual edits stay supported; no hidden task or character database.
- **Use Obsidian's design language.** Extend the current views, Filter control, inspector, menus and commands.
  Follow familiar Properties, Bases filter and template conventions. A new pane needs a task the existing ones
  cannot serve; no permanent dashboard or new query language.
- **Protect the manuscript.** Changing a view or scope never changes scene order or export inclusion. Writes have
  undo or reviewed recovery, and tests cover unsaved writing, external edits, renames and restart boundaries.
- **Keep context optional.** A writer can use linked characters, locations and subplots without adopting a fixed
  scene schema or a prescribed story structure. Keyboard and touch are part of each feature's first scope.

Detailed interactions still go through the design rounds in [docs/dev/design.md](docs/dev/design.md). The
[plan](docs/dev/plan.md) records earlier decisions; [architecture](docs/dev/architecture.md) maps the code.

## Built and released

The published release at this review is **0.52.0** (2026-10-12). Its foundations, from 0.51.1 and before:

- **Ordered folders and the native file explorer:** binder order, drag to reorder, label dots and undo of moves.
  [File explorer](docs/file-explorer.md)
- **Three binder modes:** [corkboard](docs/corkboard.md), [outliner](docs/outliner.md) and
  [editable manuscript](docs/manuscript.md), with the [inspector and contents](docs/inspector.md).
- **Labels, statuses, word count targets and arrange by label.** [Labels, statuses, targets](docs/labels-statuses-targets.md)
- **Scene operations:** split, merge, duplicate, group and ungroup. [Scene tools](docs/splitting-and-merging.md)
- **Snapshots of a scene, folder or binder:** read, compare, copy and bring back text, properties, names and order.
  Automatic snapshots before restoring and Replace all. [Snapshots](docs/snapshots.md)
- **Focus mode and find and replace across a binder.** [Focus mode](docs/focus-mode.md) · [Find and replace](docs/find-and-replace.md)
- **All five export kinds:** manuscript (Word or PDF), ebook, paperback, Scrivener project and one note;
  editable styles and Export again. [Export](docs/export.md)
- **Scrivener import, Longform integration and mobile support.**
  [Import from Scrivener](docs/import-scrivener.md) · [Longform](docs/longform.md) · [Phones and tablets](docs/mobile.md)

Added in 0.52.0:

- **Shared undo and redo of changes:** moves, properties, renames, creation, note duplication, deletion,
  merges and splits; toolbar controls, 100 changes per binder and 32 MB of kept bytes across binders.
  Memory only, cleared when the plugin unloads. Text keeps the editor's own undo. [Undo and redo](docs/undo.md)
- **Import a manuscript:** Word, Markdown and plain text as a new binder, with chapters, scenes and an editable
  preview. Word comments, tracked changes and underlining have choices; PNG and JPEG pictures are kept.
  The source stays as it is. [Import a manuscript](docs/import-manuscript.md)
- **Split at headings:** split an existing binder note at headings, scene breaks or a chosen line, after a
  preview, as one change in undo history. [Split at headings](docs/splitting-and-merging.md#split-at-headings)
- **Story date and the timeline:** a fourth mode with time down or across, manuscript numbers, an undated tray,
  card editing, date menus, dragging to set dates and Shift story dates. [Story date](docs/story-date.md) ·
  [Timeline](docs/timeline.md)
- **Filters and saved filters** on any property, in every mode. [Filters](docs/filters.md)
- **Revision tasks** in an ordinary Revision note, with the Revision pane. [Revision tasks](docs/revision-tasks.md)
- **Pinned properties in the inspector,** editable for one note or several. [Inspector](docs/inspector.md)
- **Synopses in the manuscript:** read and edit the book's outline down the page. [Manuscript](docs/manuscript.md)
- **Progress:** the record of a binder's writing, the Progress window and deadlines. [Progress](docs/progress.md)

## Implemented on main, not yet released

See [Unreleased](CHANGELOG.md#unreleased) for the changes that will ship together.

- [x] **Binder templates and templates for new notes:** New binder starts from an empty binder, chapters and
      scenes, three acts, or a binder of the writer's own kept in the templates folder; "Save as binder template";
      a folder chooses a template note for its new notes, inherited by its subfolders. Undo takes a new binder or
      note away while it is as made. [Templates](docs/templates.md)

## Features before 1.0

Build in the order below. The first three features work together: choose a character's scenes, keep their
context close, and work through what needs changing. Later work depends on those foundations. This order replaces
the earlier flat list; it is a priority order, not a delivery schedule. Saved filters, revision tasks, pinned
properties, the synopsis read-through, timeline dragging and the first three parts of progress shipped in 0.52.0;
structural summaries come next.

| Order | Work | What it makes easier |
|---|---|---|
| 1 | Saved filters, revision tasks, pinned inspector properties | Revise an arc across the whole book without losing context |
| 2 | Synopsis read-through, structural summaries, templates, timeline editing | Plan the book and inspect how it holds together |
| 3 | Drafting and revision progress, more import formats, snapshot retention | Sustain work and keep recovery manageable |
| 4 | Scoped exports, export presets, returned editor changes | Share work and bring reviewed edits back safely |

### 1. Saved filters and editable subsets

- [x] Save named filters scoped to a binder or folder, using label, status, export inclusion and ordinary scene
      properties. Support list membership, missing values, AND conditions and several accepted values within one
      condition. Example: `characters` contains `[[Alice]]` and status is Draft.
- [x] Read and edit the matching scenes as one manuscript, in binder order; use the same subset in the other
      modes, with ancestors shown only as context. Keep each mode's own ordering conventions, including story
      order on the timeline. Make the active scope and its count clear, with one action to return to the whole book.

Reuse the existing Filter control. Store definitions as readable binder metadata. A filter never moves or copies
notes, changes export inclusion or silently becomes the binder's order. Reordering in a subset works as it did under the old filter (the maintainer's decision).
When an edit stops matching the filter, keep pending writing and the caret safe before the scene leaves the view.

Complete when a writer can save, reopen and edit a cross-chapter subset without changing the full manuscript's
order, and empty results explain the scope and offer to clear it. Add manually picked collections only after use
shows a repeated task filters cannot serve; missing or renamed members must remain identifiable.

### 2. Revision tasks tied to scenes

- [x] Capture a task such as “establish why Alice leaves” while drafting, then visit unfinished tasks in manuscript
      order and mark them done. Offer an unresolved count and next/previous navigation in an optional native pane.

Keep Markdown checkboxes and scene links in one ordinary revision note per binder. A quoted passage can give
context, but does not promise to follow edits. Obsidian handles link renames; a missing scene stays an unresolved
link. Manual edits to the revision note remain supported.

Complete when capture preserves pending writing, navigation opens the correct scene, completion changes only
the chosen checkbox, and the queue works as Markdown with Binders disabled. Passage anchors come only if scene
navigation proves insufficient; ambiguous or missing passages must be reported, never guessed.

### 3. Custom properties in the inspector

- [x] Let a binder pin a few existing properties beside synopsis and status: POV, characters, location, subplot,
      or the writer's own fields. Preserve Obsidian's property types and support links to ordinary reference notes.

Use the existing inspector and native editing controls, with normal hover previews and opening to the side.
Keep the same properties editable in the outliner and Obsidian's Properties view. No required character fields or
separate story-bible store. A writer can review Alice's scenes through a saved filter while reading her note beside them.

Complete when pinned fields follow scene selection, bulk edits handle mixed values, linked notes follow renames,
and every edit goes through the shared undo history without changing manuscript text.

### 4. A continuous synopsis read-through

- [x] Read chapter headings and scene synopses as one outline, edit synopses in place, and open the underlying prose.
      Apply it to the whole book or a saved subset.

Make this a display option in an existing view, sharing its order, navigation and selection. An empty synopsis is
an invitation to write one, not generated text. Complete when a writer can review the structure continuously,
change a summary and return to the corresponding scene without writing into its body or changing the book's order.

### 5. Structural summaries in the outliner

- [x] Show chapter lengths, words by POV, scenes by status and unresolved revision counts through column summaries
      or a modest optional overview. Respect the current folder and filter, and make the counted scope explicit.

Use the writer's properties and revision tasks. Measurements are descriptive: the writer decides whether a long
chapter or an uneven POV balance is a problem. Complete when a summary can take the writer to the relevant scenes,
agrees with the underlying counts, and stays useful in a novel-sized binder without a permanent dashboard.

### 6. Binder structures and scene templates

- [x] Offer optional structures in New binder: a chapter-and-scene skeleton, three acts, or the writer's own saved
      binder, with its folders, synopses and targets. Let a folder choose a template note for new scenes.
      Implemented on main (called "templates" where a writer reads it: [Templates](docs/templates.md)).

Structures are plain binders, saved and shared as such. Templates are ordinary notes with properties and optional
planning prompts; follow Obsidian's template conventions. Complete when a structure or template can be inspected
and edited without Binders, a new scene keeps the template's text and types, and creating it is safely undoable.

### 7. Finish the timeline

- [x] Drag a scene to set its story date, and within a date to set story order, as one undo step. A drop changes
      story time, never manuscript order. Gaps unfold to let the writer choose days, months or years.
- [x] Support a book's own calendar and eras, using the calendar work from
      [Evra Timelines](https://github.com/fyresmith/evra), in Binders' own cards, menus and history.

Keep the decisions of 2026-10-10: one line of time, room for the cards, long empty stretches drawn short, no zoom,
numbers always on, down on phones and down or across on larger panes. Complete when dates, precision and within-date
order survive dragging, undo, external edits and switching shapes; undated scenes remain reachable by touch and keyboard.

### Revision passes (proposed 2026-12-08, accepted 2026-12-14; design first)

- [ ] Start a revision pass, then see in the editor what each pass added and, if wanted, took out, in a color for each.
      Nothing is written in a note: it is worked out from the pass's snapshots. Nathan Rosquist's prototype is
      [#48](https://github.com/fyresmith/binders/pull/48); open are its speed on a long note, whether a pass's
      snapshots are a kind of their own, and whether the corkboard and outliner show it.

### 8. Progress for drafting and revision

- [x] **A record of the binder's writing.** One plain-text file for each device and year in the binder's
      `Snapshots/History`, merged when read: the words written and cut in each note each day, the hours and
      sittings, and what was done to the binder (a note made or gone, a status changed, a snapshot or export
      made). Numbers and names only, never a note's text. Released in 0.52.0.
- [x] **Progress, a window on the book's life:** today and the last seven days, the book against its target, its
      words over time with what happened said on the chart, every day written on, when in the day and week, each
      part's growth, statuses over time, and its records. Released in 0.52.0.
- [x] **A deadline:** a date beside the target, the words a day it takes recalculated each morning, and whether
      the book is on pace, said plainly. The toolbar's count opens the window and marks where the plan stands today.
- [ ] **An estimated past for a book that already exists,** worked out from its snapshots and file dates and drawn
      as an estimate.
- [ ] Track scenes reviewed or revision tasks completed alongside words, so a revision that shortens the book can
      still show useful progress. Make the measure explicit and optional.

Decided 2026-10-10: a change of more than 50 words at once is brought in or taken out, not written or cut; a day
ends at 4 in the morning; each device records only what was typed on it, and edits made elsewhere show as changed
elsewhere. Complete when the record survives sync and restarts, distinguishes drafting from revision, and can be
inspected by hand. No streak as a headline, no badges, no reminders.

### 9. More import formats

- [x] Add `.odt` and `.rtf` to the existing import preview and safe new-folder writer.

Word, Markdown, text and splitting existing notes are already built. Each added format keeps the original file,
shows what cannot be carried, and is held to word-for-word tests of order, formatting and scene boundaries.
Complete with representative manuscripts from the programs that write the format, compared with independent text
exports. Existing Word import needs the same real-file validation during hardening.

### 10. Retain automatic snapshots without piling up

- [ ] Finish snapshot retention: thin older automatic snapshots of a folder or binder according to a clear rule.

Snapshots the writer took or named stay. Never thin an unknown newer format or a snapshot needed by an unfinished
restore. Complete when the retention rule is visible, tested against interrupted restores and sync, and never removes
the only recovery for work still in progress. Daily unasked snapshots remain outside the plan.

### 11. Export a selection or saved subset

- [ ] Export selected scenes or a saved filter for critique or an arc review, without changing permanent export
      inclusion. Keep existing whole-binder and folder exports.

Choose scope explicitly in the Export window and show exactly what will go out, in manuscript order. Resolve how
chapter headings and numbering work in excerpts during design. Complete when preview and output agree, excluded
scenes stay excluded unless explicitly chosen, notes stay untouched, and temporary scope cannot leak into the next export.

### 12. Named export presets

- [ ] Remember recurring combinations of scope, format and style, such as a submission manuscript or critique excerpt,
      without duplicating the style editor or changing the book's stored defaults just by choosing a preset.

Keep definitions readable, show their resolved contents before export, and report renamed or missing filters and
styles. Device-specific save paths remain on their device. Complete when presets reopen predictably, can be changed
or removed through native menus, and never export a different scope silently.

### 13. An editor's changes, brought back

- [ ] Read a returned Word manuscript with tracked changes and comments, match it to the binder's scenes, and show
      each change against the writing now, to accept or reject. Comments can become revision tasks.

Build after revision tasks and scoped export. Design first with real edited manuscripts. Missing, ambiguous or
outdated matches are shown and not applied. Applying changes requires review and an automatic snapshot; bulk
application is an explicit choice. Complete when edits preserve everything written since export and recovery is
proved through conflicts, unsaved writing, undo and interruptions. This is the hardest feature here to make safe.

## Hardening, then 1.0

Targeted validation belongs to every feature above. The final round tests how they work together:

- [ ] **A whole novel workflow:** start or import a book, draft, revise a character arc, finish revision tasks,
      compare and restore snapshots, share an excerpt, review returned edits and export the finished book.
- [ ] **Formats checked by other hands:** real imports from Word and other writing tools; exported Word in Word,
      EPUB in Kindle Previewer and Apple Books, PDF on macOS and Windows and through printer checks (KDP,
      IngramSpark), and exported projects in Scrivener. See [export validation](docs/dev/export.md).
- [ ] **Phones and tablets on real devices:** keep emulated phone and tablet coverage, and complete hardware checks
      on iPhone, iPad and Android, including keyboards, suspension, back navigation and sharing. The maintainer's
      iPhone use has already found bugs emulation missed. [Known limitations](docs/limitations.md#not-yet-tried)
- [ ] **Scale, accessibility and native design:** a novel-sized binder, keyboard and touch, screen readers, both
      themes and representative community themes; compare interactions with Obsidian's own controls.
- [ ] **A QA round and the full suite:** targeted tests locally; the whole suite on GitHub when work reaches `main`.
      Resolve [open issues](https://github.com/fyresmith/binders/issues) and review `tests/e2e/open-findings.json`.
- [ ] **A suite that can be trusted:** see below.
- [ ] **1.0.0:** the first stable release, called by the maintainer after the features and hardening are complete.

### A suite that can be trusted

The suite is not being rebuilt (the maintainer's decision, 2026-10-12). Its foundation stays: real Obsidian, a
pristine vault for each test, the whole suite on GitHub for every push, a release refused without a pass. What changes
is narrower, so that a red run always means something new. Begun the same day, at the maintainer's word, rather than
after the next release; the rules are in AGENTS.md ("Tests") and docs/dev/development.md ("The suite on GitHub"):

- [x] **Two tiers.** A core tier that a release needs green: writing never lost, undo, external edits, the file
      format, and each feature's main path. A look tier that reports and does not block: pixel sizes, where a menu
      opens, exact lists of rows. Most red runs so far came from the second kind. Built (2026-10-12): every test was
      read and 329 of 3,240 are look (`tests/e2e/tiers.json`, `tests/e2e/tiers-lib.mjs`). Speed budgets (frame
      times, "opens quickly") are look too: a slow runner is not a broken book (the maintainer's decision, 2026-10-12).
      Then narrowed (his decision, the same day): a release waits only on a third tier, **guard**, the tests that keep
      a writer's work safe (`guard` in `tests/e2e/tiers.json`); a core failure is listed first as work to do.
- [x] **A quarantine instead of living with red.** A test that fails for a reason of the machine (a font, a slow
      runner) is listed with an owner and a date, as `tests/e2e/open-findings.json` lists known bugs, and is mended or
      removed by that date. Built (2026-10-12): `tests/e2e/quarantine.json`; the verdict says an entry whose date
      has passed, and an entry with no owner or date is a problem.
- [x] **Tests ask what a writer would.** "Is this action offered, and does it work", not "is it the fourth row" or
      "is the header 40 px tall". New tests are written that way; old ones are moved as they break, through shared
      helpers (`tests/e2e/menu-routes.mjs` is the pattern; `offers` asks whether an action is in a menu). The rule is
      in AGENTS.md; moving the old tests goes on as they break.
- [x] **A cull.** The QA rounds (qa4 to qa11) walk many of the same journeys. Merge the near-duplicates: a shorter
      run, and less to break. Done (2026-10-12), smaller than expected: every QA file was read against the feature
      specs, and 25 tests whose every check another test makes were removed. The rest differ by device, input, data
      or the bug they record; extra random seeds were kept, each being a path of its own.
- [x] **What the suite cannot give.** A short checklist run by hand on the maintainer's iPhone before each release,
      and what beta users report, weighed above a green run. The checklist is `docs/dev/phone-checklist.md`, and
      `npm run release` names it before it asks.

## Not building

- **Live manuscript branches and prose merging.** Use readable, comparable snapshots and Make a binder from this
  snapshot for an alternative ending.
- **A research browser or story-bible database.** Use ordinary notes, links, backlinks, Properties and split panes;
  pinned fields and saved filters bring that context into writing.
- **Named writing workspaces.** Leave these to Obsidian's Workspaces core plugin and Binders' view state.
- **A separate task manager.** Revision tasks stay checkboxes and scene links; no scheduler, assignments or notifications.
- **Daily automatic binder snapshots.** Keep automatic snapshots before recovery and Replace all; use explicit
  snapshots for other milestones.
- **A plot grid or a worldbuilding suite.** The outliner replaced the plot grid. The timeline stays about scenes;
  events that aren't notes, lifespans, sides, pins, minimaps and extra timeline views remain in Evra's scope.
