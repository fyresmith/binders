# Import a manuscript

Makes a new binder in your vault from a Word, OpenDocument or rich text file, a long Markdown note or a text file. Binders finds where each chapter starts,
and makes a note of each (a folder, if the chapter has scenes). The note or file itself is only read: nothing in it
is changed.

For a Scrivener project, see [Import from Scrivener](import-scrivener.md).

**Other programs come in through one of these.** Choose a `.docx`, `.odt`, `.rtf`, `.md` or `.txt` from the program
you wrote in. LibreOffice's own `.odt` (and its templates, `.ott`, and flat files, `.fodt`) and rich text from Word,
LibreOffice, TextEdit or Scrivener's "Compile" are read as they are. For Google Docs, use File, Download, Microsoft Word
or OpenDocument; for Pages, File, Export To, Word. Native Pages files aren't read: export one of these first. Scrivener
projects have their own [import](import-scrivener.md).

## Importing

There are three ways in.

- **A file.** Open the command palette and run **Import a manuscript...**, then **Choose a file...** and pick a
  `.docx`, `.odt`, `.ott`, `.fodt`, `.rtf`, `.md`, `.markdown` or `.txt` file. This works on a phone and a tablet too.
- **A Word, OpenDocument or rich text file already in your vault.** Right-click it in the file explorer and choose
  **Import as a binder...**. (Obsidian shows these files in the explorer only with **Detect all file extensions** on, in
  its Files and links settings. On a phone, run **Import a manuscript...** and **Choose from this vault...**, which lists
  them too.)
- **A note in your vault.** Right-click a note that isn't in a binder, in the file explorer, and choose **Make a
  binder from this note...**. Or run **Import a manuscript...** and choose **Choose from this vault...**, which lists the notes outside binders and
  the Word, OpenDocument and rich text files.

A zipped Scrivener backup chosen in the first dialog goes on to the [Scrivener import](import-scrivener.md).

The second dialog shows the binder as it will be. On the left:

- **Name**: the new binder's. It starts as the book's title, if the text has one: in a Word, OpenDocument or rich text
  file, its first paragraph in the Title style (up to 80 characters; a longer line keeps the file's name), in a Markdown
  note, a single `#` heading at the very top. Else it is the file's name. A name that is taken is refused as you type it.
- **Create in**: the folder to make it in.
- **Chapters start at**: how Binders found the chapters, with how many each way finds. A way that finds nothing
  can't be chosen.
- One row for each **level of heading** the text has, when chapters start at headings: **Heading 2 (42)** is
  a **Part**, a **Chapter**, a **Scene**, or **Keep in the text**.
- **Scene breaks**: **Start a new note** at each, or **Keep in the text**. Only there if the text has any.
- **Name scenes**: **By their first words** (about forty characters), or **Scene 1, Scene 2**.
- **Things to look at**: what import had to change or couldn't carry. Click one to see its note.

On the right is the binder's list. Click a note to read it as it will be. On a phone the choices come first, with
**Preview** for the list.

Nothing is made until you choose **Import**. Closing the dialog before that leaves the vault as it was.

## Putting the list right by hand

Binders' guess is not always yours. In the list on the right, each row has a menu: the button at its end (always there on a
phone, where a long press works too), a right click, or the menu key with the row focused.

- **Join with the one before**: the row goes into the note or scene before it. Its heading, if it had one, is a line
  of that text.
- **Make this a chapter**, **a scene** or **a part**.
- **Rename...**: a name of your own. A note renamed from a heading starts with that heading as a line; for a folder, it is the
  first line of its first note. Nothing is lost by a new name.

And in a note's text, each paragraph after the first has **Start a note here**, which cuts the text there.

What you do is kept when you change anything on the left (where chapters start, scene breaks, scene names). It is
only kept for as long as the dialog is open, and only changes where the text is cut: no word is dropped or repeated by it.

## How chapters are found

Binders tries these in order, and uses the first that finds two or more chapters. You can choose another.

1. **Headings.** Markdown headings (`# Chapter one`). The shallowest level that occurs twice or more is the chapters.
   If every one of them starts with Part, Book or Act, and a deeper level exists, they are the parts, and the next
   level down is the chapters. A level under the chapters is **scenes** if half the chapters have one, else its
   headings stay in the text. A single `#` heading at the very top, above the rest, is the book's title and no
   chapter. Headings inside code, math and comments are not headings.
2. **Lines like "Chapter 12".** A short line, with no full stop, that reads as a title: "Chapter 3", "CHAPTER THREE",
   "Chapter 3: The storm", "Prologue", "Epilogue". A number alone on its line is one only if it is centered or comes
   after a page break (a form feed, in a text file). A typed list of contents isn't taken for chapters.
3. **Page breaks.** A short centered, bold, capital or larger line after a page break (in a text file, a form feed).

