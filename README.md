# The Writing Desk

A private drafting desk for a family of writers. It's a sibling to [the Lamp Room](https://annemarienarrates.github.io/lamp-room/).

Open the app at **https://annemarienarrates.github.io/writing-desk/**. It only works in Google Chrome.

This repository holds only the app. Your books never come here. They live as plain files in a library folder you choose on your own computer.

## Phase 1
- **Bookshelf:** books grouped by series, filtered by pen name or writer, with optional covers.
- **Start or import a book:** start fresh, or import a Word .docx. Chapters split at headings, and scenes split at scene breaks. Story bible and codex files go on the reference shelf.
- **Binder:** chapters hold scenes. Drag to reorder, and move between chapters.
- **Editor:** a book page or a plain page, in any Lamp Room theme. It autosaves.
- **Side panel:** the chapter's beats, the list of love scenes still to write (`[xx — scene]` markers), the read-only reference shelf, and the book's details.
- **History:** a rolling list of earlier versions of each scene. Any version can be restored.
- **Sealed versions:** a seal is a copy of a chapter or the whole book that nothing changes. Each file has a fingerprint you can check, and you can start a new draft from a seal.
- **Safe editing with Claude:** when a scene file changes outside the Desk, the page picks up the new version. If you also have unsaved changes, you choose which version to keep, and the other goes into History.
- **Lamp Room link:** a new book can also become a writing project in the Lamp Room, for its writer. Lamp Room writing projects can be opened here (the ✒ icon on their thumbnail), bringing their details and cover. The Desk only ever writes a writing project's title, series, pen name and cover; it never touches audio projects, hours or dates. Stages change only when you finish or reopen one in the Forge tabs.
- **Series Forge tabs:** Setup, Outline, Draft, Revise, Edit, Format, Publish and Market sit above the page. Each tab has a prompt to paste into the series' Claude Project, a suggested checklist, gates to approve, and a handoff to the next stage. Finishing a stage ticks the matching author stage in the Lamp Room's planner, and stages ticked there show up here.
- **Dictation:** Chrome's speech-to-text types into the page. Speak punctuation ("comma", "period", "new paragraph", "scene break") and say "stop dictating" to stop.
- **Style check:** runs on this computer, with no AI and no internet, on a scene, a chapter or the whole book. It looks for AI tells (in narration only), overused words, echoes, repeated phrases, sentences that start the same way, pacing and readability by chapter, long paragraphs and sentences, dialogue tags (fancy tags, non-speech tags, adverbs on tags), em-dashes, "not X but Y", passive voice and filter words, plus the genre pack's budgets. "Show" lights up the spot on the page.
- **People & places:** names are suggested from the bible on the reference shelf and from the manuscript, and one click keeps them; there are no codex entries to write. A chapter-by-chapter grid shows who turns up where, and who has gone missing. The side panel's Cast tab shows who's in the open scene.
- **Genre packs:** master packs for Harem LitRPG, Reverse Harem Romance, Space Opera and Dark Fantasy live in the library's `Genre Packs` folder. Each has its own checker extras (tells, budgets, ignored lines). A book's genre decides which pack the checker uses.
- **Stats above the stages:** the book's words (and its target), words written this month, the writer's month against their monthly goal, words per month, the average book speed of finished books, and the writing pace. Words count when they land in the files, from the Desk or from Claude; imported text isn't counted as written.
- **Sprints:** a timer that counts the words added. At the end you can make the result your writing pace (shared with the Lamp Room) or add the time to today's Lamp Room log.
- **Timeline:** a day and time for every scene, filled in from time words in the text ("the next morning", "three days later", weekdays). It flags days that go backwards, jumps that don't match the text, and weekdays that don't match the dates.
- **Continuity:** eye colour, hair colour and ages that disagree between chapters and the bible (in People & places).
- **Series page** (click a series label on the shelf): every book in the series with its stage, words and dates; series totals and book speed; who appears in which book; continuity across the books (eyes and hair must match, ages may only go up); story time across the books. **Start Book N** carries the pen name, genre, cast list and reference shelf into the next book.
- **📖 Book Build:** front and back matter (title page, copyright, content note, free bonus, review ask, next-book teaser, newsletter, links, afterword, Also By, About the Author, acknowledgments), with the pen-name pages filled in from each pen name's profile in Settings. It makes an EPUB 3 in two looks, **Steel** (clean) and **Filigree** (decorative, with drop caps and ornaments), and a plain Word .docx for Draft2Digital's formatter. Files are saved in the book's `Exports` folder. The EPUBs pass epubcheck.
- **🏷 Publishing kit:** every field the store forms ask for (title and subtitle, blurb, 7 keywords, 3 categories, A+ copy, short blurb, BISAC codes, launch details and prices, AI disclosure, audiobook copy, tagline, hooks, ad copy, cover prompts), kept with the book. It has character counters where KDP has limits and a Copy button on every field. Paste Claude's Stage 18 kit and the fields fill themselves. It saves as Markdown to Exports and to the reference shelf.
- **Advance reader copies:** each reader gets their own watermarked EPUB, with their name on the title page and after every chapter; the list tracks who has reviewed.
- **🎙 Voices, for narration:** who speaks each line, guessed without AI from dialogue tags, "he/she said" (matched to the last man or woman named), action beats and back-and-forth; System lines in brackets go to the System voice. You review only the lines it isn't sure of. Duet (blue, pink, yellow) or full cast (a colour each), with a reader for each voice. Out come a manuscript .docx highlighted the way the Lamp Room reads parts, character scripts in the Lamp Room's cue layout (NAME, tone, line, and the line before it), or a new audio project sent straight into the Lamp Room with parts, readers and character scripts loaded. An audio project already in the Lamp Room is never overwritten: updates go through its own Update manuscript.
- **Backup:** saves the whole library as one .zip.

