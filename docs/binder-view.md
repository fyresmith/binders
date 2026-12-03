# The binder view

The binder view is where you work on a binder as a whole. It is one view with four modes, four ways of seeing the
notes in a binder or in one of its folders:

- [Corkboard](corkboard.md): an index card for each note.
- [Outliner](outliner.md): a row for each note, with columns you pick.
- [Manuscript](manuscript.md): every note in order as one page you can write in.
- [Timeline](timeline.md): a card for each scene, in the order things happen in the story.

![The binder view as a corkboard](images/corkboard.png)

## Opening it

- Click a binder, or a folder inside one, in the file explorer. Ctrl-click (Cmd-click on macOS) or middle-click
  opens it in a new tab.
- From a note of the binder, run **Open binder** from the command palette, or right-click the note in the file
  explorer and choose **Show in binder**. The view opens with that note's card selected.

A binder opens the way you last left it: the same mode, filter and options. If the binder is already open in a tab,
that tab comes to the front.

## Switching modes

Click the button at the top left of the view, which names the mode you're in, and choose another. The commands
**Show corkboard**, **Show outliner**, **Show manuscript** and **Show timeline** do the same.

Each mode keeps its place when you look at another, and when you open a note and come back.

## The toolbar

From left to right:

| Part | What it does |
|---|---|
| The mode button | Switches between **Corkboard**, **Outliner**, **Manuscript** and **Timeline** |
| The breadcrumb | Inside a folder, shows the way back up to the binder. Click a name to go there |
| The word count | The words in the binder or folder shown. With a target, it reads "282 / 60,000 words" and a bar shows how far along you are. A tick on the bar is where the plan to the book's [deadline](progress.md#a-deadline) has it today; the [progress window](progress.md) says the day's share ("204 a day to 18 December"), and so does the count to a screen reader. Click it to open the [progress window](progress.md), where the target and the deadline are set (a Longform project has no deadline: there a click still sets the target) |
| **Undo** and **Redo** | Take back and make again the last change made by hand to the binder. Dimmed when there is nothing to do; the tooltip says what it would do. On a narrow pane **Redo** is in **More options** instead, and on a touch screen in a pane under about 300 px so is **Undo**. See [Undo and redo](undo.md) |
| **Arrange** | On the corkboard: lays the cards out in a grid or by label. See [Corkboard](corkboard.md#arrange-by-label). On the timeline: which way time runs, down or across. See [Timeline](timeline.md#time-down-or-across) |
| **Filter** | Shows only the notes that match conditions on any property, in all four modes ([Filters](filters.md)) |
| **New** | Opens a menu to make a new note or a new folder, and, with a templates folder, a note from a template and the template this folder's new notes start from (see [Templates](templates.md)). Where a note is all it could make (the manuscript and the timeline, and any mode in a Longform project, with no templates folder note), the button is **New note** and makes the note with one click |
| The focus button | Manuscript only, at the end of the toolbar: goes into [focus mode](focus-mode.md) |

On a phone the buttons show their icons alone.

## The synopsis of a binder or folder

Under the toolbar is the synopsis of the binder or folder you're looking at. Click it to write one. A folder's
synopsis also shows on its card on the corkboard.

## Folders

The view shows one folder at a time: the binder itself, or a folder inside it.

- On the corkboard a folder is one card. Double-click it (or tap its name) to go into it.
- In the outliner folders hold their notes as rows under them, and fold.
- In the manuscript a folder's name is a heading. Click the heading to open that folder.

The breadcrumb takes you back up. Cards dragged onto a name in the breadcrumb move out to that folder.

## Adding notes and folders

- **New** in the toolbar makes a **New note** or a **New folder**. With a card or row selected, the new one goes
  right after it; otherwise it goes last. In the manuscript and on the timeline, and in a Longform project (which
  has no folders), a note is all it could make, so the button says **New note** and makes one with a single click,
  no menu. Once your templates folder has a note, it is **New** again, with the template rows (see
  [Templates](templates.md)). On the timeline the note goes at the end of the binder order, with no story date, so
  it appears in the undated tray.
- Right-click empty space on the corkboard for the same two.
- **New scene here** in a binder folder's right-click menu in the file explorer adds one to that folder. As a
  command, it adds a note right after the note you have open, or where the binder view would put one.
- **New scene after this** in a note's right-click menu in the file explorer, and **New note after this** in the
  menu of a manuscript title, add one right after that note.

A new note shows with its name ready to type.

## The filter

**Filter** opens a popover of conditions: a property, an operator and values, as Obsidian's Bases does it, and the filter
can be saved with the binder. The button says how many conditions are on ("Filter (2)"), and a line under the toolbar says
what is shown. **Clear filter** (or **Show the whole binder**) shows everything again. All of it is in [Filters](filters.md).

The filter applies to all four modes. While it is on, the word count reads as the words shown out of all of them
("120 of 282 words").

## The More options menu

The three dots in the view's header open a menu with, after Obsidian's **Split right** and **Split down**:

- **Find in binder** and **Find and replace in binder**. See [Find and replace](find-and-replace.md).
- What the mode shows. On the corkboard and the timeline, a drawer, **Cards**: **Small**, **Medium** or **Large**,
  **Tint cards with their label color**, and on the corkboard **Number the cards**. On the outliner: **Show synopses**,
  **Columns**, **Expand all** and **Collapse all** (and, while it is sorted, **Binder order** and **Make this the binder
  order**). On the manuscript: **Show synopses**.
- **Undo** and **Redo** of the last change, each saying what it will take back. See [Undo and redo](undo.md).
- **Add revision task**. See [Revision tasks](revision-tasks.md).
- **Snapshots**, a drawer: **Take a snapshot** and **Show snapshots...** of the folder shown, and **Snapshots of notes
  that are gone...** when there are any. The first two are behind the **Snapshots** button (a clock) in the header too; a
  phone's header has no such button, so there they are here only. See [Snapshots](snapshots.md).
- **Export...**, which becomes a drawer, **Export**, with **Export...** and **Export again** once the binder has been
  exported. See [Export](export.md).
- **Show progress**, which opens the binder's [progress](progress.md): how it has grown, and when.
- **Show contents**, which opens the [contents](inspector.md#the-contents) in the sidebar.
- **Binder settings...**: the [binder's settings](binder-settings.md).
- **Open binder note**, or **Open folder note** inside a folder. This is how you reach the note that holds a
  binder's or folder's own data while it is hidden in the file explorer.

The four modes and **Arrange** are not here: they are the buttons at the left and right of the toolbar, on every screen.
A phone 320 px wide has both.

## Limits

- A binder can't be inside another binder. A binder note inside a binder is treated as an ordinary note.
- A binder made by a newer version of Binders opens read only. See [Troubleshooting](troubleshooting.md).

Next: [Corkboard](corkboard.md)