In a Word, OpenDocument or rich text file, a line set larger than the book's text (a fifth larger, and at least 2
points) counts as bold does: it is a sign of a chapter's title, beside a page break or words like "Chapter 12", and never
starts a chapter by itself.

If there are none, the whole text comes in as **one note**, and the dialog says so. Binders never cuts by length:
split it where you like with **Split scene at cursor**.

**Scene breaks** are a line of its own that is only a mark (`***`, `* * *`, `---`, `#`, `~`, `§`, `xxx`), or, when
most of the text has single blank lines between paragraphs, the few places with two or more.

If most of what was found is very short, the dialog adds "These may not be chapters. Look at the list." Look at the
list before importing.

## What is made

- **A chapter with one scene** is a note at the top of the binder. So that notes side by side there are not read as
  the scenes of one chapter, the binder's [Book details](book-details.md) say **Notes outside a folder: A chapter of
  its own each**, and the note itself is only its text. **With more**, it is a folder of notes.
- **Parts** are folders holding their chapters.
- **Everything before the first chapter** goes in a **Front matter** folder: a title page, and a note each for
  a Dedication, an Epigraph and the like, if they have a heading of that name.
- The binder's own note says which rule the folders follow (chapters and scenes; parts and chapters; and so on), so
  an export doesn't have to guess.
- **Names.** A chapter is named by its heading. "Chapter 12: The storm" is named "Chapter 12 - The storm", which
  export strips the number from. A heading in capitals is put in title case. A heading that can't be a file's name
  (it has a `?` or a `:`) is named without the characters, and a chapter note then starts with the heading as it
  was, as a `#` line. For a chapter or part that becomes a folder, that heading starts its first scene instead.
  The dialog lists changed headings among the things to look at.
- **A file from outside the vault** is kept as it was in **Research/Originals** (a `.md` file gets `.original` added
  to its name, so it isn't a second copy of the writing in the binder), and nothing in **Research** is exported. A
  note of this vault is not copied: the binder's note links to it.

## A Word file

Binders reads a `.docx` itself, on any device, with nothing sent anywhere, and finds the chapters the same ways as
for any text.

- **Headings.** A paragraph is a heading by its style's built-in name (`Heading 1`, even in a Word that calls it
  something else in your language) or by its outline level. A `Title` or `Subtitle` is the book's title, not a chapter. The Title style is read by its built-in name (`Title`, which Word and LibreOffice write in English whatever the program's language), not its id. The first Title paragraph with words in it is the one that names the binder. (Not yet checked against a real German Word file: docs/dev/import.md lists the files the maintainer needs.)
- **Page breaks, centered and bold lines.** A file written with no heading styles, with **CHAPTER TWELVE** centered
  and bold after page breaks, is read by those. So is a file that has `Chapter 12` lines in plain style.
- **Scene breaks.** A paragraph in a `Scene Break` style, a line of `***` or `#`, or an empty paragraph where they are
  rare.