## Built like the Lamp Room
- Plain HTML, CSS and JavaScript, served by GitHub Pages. There's no server and no build step.
- Chrome's folder access (the File System Access API) reads and writes the library folder directly.
- The Lamp Room's themes are shared, not copied: `index.html` loads `../lamp-room/css/app.css` and `../lamp-room/js/themefx.js`.
  **Whenever the Lamp Room's CSS changes, open the Desk and look it over** (shelf, book screen, a Forge stage, Settings), in a light and a dark theme.
- `?test` runs on browser-private storage with a made-up book. `?test&fresh` wipes that storage first.

## Where the code lives
- `js/store.js` (the library folder), `js/lamp.js` (the Lamp Room link) and one file per tool: `import`, `editor`, `forge`, `dictate`, `checks`, `cast`, `build`, `kit`, `voices`, `help`.
- `js/desk/` holds the screens, one file each, loaded in order by `index.html` (they share one scope, so order matters and `main.js` goes last): `core` (helpers, dialogs, saving the open scene, routing), `start`, `shelf`, `desk` (the book screen), `forge`, `tools` (Check, Timeline), `series`, `publish` (Build, Kit), `voices`, `cast`, `safety` (help page, History, Seals, genre packs), `settings`, `main`.

## Publishing an update
Run `python3 tools/bump.py` before each push. It stamps every `?v=` in `index.html` and `version.json` with the same time, so browsers fetch the new files, and anyone with the Desk already open sees **✦ New version · Reload**.

## Store rules
The Format, Publish and Market guides (`js/forge.js`) and the Kit's limits (`js/kit.js`) were last checked against KDP and Draft2Digital on `Forge.RULES_CHECKED`. After a year the Desk asks the writer to check again. When you update them, change that date.

## Tests
`tests/` runs the Desk in a real Chrome against the `?test` library (made-up books only).
- Needs Python 3, `pip install playwright`, Google Chrome, and the `lamp-room` repo cloned next to this one. `run_all.py` serves the parent folder on port 8800 itself; for the guide scripts, run `python3 -m http.server 8800` in the parent folder first.
- `python3 tests/run_all.py` runs everything (about four minutes); `python3 tests/run_all.py t9 t14` runs a few.
- What they cover: t1–t4 shelf, editor, seals · t7 Lamp Room writing projects · t8 Forge · t9 Check · t10 publishing guides · t11 stats · t12 shelf layout · t13 series · t14 Build and EPUB · t15 Kit · t16–t17 Voices to the Lamp Room · th help · tw renaming a writer · t18 the November cleanup (slim header, focus, find and replace, ignoring a finding, scene status and beats, Trash restore, lighter guidance, Continue) · t19 the Lamp Room keeping a stage or pace the Desk just wrote · t20 pasting italics and bold (Markdown, Google Docs, Word) and fixing old literal stars.
- `tests/guide_shots.py` retakes the guide's screenshots and `tests/guide_pdf.py` prints the four PDFs. Run them after any change to the screens.

## Library layout
See `NOTES FOR CLAUDE.md`, which the Desk writes into every library.

## Help and the printed guides

- **?** in the top bar opens the guide inside the Desk (it works before a library is chosen, too). The words live in `js/help.js`, written with Mac keys; Windows computers see Ctrl and File Explorer instead.
- The PDFs in `guide/` are printed from `guide/src`: `guide.html` (the full guide) and `quick.html` (the one-page quick start). Add `?pc` for the Windows edition. They use the same `js/help.js`, so the page and the PDF never disagree.
- To reprint after a change: with the test server running (see Tests), run `python3 tests/guide_shots.py` then `python3 tests/guide_pdf.py`. By hand: open each page in Chrome and print to PDF at Letter size with margins **None** and **Background graphics** on. Screenshots in `guide/img` come from the `?test` library, so no real book appears.