- **A table of contents** (Word's, or a typed list) is not taken for chapters: it stays in the front matter.
- **A first-line indent** set by a style is layout and is dropped. A tab you typed at the start of a paragraph is kept
  if **Start a paragraph with a tab** is on, and dropped, with a line in the things to look at, if it is off. A file
  Binders exported comes back with its tab paragraphs.

What comes across: every word, in order; paragraphs; italics, bold and struck-through text; web links; footnotes
(in place, as `^[...]`); bulleted and numbered lists; quotations; PNG and JPEG pictures. Three things have a choice in the
dialog, each shown only when the file has any:

- **Tracked changes: Accept all / Reject all.** Accepted to start with, and counted: "This file has 214 tracked changes. They
  are brought in as accepted." **Reject all** brings the file back as it was before them. It is all or none: to take some, do
  that in Word first. Choosing again lets go of what you put right by hand in the list.
- **Comments**, on to start with: each comment in the margin is an Obsidian comment, `%%Ann: Check this.%%`, at the end of
  the words it is on. Obsidian hides it in reading view. Off, they are left out, and said. A comment on a heading isn't
  brought in, since a heading is a name.
- **Underlined text: Leave plain / Make italic**, when the file has underlining and italics both. A file with underlining and
  no italics at all reads its underlining as italics, the manuscript way (and how Binders' Courier style writes them),
  and says so.

A heading the file numbers by itself ("Chapter 1" from a list), with no text of its own, starts a chapter all the same: it
is named "Chapter 1", "Chapter 2" by its place, and said.

**Pictures.** A PNG or JPEG is kept as a file in **Research/Attachments**, byte for byte, and embedded in the note where it
stood. Pictures of another kind are counted and said, and not brought in.

What doesn't come across, each said in the things to look at:

- **Hidden text** (Word's Hidden, under Font) isn't brought in, and the number of places is said. A paragraph that was
  all hidden isn't an empty line either. The original file, kept in **Research/Originals**, still has it.
- **Tables** come in as their text, cell after cell, with a sentence saying so: their layout isn't kept. (A Markdown table
  would be neater to read but a table's cells can hold several paragraphs, and a chapter may start inside one.)
- **Text boxes** come in once, where the box is.
- **Headers and footers, fonts, sizes, colors, alignment, line spacing** and page layout aren't brought in.
  The Word file itself is kept in **Research/Originals**.
- **Endnotes** come in as footnotes.

A file from older Word (`.doc`) or one locked with a password is refused, in words: save it as `.docx` with no
password, and choose that.

## An OpenDocument or rich text file

Binders reads these itself too, on any device, and treats them as it treats a Word file: the same choices in the dialog
(**Tracked changes**, **Comments**, **Underlined text**, each only when the file has any), the same things to look at,
and the original kept in **Research/Originals**.

- **OpenDocument** (`.odt`, `.ott`, `.fodt`; LibreOffice's, and the format of Collabora and Calligra). Chapters are found
  by Heading styles, or by an outline level a style of your own has. Footnotes and endnotes, comments, tracked changes
  (insertions and deletions, Accept all or Reject all), lists, quotations, links, PNG and JPEG pictures come across;
  hidden text, charts and other objects, and pictures of other kinds are said and left out. A heading the outline
  numbers ("Chapter 1" written by LibreOffice, not typed) is named by its place if it has no words of its own; its
  number is never words of the text. A **master document** (`.odm`) holds its chapters as other files and is refused:
  in LibreOffice, choose File, Export, and save it as one `.odt`.
- **Rich text** (`.rtf`). From Word or LibreOffice, chapters are found by their Heading styles, as in a Word file, with
  footnotes, comments, tracked changes, lists, links and PNG and JPEG pictures. TextEdit writes no styles: its chapters
  are found by their lines ("Chapter One", centered, bold or larger) and its scene breaks by their marks. A file
  TextEdit saved with pictures is an **`.rtfd`**, a folder, which can't be chosen: in TextEdit, choose File, Duplicate,
  then save the copy as Rich Text Document (which leaves the pictures out) or as Word 2007 Document, and choose that.
  A rich text file can be up to 32 MB.

## The text

Every word comes across, in order, and nothing is added. The heading a chapter is named from is its name and not in
the text; a mark between scenes that becomes a new note is not in it either.

- **Markdown** is cut where the chapters are, keeping its text apart from those headings and scene-break marks,
  with encoding and line endings normalised as below. Italics, bold, links, footnotes, tabs at the start of a
  paragraph, comments and code are as written.
  The note's properties (the block at its top) aren't brought in, and the dialog says so.
- **Plain text** is made into Markdown that reads as it did: a blank line between paragraphs; a paragraph that was
  hard-wrapped at about seventy characters is joined into one line; characters Markdown would take for markup
  (`*`, `_`, `[`, a `#` at a line's start) get a backslash, which Obsidian hides. A paragraph that began with a tab
  keeps it if **Start a paragraph with a tab** is on in settings, and loses it, said, if it is off.
- **Encoding.** UTF-8 and UTF-16 with a byte-order mark are read; a file that isn't UTF-8 and has no UTF-16 mark is
  read as Windows-1252, and the dialog says so. The mark is removed and line endings become ordinary newlines.
- **Footnotes and links written out at the foot** of a long note go to the notes that mark them: each is written at the foot of every note that has its mark (one that nothing marks stays where it was), so a footnote in chapter two is still a footnote there. A link to a heading of the old text (`[[#Chapter 1]]`) no longer finds one.

## When something is wrong

- **A file that can't be read** is said in the first dialog: an unsupported or empty file, a damaged or locked Word
  or OpenDocument file, a master document, a TextEdit `.rtfd`, or one over the limits below. Older Word (`.doc`) and
  native Pages files need exporting first.
- **A note that changed** after it was read: import says so and stops. Choose it again.
- **Cancel, or a write that fails** partway: the notes already made stay as plain notes, and the message says
  where. The folder is not a binder, because the binder's own note is written last. Nothing is deleted for you.

## Limits

- Word (`.docx`), OpenDocument (`.odt`, `.ott`, `.fodt`), rich text (`.rtf`), Markdown and plain text only. A file can
  be up to 64 MB (a rich text file 32 MB), and a Word or OpenDocument file up to 256 MB unpacked, with 64 MB for its
  text and 500,000 paragraphs.
- Import always makes a new binder. It never writes into a folder that exists, never changes the note or file it was
  made from, and importing twice makes two. There is no undo for a whole import: delete the folder.
- Setext headings (a line underlined with `===`), centered text in HTML, and chapters found by what a chapter
  contains rather than how it starts aren't read.

Next: [Import from Scrivener](import-scrivener.md) · [Splitting and merging](splitting-and-merging.md)
