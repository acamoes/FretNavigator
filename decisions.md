# Decisions

Architecture Decision Records for FretNavigator — the **why** behind non-obvious
choices. Code shows *what*, git shows *when*; this file captures *why*.

**Format.** Append-only. Each entry: title, date, status, context, decision,
consequences. When a decision changes, add a **new** entry that *supersedes* the
old one — don't rewrite history. Keep entries short.

---

## 1. Chord model & schema migrations
**2026-07-11 · Accepted**

**Context.** A fretboard first held a single chord (`chordId: string`), then a
progression of ids (`chords: string[]`), then chords with an optional voicing
(`chords: ChordEntry[]` where `ChordEntry = { id, keep? }`). Persisted data lives
in `localStorage`, and dev-time HMR can leave in-memory state in an old shape
mid-change.

**Decision.** Keep two independent safety nets in the Zustand `persist` config
(`src/store/useStore.ts`): `migrate(persisted, version)` handles version bumps
(`SCHEMA_VERSION` 1→3 in `src/types.ts`), and `merge()` runs on **every**
rehydration, re-normalizing `chords` via `normalizeChords` (`src/store/factories.ts`).

**Consequences.** Old saves upgrade on version mismatch; data saved mid-migration
(or at a matching version but wrong shape) self-heals on the next load. When the
`Fretboard`/`ChordEntry` shape changes: bump `SCHEMA_VERSION`, extend `migrate`,
and keep `normalizeChords` tolerant.

## 2. Multi-chord progression rendering
**2026-07-11 · Accepted**

**Context.** Users want to see a whole progression on one fretboard, including
shared notes (common tones / voice leading).

**Decision.** Overlay all chords at once, colored by list position (`chordColor`
in `src/store/colorPresets.ts`). A note in several chords renders as a **pie
split** (`piePaths` in `FretboardDiagram.tsx`); each chord's root is emphasized.
Clicking a chip isolates one chord.

**Consequences.** Colors are stable by position, so isolating a chord doesn't
recolor the others. All display logic stays in `buildFretboardModel`.

## 3. Voicing (`keep`) and refine are transient local state
**2026-07-11 · Accepted**

**Context.** "Select notes to keep" narrows a chord to a chosen voicing; focus/
isolate dims the rest. Neither is really board *data* — they're view actions.

**Decision.** `focusedChordIndex`, `refiningChordIndex`, and the draft keep-set
live as **local `useState` in `FretboardCard`**, threaded to the pure layer via
`BuildOptions` (`focusedChordIndex`, `refine`). Only the committed `keep` array
is persisted on the `ChordEntry`.

**Consequences.** The data model stays clean, the report is unaffected by
transient focus, and `buildFretboardModel` remains pure and shared.

## 4. Interval root falls back to the first pinned note
**2026-07-11 · Accepted**

**Context.** Users expect "click a note, then press Intervals" to root the
intervals on that note, not to require the Root dropdown.

**Decision.** `effectiveRootNote(fb)` returns the Root dropdown value, or — if
unset — the first pinned note's pitch class (`src/components/fretboardLayout.ts`).

## 5. Single pure render pipeline
**2026-07-11 · Accepted**

**Context.** The interactive card and the read-only report must render
identically.

**Decision.** Both render via `buildFretboardModel` (pure) → `FretboardDiagram`
(SVG). Each cell gets one highlight by layer priority
`manual > chord > key > interval > plain` (`computeHighlight`). No display logic
lives in the components.

## 6. Report scaling & print output
**2026-07-11 · Accepted**

**Context.** In the report, wide fretboards overflowed (horizontal scrollbar,
clipped in print), the browser added its own header/footer (title, date, URL),
and only ~2 fretboards fit per page.

**Decision.** The SVG's `minWidth` applies only in the interactive card; the
report lets it scale to fit. In `@media print`: `@page { margin: 0 }` suppresses
the browser chrome (Chrome/Edge), content margins are restored via
`.report__sheet` padding, and the diagram height is capped (~42mm) so four
fretboards fit per A4 page. Refs: `FretboardDiagram.tsx`, `src/index.css`.

**Consequences.** Firefox ignores `@page { margin: 0 }` for chrome suppression —
there it's a manual toggle in the print dialog. The 42mm cap may need tuning.

## 7. GitHub Pages deployment
**2026-07-11 · Accepted**

**Context.** Pages serves a project site under `/<repo>/`.

**Decision.** `base: '/FretNavigator/'` only for production builds (dev stays
`/`) in `vite.config.ts`. Public assets are referenced via
`import.meta.env.BASE_URL` (code) or `%BASE_URL%` (`index.html`) so they resolve
under the sub-path. `.github/workflows/deploy.yml` builds + tests + deploys on
push to `main`, with `actions/configure-pages` (`enablement: true`).

**Consequences.** Root-absolute asset paths (`/logo.png`) break on Pages — always
go through `BASE_URL`.

## 8. Resilience: error boundary + defensive parsers
**2026-07-11 · Accepted**

**Context.** A single malformed persisted entry (e.g. a legacy string chord) once
white-screened the whole app via `parseChordId(undefined)`.

**Decision.** Wrap the app in `ErrorBoundary` (`src/main.tsx`), and guard
`parseChordId`/`parseKeyId` against non-string input.

## 9. No router
**2026-07-11 · Accepted**

**Context.** Single-user, client-only app with three screens.

**Decision.** `App.tsx` holds a `view` state union (`dashboard | board | report`)
and swaps components; no routing library.

## 10. Report pagination: explicit page groups + flex fill (supersedes #6's diagram cap)
**2026-07-11 · Accepted**

**Context.** Entry #6's fixed `~42mm` diagram height was a guess: with 4
fretboards on a page it left height unused, and with fewer it didn't grow to
fill the extra space — no CSS rule knew *how many* fretboards shared a page,
because they rendered as one continuous `.map()` with pagination left to the
browser's automatic page-break logic.

**Decision.** Pre-chunk `board.fretboards` into groups of at most 4 in JS
(`chunk()` in `ReportView.tsx`) — the only reliable way to cap "4 per page"
precisely. Each group renders inside a `.report__page` div. In `@media print`,
declare `@page { size: A4; margin: 0 }` (size is new — needed as a fixed
reference) and give `.report__page` a matching fixed height (297mm) with
`display: flex; flex-direction: column`. Inside: the header (page 1 only) is
`flex: 0 0 auto`; `.report__page-fretboards` is `flex: 1 1 auto` and claims
whatever height is left; each `.report__fretboard` inside it is `flex: 1 1 0`,
so the page's remaining height divides evenly by however many fretboards
actually share that page. The diagram's `<svg>` is simply `width: 100%; height:
100%` — `preserveAspectRatio="xMidYMid meet"` (already set in
`FretboardDiagram.tsx`) contains the viewBox within that box, so it scales to
fill the flex-allocated cell with no extra math. Refs: `ReportView.tsx`,
`src/index.css` (`@media print`).

**Consequences.** Vertical padding (12mm) moved from `.report__sheet` to
`.report__page`: a block that fragments across printed pages only gets its own
padding-top before the first fragment and padding-bottom after the last, so
middle pages of one continuous `.report__sheet` would otherwise render with no
vertical margin — each `.report__page` now carries its own. Horizontal padding
(14mm) stays on `.report__sheet` (unaffected by fragmentation). The `size: A4`
assumption means a printer fed US Letter will get browser-rescaled margins
(layout stays correct, spacing shifts slightly) rather than an exact fit.

## 11. Report fretboards: full width, not flex-filled (supersedes #10's equal division)
**2026-07-11 · Accepted**

**Context.** Entry #10 divided each page's height equally among its fretboards
(`flex: 1 1 0`) and stretched each SVG to `height: 100%`, assuming fewer
fretboards per page would render bigger. Two problems in practice: (a) the
fretboard is a wide/short shape (viewBox ≈ 862×224 ≈ **3.85:1**), so at full
page width its height maxes at ~47mm — extra vertical space can't make it taller,
only adds letterbox whitespace, so "3 per page bigger than 4" never happened;
(b) fretboards carrying a chord row (or on the header page) got a shorter
diagram cell, and `preserveAspectRatio="xMidYMid meet"` then fit them by height
→ they rendered visibly **narrower** than the rest.

**Decision.** In portrait, render every report fretboard at **full page width,
natural height** (`.report__fb-diagram .fretboard-svg { width: 100%; height:
auto }` — the same rule the on-screen report uses) and give
`.report__fretboard` its natural height (`flex: 0 0 auto`, not `flex: 1 1 0`).
The page keeps its fixed A4 height and distributes the leftover vertical space
with `justify-content: space-evenly` on `.report__page-fretboards`. Refs:
`src/index.css` (`@media print`).

**Consequences.** Every fretboard is identical width regardless of chords or the
header (bug fixed), and as large as portrait allows. "Fewer per page" no longer
means "bigger" — it means more even spacing (a fixed geometric limit, accepted
by the user; landscape would be the only way to genuinely enlarge them). Edge
case: four chord-heavy fretboards on the header page can slightly overflow
(~13mm); if it bites, add a uniform `max-height` (~44mm) safety cap on the SVG.

## 12. Strumming pattern: board-level, optional field, shared pure SVG
**2026-07-12 · Accepted**

**Context.** Users want to record a song's strumming pattern (↓/↑, accent, bass
note, mute) and print it like a standard strum chart. Confirmed scope: one 4/4
bar of eighth notes (8 slots), one pattern per song, palette-brush input.

**Decision.** Model a slot as `{ hit: 'down'|'up'|'bass'|'mute'|null; accent? }`
— `hit`s are mutually exclusive glyph types (bass/mute are their own strokes,
not direction modifiers), `accent` is the only modifier. `StrummingPattern`
(8 `StrumSlot`s) lives on **`Board`** (`board.strumming?`), edited in
`BoardView`'s header via `StrummingEditor` (a palette + interactive diagram) and
shown once atop the report. Rendering is a shared pure component
`StrummingDiagram` (SVG), interactive when given `onSlotClick` — mirroring
`FretboardDiagram`/`onCellClick`.

**Consequences.** The field is **optional and needs no schema bump**: absence =
no pattern, `merge()` spreads it through on rehydration, `ioBoard` serializes the
whole board, and `cloneBoard` deep-copies it — all without a migration. Not
representable in v1 (deferred to `todo.md`): muted up/down-strokes, sixteenths
(16 slots), and multi-bar patterns.

## 13. Heterogeneous sections + tab (tablature) sections
**2026-07-12 · Accepted**

**Context.** Solos are better shown as tablature (fret numbers over time) than as
fretboard dots. Users want a tab freely ordered among fretboards (e.g. Rhythm →
Solo(tab) → Rhythm).

**Decision.** `Board.fretboards: Fretboard[]` became `Board.sections: Section[]`
where `Section = Fretboard | TabSection`, each tagged with `kind`
(`'fretboard'`/`'tab'`). A `TabSection` is one bar-agnostic sequence of
`TabColumn { frets: (number|null)[]; bar? }` (fret per string; `bar` = barline
before the column). Rendering is the shared pure `TabDiagram` (HTML/CSS, not SVG
— easier number alignment + focusable cells), interactive via `onCellClick`;
`TabCard` adds keyboard entry (digits with two-digit combine ≤24, arrows, space,
`|`) plus fretboard-click input (reusing `FretboardDiagram`). Store: generic
section ops (delete/duplicate/move by id) work for any kind; `mapFretboard`/
`mapTab` narrow by kind; `addTab` + `updateTab` added. Migration: `SCHEMA_VERSION`
→ 4, but the real work is in `merge()` + `normalizeSections()` (reads legacy
`fretboards` or `sections` on every load, self-healing).

**Consequences (report pagination — revisits #10/#11).** Fretboard pages assumed
uniform heights (fixed A4 page, 4 per page). Tabs have variable height, so the
report now builds ordered **blocks**: runs of ≤4 fretboards render as the tuned
fixed-height pages; each tab flows at natural height. Every block after the first
gets `break-before: page` (`.report__block--break`), so tabs get their own
page(s) — order is preserved and the fretboard layout is untouched, at the cost
of a tab never sharing a page with a fretboard (accepted; "hybrid" option B).
Deferred to `todo.md`: techniques (h/p//b) and rhythm/duration.

## 14. Tab column annotations + hammer-on/pull-off slurs
**2026-08-12 · Accepted**

**Context.** Two gaps when writing a solo: you couldn't name the chord over a
moment in the tab ("A", "C#m7"), and there was no way to mark a hammer-on or
pull-off — the first of the techniques deferred by #13.

**Decision.** Two optional fields on `TabColumn`, so **no schema bump** (absence =
no data, exactly like `bar` and `Board.strumming` in #12): `annotation?: string`
and `slurs?: number[]` (string indices tied to the **next** column). Both are
rendered by the shared `TabDiagram`, so the report inherits them for free.

- *Slur direction is derived, not stored.* Next fret higher = hammer-on, lower =
  pull-off. There is nothing to keep in sync, editing is one toggle, and both
  `h` and `p` are accepted as the shortcut. Only the arc is drawn (no `h`/`p`
  letters), which is what the reference notation looks like.
- *Annotations overflow right instead of widening the cell.* `SIZES` in
  `TabDiagram` is the single source of truth for the wrapping maths, and its cell
  width is constrained by the two-digit-fret rule. A wide chord name would break
  both, so the label is absolutely positioned at its column and allowed to run
  over the following ones — how printed tab does it anyway.
- *The arc is CSS, not SVG* (`border-top` + elliptical `border-radius`), staying
  with #13's HTML/CSS tab. `width: 100%` of a `.tab-cell` **is** the centre-to-
  centre distance, so it aligns without new geometry. Its height/offset are two
  more `SIZES` entries (`slurH`, `slurGap`) rather than hard-coded CSS.

**Consequences.** Anything the normalizers don't know about is dropped on every
rehydration, so both fields had to be added to `normalizeTabColumns` **and**
`cloneTabSection`. A slur is drawn only when its partner column is in the same
system — across a line break the arc is dropped rather than pointed at nothing.
Deleting a column clears the previous column's slurs, and changing to a tuning
with fewer strings filters orphaned indices. The annotation row shows always in
the editor (it's the click target) but only when non-empty in print, so
unannotated tabs keep their current PDF density.

## 15. Board-level key + diatonic degree table
**2026-08-12 · Accepted**

**Context.** The app knew about keys only per fretboard, where a key is just a
coloring input. Nothing said what key the *song* is in, and nothing explained the
harmony: which notes belong to the key and which chord each degree produces.

**Decision.** `Board.keyId?: string` (same `"<rootPc>:<scaleId>"` encoding as
`Fretboard.keyId`, so `parseKeyId` serves both and "Apply to all fretboards" is a
plain copy). **No schema bump** — optional scalar, absence = no key, like `bpm`
(#12) and the tab fields (#14). A new pure module `music-theory/harmony.ts`
exposes `keySummary(keyId)`; `KeyTable` renders it for both the editor and the
report, the same shared-render split used by strumming (#12) and tab (#13).

Three judgment calls worth recording:

- *Roman numerals are relative to the scale, not to a parallel major.* A minor
  reads `i ii° III iv v VI VII`, not `i ii° bIII iv v bVI bVII`. The numeral comes
  from the degree index, so the rule holds identically for every mode
  (Mixolydian → `I ii iii° IV v vi VII`). The pop convention of flagging
  accidentals would need a second reference key to compare against, which the
  model doesn't have and which breaks down for the modes.
- *Notes are spelled by letter, not by the `preferFlats` boolean.* `noteName` has
  only a sharps and a flats table, which would print Eb major as
  "D# F G G# A# C D". Instead each degree of a 7-note scale takes its own letter
  A–G and the accidental falls out of the pitch difference; the tonic's letter is
  chosen by **minimizing the total accidentals** of the spelled scale (ties go to
  sharps). That reproduces the conventional key signatures — Eb major, Bb major,
  F# major — without a circle-of-fifths table, and it is why `ScaleType.usesFlats`
  stays unused.
- *Two chord types were added to close the table.* Harmonic and melodic minor
  produce `mMaj7` on i and `maj7#5` on III, which had no match in `CHORD_TYPES`;
  without them those cells would be blank. They are additive and now also appear
  in the per-fretboard chord picker.

**Consequences.** Quality detection matches an interval signature against a
**short candidate list** per row (4 triad types, 7 seventh types) — searching all
of `CHORD_TYPES` lets `sus2`/`add9` win over the plain triad they share notes
with. Scales that aren't 7 notes (pentatonics, blues) don't stack into thirds, so
`chords` comes back empty and the UI shows the notes plus one explanatory line
instead of an empty table. Chord symbols reuse the app's existing `ChordType.symbol`
(so a diminished triad reads "Bdim", matching the chord chips elsewhere) while the
numeral column carries the `°`/`+` quality marks.

## 16. Tighter report spacing + chord diagrams beside the key table
**2026-08-12 · Accepted**

**Context.** Two complaints about the printed page: ~2.2cm of dead space between
every block (key table → Fretboard 1 → Fretboard 2), and a wide empty band beside
the degree table that should show how to *play* each degree.

**Decision (spacing) — supersedes #11's spacing consequence.**
`.report__page-fretboards` goes from `justify-content: space-evenly` to
`flex-start` plus an explicit `gap: 6mm`. The `space-evenly` was coherent under
#10, where `.report__fretboard` was `flex: 1 1 0` and *consumed* the surplus of
the fixed 297mm page. #11 changed them to natural height so they wouldn't render
narrow — and left `space-evenly` behind, so from then on the entire surplus
became n+1 equal gaps (~22mm with two fretboards, ~65mm with one). #11's own
consequence ("fewer per page now means more even spacing… accepted by the user")
is hereby un-accepted. The page keeps `height: 297mm`: that is what makes one
block one physical page and keeps the 12mm bottom padding on fragmented pages.
Surplus now collects at the page foot, where it reads as a margin.

**Decision (chord diagrams).** A new pure `music-theory/chordShapes.ts` maps a
chord id to a `ChordShape` (fret per string, base fret, optional barre), and
`components/ChordDiagram.tsx` draws it as a songbook chord box. `KeyTable` shows
one per degree in a grid beside the table, so the editor and the report both get
them.

- *A curated table, not a voicing search.* Searching would need octave-aware
  pitches — the model only has pitch classes (`pitchAt` returns 0–11) — plus
  playability heuristics that produce awkward grips easily. The degree table only
  ever needs four triad types, so the table is small and predictable. Open shapes
  are tried first (key of C shows the open C, not a barre at the 8th fret), then
  movable shapes rooted on the 6th or 5th string, **lowest position winning** —
  which is what puts Bm at the 2nd fret and F#dim at the 2nd rather than the 9th.
- *Standard tuning only.* A board's key carries no tuning (each fretboard has its
  own), and covering DADGAD/open G would require exactly the search above.
- *A new SVG, not a reused `FretboardDiagram`.* That component takes a whole
  `Fretboard` document, has module-level fixed geometry with no scale, always
  starts at fret 0, and runs its axes the other way round (fret→x, string→y).

**Consequences.** The hand-written shape table is guarded by a test that replays
every shape (4 types × 12 roots) through `chordToneRoles` + `pitchAt` and asserts
it sounds exactly the chord's pitch classes, plus a second test that every shape
fits the diagram's four-fret window — so a transcription slip fails the build
rather than printing a wrong chord. Making room for the diagrams meant dropping
`.key-table__fn { width: 99% }`: that trick squeezed the chord columns by pushing
all slack into the Function column, which *was* the empty band. The table now
sizes to its content and the slack belongs to the diagram grid.

## 17. The report is one continuous flow (supersedes #10's page groups and #13's tab pages)
**2026-08-16 · Accepted**

**Context.** Two failures in a row from the same root. First a tab section
printed *on top of* a fretboard. Then, once that was fixed, the opposite: a board
with two fretboards and one tab produced three pages, each holding a single
section with two-thirds of the sheet blank.

**Cause.** Both came from pagination being computed in JS and forced with CSS.
`toBlocks()` chunked sections into "pages", `.report__page` was pinned to
`height: 297mm` (#10, so fretboards could flex-fill it) and every block after the
first carried `break-before: page` (#13). #11 removed the flex-filling but kept
the rigid box, so content could exceed it — and overflow out of a fixed-height
box is neither clipped nor reflowed; the browser painted it outside the element,
onto the sheet the next block had claimed. Hence the overlap. Capping the chunks
stopped the overlap but left the forced break per block, which is what wasted
whole pages: the JS had no way to know a tab would have fit under a fretboard.

**Decision.** Delete the whole mechanism. Sections render in order in one
continuous `.report__sheet`, with **no JS chunking and no forced page breaks**.
Each section carries `break-inside: avoid`, so it is never cut in half, and the
browser fills each page with whatever fits. `toBlocks`, `.report__page`,
`.report__page-fretboards` and `.report__block--break` are all gone.

**Consequences.** Pagination is now the browser's job, which is the one thing it
is actually good at, and the failure mode is a page that ends early rather than
overlapping ink. Section spacing had to move from `margin`/flex `gap` to
**`padding` on the section itself**: margins are dropped at a page boundary,
padding is always drawn, so `padding: 5mm 0` doubles as the gap between sections
and as the breathing room a section gets when it starts a fresh page. Vertical
page margins otherwise come only from `.report__sheet` padding, which lands on
the first page's top and the last page's bottom — `@page { margin: 0 }` has to
stay (it is what suppresses the browser's header/footer, #6), so an interior page
break relies on that section padding alone. A tab can now share a page with a
fretboard, which #13 had accepted as impossible.

## 18. A third section kind: chord grids
**2026-08-16 · Accepted**

**Context.** A board could hold fretboards and tabs, but not the most direct
thing a song needs: its chords, drawn as fingering boxes.

**Decision.** `ChordsSection { kind: 'chords', id, label, boxes: ChordBox[] }`,
where a `ChordBox` is a chord id plus the index of the chosen fingering. Each box
picks a chord and cycles through that chord's positions. `chordShapes.ts` grows
from one shape to **all** positions and from 4 triad types to 12
(`SHAPED_CHORD_TYPES`), and `ChordDiagram` gained an optional `shape` so an
unfilled box draws a blank grid instead of needing a second component.

- *The field is `boxes`, not `chords`.* `migrate` walks every section
  indiscriminately writing `chords`/`chordId` onto it, so a field with that name
  would be exposed to a legacy migration rewriting it; and `Fretboard.chords` is
  a different type (`ChordEntry[]`).
- *No `SCHEMA_VERSION` bump.* Nothing existing changes shape — a member is added
  to a union. Old data has no chords sections and loads unchanged.
- *The curated shape table was extended rather than replaced by a search.* Same
  reasoning as #16: a voicing search needs octave-aware pitches the model lacks.
  Positions come from the open shape plus the 6th- and 5th-string rootings,
  deduped and sorted, which yields 2-3 per chord — enough to cycle, few enough to
  stay recognisable.

**Consequences.** Three branches decide whether a new kind survives, and none of
them fails loudly: `normalizeSection`'s fallback **rewrites an unknown kind as a
fretboard**, and `merge()` runs it on *every* rehydration, so a missed branch
destroys the section on the next reload rather than at write time;
`cloneSection`'s fallback does the same on duplicate and on import. Both are now
explicit per kind and covered by tests that assert a chords section stays a
chords section. `.report__chords` also had to join the print enumeration that
grants `break-inside: avoid`, or the grid would split across pages.

`sus2` has no 6th-string shape that fits four frets (the 2nd forces a span of 4),
so it offers fewer positions than the other types. Widening the diagram to five
rows would fix it at the cost of shrinking every other diagram, including the key
table's — not worth it for one chord type. The shape table's safety net is a test
that replays all ~400 generated positions through `chordToneRoles` + `pitchAt`:
no note outside the chord, and no missing tone except the perfect 5th, which real
voicings drop (the open C7, x32310, has no G) — while a b5 or #5 stays mandatory,
keeping dim, aug and m7b5 strict.

## 19. Manual chords: a hand-drawn fingering inside a chord box
**2026-11-17 · Accepted**

**Context.** A chord box could only show catalog shapes (#18): 12 types, 2-3
positions each. Anything else — Cadd9, D/F#, a voicing of one's own — had no
way in.

**Decision.** A **✎ toggle** beside the pickers switches a box to drawing by
hand. A manual box stores `ChordBox.custom: CustomFingering { frets, baseFret }`
plus a free-text `name`, and `custom` wins over `id`/`shape`. The grid becomes
clickable (`ChordDiagram` takes optional `onCellClick` / `onStringClick`): a
cell places the string's one
dot or lifts it, the row above the nut toggles open ↔ muted, and **Start fret**
moves the four-fret window, carrying the fretted notes with it. The pure rules
live in `components/chordBox.ts`, shared by the editor and the report.

- *A field on `ChordBox`, not a new section kind.* Manual and catalog boxes mix
  freely in one grid, and the report reads both through `chordBoxShape` /
  `chordBoxName`.
- *A separate ✎ button, not a "Manual" entry in the type select* (which is how
  it first shipped). Drawing is a mode of the box, not a kind of chord, and
  hiding it among the chord types made it hard to find and odd to leave. The
  manual box is always editable — no separate "done" state.
- *Pressing ✎ seeds the grid with what the box showed* (shape and name), so a
  catalog shape is the starting point for a tweak. `id`/`shape` stay stored
  while the box is manual, so pressing ✎ again brings that chord back; it asks
  for confirmation only when the drawing or name actually changed
  (`manualEdited`). Boxes saved by the first version have `id: ''` and leave
  manual as an empty box.
- *The barre is inferred, not stored* (`inferBarre` in `chordShapes.ts`): the
  lowest fretted fret held on strings at least five apart with every string
  between fretted. Stored, it could disagree with the dots after an edit. The
  five-string span is what keeps the open D (xx0232) and the dim/m7b5 grips as
  dots; a test checks the rule reproduces every multi-string barre in the
  catalog, so a catalog shape turned manual looks the same.
- *Free-text name, no chord recognition.* Naming a drawn shape (slash chords,
  omitted 5ths, enharmonics) is a project of its own; the name is the user's.
- *No `SCHEMA_VERSION` bump* — only optional fields. But `normalizeChordBoxes`
  rebuilds every box on every reload (`merge()`), so it had to carry `custom`
  and `name` explicitly, or manual boxes would vanish on the next load; it also
  clamps the window and mutes any note outside it. `cloneChordsSection` copies
  `custom.frets` so a duplicate never shares the array. Both are tested.

**Consequences.** A manual box that is still all open strings with no name
counts as an editing state and is left out of the report, like an empty box.
Partial barres (fewer than five strings) draw as separate dots.

## 20. Muted notes ("x") and palm mute ("P.M.") in a tab
**2026-12-17 · Accepted**

**Context.** The request was "an x that means palm mute". In notation those are
two different things: an **x** is a muted note (struck but damped, no pitch),
while **palm mute** keeps the pitch and is marked "P.M. - - -┘" over the frets
it covers. Writing palm-muted chugs as x's would lose which fret is played
(`0 0 0 0 3 5` became `x x x x 3 5`), so both were built. A tab cell could only
hold a fret number, and there was no marking over the staff besides the
chord-name row.

**Muted note.** A tab cell is now `TabCell = number | 'x' | null` (`TAB_MUTE` in
`types.ts`): the "x" is written *in* the cell, in place of a fret. Typed with
<kbd>x</kbd> in the grid or the **Mute (x)** button; both toggle, and a digit
typed over an x replaces it.

- *A value in `frets`, not a `muted?: number[]` beside it* (the way `slurs` is
  stored). A cell holds a fret **or** an x, never both, so one field can't get
  out of step with another.
- *No `SCHEMA_VERSION` bump.* Old data is still valid; `normalizeTabColumns`
  (via `normalizeTabCell`) keeps `'x'` and empties any other non-number, so it
  had to learn the new value or every x would be erased on the next reload.
  Tested.
- *Code that reads a cell as a fret checks `typeof === 'number'`*: the
  hammer-on/pull-off direction (an arc touching an x is just a slur) and the
  fretboard under the editor (an x shows no dot). An arc to or from an x is
  allowed (rare, harmless); blocking it would be a rule with no payoff.

**Palm mute.** `TabColumn.palmMute?: boolean`, toggled per column with
<kbd>m</kbd> or the **Palm mute (P.M.)** button. `TabDiagram` draws its own row
between the chord names and the strings: "P.M." at the first column of a run of
neighbouring palm-muted columns, a dashed line through the rest, a tick at the
last column's centre.

- *Per column, not per string.* The palm rests across all the strings at once,
  so a per-string flag would describe something a guitarist can't do.
- *The span is derived, not stored* — same reasoning as slur direction in #14:
  there is no start/end pair to keep consistent when columns are inserted,
  removed or toggled. A run that wraps onto the next system restarts with a new
  "P.M." label, as printed tab does.
- *The row shows only when some column is palm-muted*, in the editor too. It's
  set from the keyboard/button, not by clicking the row (unlike the chord-name
  row, which is its own click target), so an always-empty row would be clutter.

Both are optional or additive, so **no `SCHEMA_VERSION` bump**; `palmMute` was
added to `normalizeTabColumns` and `cloneTabSection` (tested).

**Consequences.** The report gets both for free through `TabDiagram`. Marking a
long palm-muted passage means one keypress per column. A whole-column x (a
muted strum across all strings) takes one x per string; a shortcut for it was
considered and left out until it's needed.

## 21. Interval brush: pinned notes colored by their interval from the root
**2026-12-17 · Accepted**

**Context.** While pinning a scale or an arpeggio you want each note's role at a
glance: click the root, then every other note should come out in its degree's
color (root red, 2nd brown, 3rd green, 4th teal, 5th blue, 6th orange, 7th
purple). The app already had an interval color table in `intervals.ts`, but
only the orphaned `IntervalLegend` used it, and its colors disagreed with these
(3rds orange/ochre, 4th green, 6th teal).

**Decision.** A **By interval** section in `NoteBrush`, beside Fill and Outline.
While it's on, a click pins the note with `intervalBrushStyle(root, pc, brush)`
(`store/colorPresets.ts`): the interval's fill and matching outline, keeping the
brush's dashed/solid choice. The root is `effectiveRootNote` — the Root
dropdown, else the first pinned note — and with neither, the clicked note itself,
so on an empty fretboard the first click is the root and comes out red.

- *A brush, not a live mode.* The color is computed at the click and stored like
  any pinned note's; changing the root later does **not** repaint. A live
  version would need a new kind of pinned note (style derived at render time),
  a model change and a schema bump. Live interval reading already exists as
  Intervals display mode; this is for painting.
- *One color per degree, altered notes included.* b3 is green like 3, b7 purple
  like 7, b2 brown, b6 orange. The tritone counts as b5 (blue) and semitone 8 is
  spelled b6 — the more common spellings (m7b5, blues; natural minor). The
  `#5` label in `INTERVALS` was renamed `b6` to match.
- *One convention.* The old table in `intervals.ts` was replaced, not kept beside
  the new one; `IntervalInfo` gained a `stroke` so the brush's outline matches.
- *The 2nd is a lighter camel brown*, not the palette's Brown: that is the
  default pin color, and a 2nd would look like an unpainted note.
  `colorPresets.test.ts` holds that line, along with the altered-note rule.
- *Transient, like the rest of the brush* (local state in `FretboardCard`).
  Fill and Outline dim while it's on; picking either turns it back off, so they
  never look selectable but dead.

**Consequences.** No data-model change: interval-painted notes are ordinary
pinned notes, so the report, export and recoloring all just work. The flip side
is that they don't know they were interval-painted — change the root and they
stay colored for the old one; repaint them by clicking with the brush on.

## 22. Slides in a tab ("5/7", "7\5")
**2026-12-17 · Accepted**

**Context.** Tabs had hammer-ons and pull-offs (#14) but no slide, the other
everyday way of joining two notes on one string.

**Decision.** `TabColumn.slides?: number[]` — string indices that slide into the
**next** column's note — toggled with <kbd>/</kbd> (or <kbd>\</kbd>) or the
**Slide** button. `TabDiagram` draws a `/` or `\` on the string line at the
boundary between the two notes, which is how printed tab writes it.

- *Same shape as slurs (#14), on purpose.* The direction is read off the frets
  (next higher = `/`, lower = `\`; with an x or no fret to compare, `/`), so
  both keys do the same thing and there's nothing to keep in sync. Deleting
  a column clears the previous column's slides; a tuning with fewer strings
  filters them.
- *Unlike a slur's arc, the glyph is drawn across a line wrap* ("5/" ending a
  system): it sits at this note's right edge and needs no partner position, so
  `TabDiagram` checks the next column of the whole tab, not of the system.
- *Setting a tie moves the cursor onto the note it ties to*, appending a column
  at the end (`toggleTie` in `components/tabEdits.ts`, pure and tested; used for
  slurs too). **Shipped first without it, and it looked broken:** the tie
  needed an existing next column, so on the last column — where you are while
  writing — `/` and the button did nothing at all; and typing `5 / 7` left the
  cursor on the 5, so the 7 combined into "57" and replaced it. Now `5 / 7`
  types the way it reads. The toolbar's edit buttons also hand focus back to
  the grid, so typing carries on after a click.
- *A string ties to the next note one way only.* Setting a slide clears a slur
  on that string and vice versa; `normalizeTabColumns` lets the slur win if
  saved data has both. Tested, with the clone.
- *The glyph sits above the numbers* (CSS `z-index`), centred on the cell
  boundary — the gap between single-digit frets holds it; two-digit frets
  (`12/14`) touch it, as in print, without changing the cell width that the
  wrapping maths depends on.

**Consequences.** A slide into a note from nowhere (`/5`) or out of one into
nothing (`5\`) isn't expressible yet — left in `todo.md` with bends.

## 23. Two-color pinned notes (supersedes #21's "repaint by clicking")
**2026-12-29 · Accepted**

**Context.** Clicking a pinned note with another color recolored it. A note that
plays two roles (in two shapes, say) should be able to show both.

**Decision.** `SelectedNote.style2?: NoteStyle`. Clicking with another color adds
it, and the note is drawn split in half; clicking with a color the note already
has takes that color off, and taking off the last one unpins the note. The rules
are in `paintNote` (`store/pinnedNotes.ts`, pure and tested).

- *Two colors at most.* A third replaces the second; the first stays.
- *A color is its fill.* Same fill with another outline or dash updates that
  color's outline, rather than giving two identical halves.
- *Label contrast.* When one half needs light text and the other dark, the label
  is dark with a white halo (`textHalo`), so both colors keep their full half.
- *No `SCHEMA_VERSION` bump* — an optional field, as in #19 and #20.
  `cloneFretboard` deep-copies it.

**Consequences.** Recoloring takes two clicks: add the new color, then click with
the old one to remove it. That includes interval-painted notes after a root
change. An app version without `style2` shows only the first color.

## 24. An eraser for pinned notes (adds to #23)
**2026-12-29 · Accepted**

**Context.** With #23, clearing a note needed the brush to match it exactly: any
other color was added instead, and a two-color note took a pick and a click per
color. The only other way out was clearing every pinned note.

**Decision.** An **Eraser** toggle in `NoteBrush`; with it on, a click unpins the
note whatever its colors. Right-click, or Delete / Backspace on the focused note,
does the same without switching tool.

- *The whole note, not one half.* The halves are too small to aim at by touch.
  To take one color off, click with that color, as in #23.
- *It stays on* until a fill, outline, dash or By interval is picked, or it's
  pressed again, which brings back the brush as it was. Transient local state in
  `FretboardCard`, like the rest of the brush.
- *Pinned notes only.* Chord, key and interval colors are derived, not painted.
- *Off while choosing notes to keep* (#3): clicks still pick chord notes, and
  right-click and Delete do nothing.

**Consequences.** The browser's context menu no longer opens over a note on an
editable fretboard. There is still no undo for an erased note.

## 25. Interval peek: hold a note to see the intervals from it
**2026-12-29 · Accepted**

**Context.** Seeing where the 2nd, 3rd, 5th… of some note lie meant changing the
root or painting them. It should be a glance that leaves nothing behind.

**Decision.** Holding a note for 300 ms shows the major-scale degrees from it over
the whole fretboard, in the interval brush's colors (#21); every other color is
hidden until release. It's `BuildOptions.peekRoot` in `buildFretboardModel` (#5),
fed by the `useHoldPeek` hook. Nothing is stored.

- *Major-scale degrees only*, like Intervals mode: with altered notes too, all
  twelve notes would light up and nothing would stand out.
- *A hold is not a click.* Releasing it doesn't paint or erase, and a long touch's
  context menu doesn't erase (#24). A quick click works as before.
- *The held note stays the root* even if the pointer moves off it.
- *A legend is always there* under the editable fretboard (`IntervalLegend`, no
  longer orphaned): it's the only hint that the gesture exists, and showing it
  only during the hold would shift the page under the pointer.
- *Works with any tool*, and while choosing notes to keep, since it changes nothing.
  Not in the report, nor on the tab's input fretboard.

**Consequences.** A click slower than 300 ms peeks instead of painting. There is
no keyboard equivalent.

## 26. Audio mode: recorded guitars, played in the browser
**2026-12-29 · Accepted**

**Context.** The app showed notes but never let you hear one. The aim: click a note
and hear it as on a guitar, with nothing on the fretboard changing.

**Decision.** An **Audio** tool in `NoteBrush`, beside the Eraser and off by default.
While it's on, pressing a note plays it (`src/audio/guitarPlayer.ts`, Web Audio) and
no gesture edits the fretboard: no painting, erasing or interval peek.

- *Recordings, not synthesis.* Three CC0 guitars (`samples/CREDITS.md`), compared by
  ear before building; the user kept all three, with a picker. A note without its own
  recording is the nearest one sped up or slowed down, by five semitones at most and
  usually one or two. The recordings' own tuning is corrected on playback.
- *No audio library.* One node chain and a few functions; Tone.js would have been
  larger than the rest of the app.
- *It behaves like the instrument.* A note starts on press, not on release, and rings
  on; a new one on the same string cuts it; other strings keep ringing. One guitar
  serves every fretboard. Repeated plucks vary slightly, or they sound mechanical.
- *Dragging strums.* A quick strum skips strings between two pointer events, so the
  path is walked geometrically (`strumPath`, pure and tested), not by asking what is
  under the pointer. On touch only vertical drags strum; horizontal ones scroll.
- *Octaves are derived, not stored.* Tunings only name notes; each string takes the
  octave nearest E Standard's (`openStringMidi`). No model or schema change.
- *Loaded on demand*, about 0.5 MB per guitar, and the audio device is released when
  audio mode ends — after the room has gone quiet, or the rest of the sound would
  come out next time.
- *The guitar is a browser preference* (`useAudioSettings`), outside boards and exports.
- *A pulse, not a color,* shows which notes sounded, and playing doesn't focus the note,
  since the focus ring recolors its outline.

**Consequences.** Choosing a color, the eraser or "notes to keep" leaves audio mode, and
the brush is as it was. The repository carries 1.6 MB of MP3. Chord boxes can reuse
`pluck` as is; tabs would need a rhythm first.

## 27. With a capo, open strings show the note at the capo
**2026-12-29 · Accepted**

**Context.** Fretboards show sounding pitches, but with a capo the open strings still
showed the tuning's notes: E with a capo on 2, where a guitar gives F#. With sound,
label and note would have disagreed.

**Decision.** Fret 0 stands for the string stopped at the capo (`soundingFret`). Every
note of a fretboard is read through `pitchClassAt`, so labels, colors, the interval
root and the sound all agree.

**Consequences.** Saved boards with a capo change on their open strings: names, and which
of them a chord or key colors. A chord narrowed to a voicing with open strings may lose
those notes; choose them again. The string names at the left still give the tuning.

## 28. Key table: a Quality column, and diagrams no taller than the table (amends #16)
**2026-12-29 · Accepted**

**Context.** #16 gave the diagrams all the width the table doesn't need. On a wide
screen that made them twice as tall as the table. And which degrees are major or
minor could only be read from the case of the numeral.

**Decision.** The diagrams keep their 4 + 3 rows but get a `max-width` in the editor
too, chosen so that two rows are as tall as the table; the rest of the width stays
empty. A **Quality** column after Degree says Major, Minor, Diminished or Augmented —
all four, since every 7-note key has a degree that is neither major nor minor.

**Consequences.** The table and diagram sizes are tied: changing the table's row height
or font means changing that `max-width`. The report has the column too, so its diagrams
are a little smaller; they shrink to stay beside the table instead of dropping below it.

## 29. Intervals follow the key (supersedes #25's "major-scale degrees only", amends #21)
**2026-12-29 · Accepted**

**Context.** The interval peek and Intervals mode always counted the major scale from
the root. Holding D in D minor lit F# and B, notes the song doesn't have.

**Decision.** Both now show **the notes of the key, counted from the root**: in D
natural minor, F gives R 2 3 4 5 6 7 and D gives R 2 b3 4 5 b6 b7. The rule lives in one
pure function, `degreesFrom` (`music-theory/degrees.ts`).

- *Not "the root's own major or minor scale".* From E in D minor that would light F#.
- *Which key:* the fretboard's own, else the song's (`intervalKeyId`), else the major
  scale as before. The report passes the song key too, so it matches the editor.
- *Major or minor* is said in the legend, in the key table's Quality words (#28), since
  it's the same triad. Pentatonics and blues have no triads there: their third decides,
  and with no third, or both, nothing is said.
- *A root outside the key* is shown with the key's notes around it, and the legend says
  it's not in the key. Refusing to peek would look broken.
- *The key names the tritone and the augmented 5th.* In a 7-note key every note is its
  own degree, so Bb–E in D minor is #4 in the 4th's teal, while E–Bb is b5 in the 5th's
  blue. The interval brush follows, amending #21's "the tritone counts as b5", which
  still holds without a key, outside it, and in keys without seven notes.

**Consequences.** Boards in Intervals mode with a non-major key look different from
before, with no data change. Notes already painted by interval keep their color (#21).
Unusual scales give unusual names (a b4 in harmonic minor): that is their spelling.

## 30. Progression, backing track and target notes
**2026-12-31 · Accepted**

**Context.** The key table shows a key's chords but gives nothing to do with them. The
aim: put them in order, hear them loop, and see on the fretboard which note to land on
just before each chord arrives.

**Decision.** `Board.progression` (one chord per 4/4 bar, 16 at most) is built from an
**Order** column in the key table, looped by `audio/backingPlayer.ts`, and
`targetCue` decides which target notes the fretboards show on each beat.

- *Bars store a degree, not a chord id.* The progression follows the key when it changes.
  The price is that chords from outside the key can't be written; a chord id per bar
  could be added beside the degree later.
- *A target is a degree of the chord that is coming*, not of the key or of the chord
  sounding. It shows for the last two beats before its chord and on its first beat, and
  not at all when chord and target repeat. The 3rd is the default: unlike the 5th, it
  says whether the chord is major or minor.
- *Order column and strip, not numbers alone.* A twelve-bar song is unreadable as numbers
  scattered over seven rows. The strip reads left to right, and holds each bar's options.
- *Target notes are their own layer* (`Cell.target`), drawn over the highlight and never
  part of it: nothing underneath changes, pinned notes included. The interval peek hides
  them, as it does every other color.
- *Scheduled on the audio clock*, 0.2 s ahead: timers alone wobble audibly. The screen
  follows what is *heard* (`outputLatency`), or targets would run early on Bluetooth.
- *The backing guitar has its own strings* (`openBacking`). With audio mode's, each strum
  would cut the notes you play over it.
- *Guitar and metronome only.* The recordings don't reach a bass's register and there are
  no drums; both need new samples. It plays the lowest fingering of each chord, so
  `chordShapes` gained the three sevenths only harmonic and melodic minor build.
- *Speed, metronome and frets are not saved*: they are how you practise today, not part of
  the song. Slowing down never touches the song's tempo.
- *The player shows every bar, with its chord's notes* (2027-01-01; it first showed only
  the chord sounding and the next). Seeing 1, 3 and 5 of what is coming is what lets you
  prepare it. A target outside the chord (the 9th, or the 7th over a triad) is added
  after its notes.
- *Not in the report* (2027-01-01; it was at first). The progression is for practising
  with the backing track; the report is for reading the fretboards.
- *No `SCHEMA_VERSION` bump* — an optional field, as with `strumming`.
  `normalizeProgression` runs in `merge()` and `cloneBoard`.

**Consequences.** "Progression" now means the song's, so the chords laid over a fretboard
are labelled **Chords** (`CONTEXT.md`: fretboard chords); their data is unchanged.
Pentatonic and blues keys build no chords, so they hide the progression without deleting
it. The Order column's buttons are as low as the quality tags, because the diagrams are
sized to the table's height (#28). On a phone, the player hides its settings while it plays.

## 31. Practising with the backing track (amends #30)
**2027-01-01 · Accepted**

**Context.** The backing track (#30) played the whole progression at three speeds, with
chords of the key only. Practising a hard change meant waiting for it to come round, and
Am–G–F–E or a blues couldn't be written at all.

**Decision.** Tools for practising, and any chord in a bar.

- *Outside chords are a distance from the tonic and a type* (`ProgressionBar.outside`),
  not a chord id, so they move with the key like the degrees. The bar keeps its degree,
  to go back to. Their letter comes from the degree they are usually heard as (Bb is a
  lowered 7th in C), or from a neighbour when that would give Fb or Bbb.
- *Over an outside chord, its own notes come first and the key fills the rest*
  (`degreesOver`): over E in A minor the 7th is D and the 9th is F. A sus chord has no
  3rd, so the 3rd as a target is the note suspended in its place.
- *Only types with a fingering* (`SHAPED_CHORD_TYPES`): the rest couldn't be played.
- *The loop has one rule*: its last bar goes back to its first (`barAfter`). Starting
  before it therefore runs into it, which is how you practise a change. What comes
  before its first bar is its last, so targets depend on the loop, but only in the
  player; the editor shows the progression as written.
- *A jump waits for the bar to end.* At once would break the beat you are playing to.
- *Speeding up never touches the speed chosen.* It is worked out from the rounds played
  (`practiceSpeed`), stops at the song's tempo, and is gone on stop. The scheduler asks
  for the tempo of a round, since the screen is a moment behind what is scheduled.
- *Following the chord is paler than a target, and off by default*: the targets are the
  exercise.
- *Fingerings:* the song's chord grids first, since that is how you play it; the rest
  move the hand least round the loop (`nearestShapes`, exact, not greedy: choosing bar by
  bar, Eb–Bb–Cm–Ab climbed to the 11th fret). Open chords still win where they fit.
- *Drums are synthesized*, unlike the guitars (#26): a kick is a falling sine and the rest
  is noise, as the metronome already was. One beat, off by default.
- *What is saved where:* swing and drums with the song; volumes and guitar with the
  browser; the loop, speed, metronome and cue lead nowhere, as in #30. The loop is also
  dropped on leaving the board.
- *Space plays and stops*, except in fields, in the tab editor and on a button reached
  with Tab. A note just clicked doesn't keep it, or Space would unpin it.
  `:focus-visible` can't tell the two apart: Chrome turns it on as the key goes down.
- *No `SCHEMA_VERSION` bump*: optional fields again, read by `normalizeProgression`.

**Consequences.** The player has too many settings for one line, so those that change
least are under **More**. An older copy of the app opens a board with outside chords but
plays the degree's own chord instead, and drops them when it saves. Songs with barre
chords sound different from before, since their positions are closer together.

## 32. A backing track per fretboard, written in notes (supersedes #30's song progression and #31's outside chords)
**2027-01-01 · Accepted**

**Context.** The progression belonged to the song and was built from the key table's Order
column, as degrees of the key. What was needed is a backing track for each fretboard (a
verse, a solo), made of the voicings actually played there.

**Decision.** `Fretboard.progression`: four bars, each up to four notes clicked on that
fretboard. The chord is read from the notes; playing and target notes stay as in #30 and #31.

- *Bars store positions, not chords.* What you see is what you hear, so the catalog
  fingerings, the song's chord grids and `nearestShapes` no longer have a say. Like pinned
  notes, positions stay when the tuning or the capo changes, and the chord is read again.
  The price: changing the key no longer moves the chords.
- *One note per string*, as on the instrument: another on the same string takes its place.
- *The bar always proposes a chord when three different notes allow one* (`readChord`).
  Chords with exactly those notes come before incomplete ones, and the lowest note is the
  likeliest root: C E G A is a C6, A C E G an Am7. The choice is stored only when made by
  hand (`chordId`), and ignored while the notes don't allow it.
- *With one or two notes, or notes no chord has, the bar is "?"*: it plays, but there is
  nothing to land on until a chord is chosen. Most pairs of notes are in a dozen chords or more.
- *Highlights follow the chord, not the notes chosen*: a C7 without its 5th still shows G.
- *Around the chord goes the key*: the fretboard's, or else the song's, whichever has
  seven notes. With neither, the chord's own major or minor scale.
- *Empty bars are skipped*, so there is no need to say how many there are. All four keep
  their place (`null` in `progressionChords`), so a bar's number is always its index.
- *One player per board* (`useBoardPlayer`), not one per card: playing a fretboard stops
  the other, and its settings show only there. It is no longer stuck to the bottom of the
  screen, since the bars are next to the neck they belong to.
- *A click on a bar edits it, or goes to it while it plays*: stop first to edit. Which bar
  is being edited is in `usePlayer`, as Space and Play start from it.
- *Target, swing and drums are the fretboard's; tempo and strumming pattern, the song's.*
- *The song's old progressions are dropped*, not converted: degrees don't say where on the
  neck to play them. `withoutSongProgression` takes them out on load and import.
- *No `SCHEMA_VERSION` bump*: an optional field, read by `normalizeProgression`.

**Consequences.** The key table gave its last column back and gained one with each chord's
notes, on screen only: on paper it would push the diagrams below the table (#28). Its key
line shows the step between notes. A song of more than four bars needs more fretboards.

## 33. Highlight notes: only a ring (adds to #31's Follow chord)
**2027-01-01 · Accepted**

**Context.** Follow chord paints the notes of the chord sounding and labels their degrees,
which hides the pins, fretboard chords and key colors under them.

**Decision.** A second switch, **Highlight notes**, that only rings those notes in their
degree's color, on the same frets. It is `Cell.outline`, apart from `Cell.target`, since it
replaces nothing. Target notes and Follow chord have a ring of their own, so a note they
are on gets no second one: with both switches on, Follow chord is what shows.

**Consequences.** Off by default and not saved, like Follow chord.

## 34. The key table's notes, with the 7th, on paper too (amends #28 and #32)
**2027-01-01 · Accepted**

**Context.** #32 kept the Notes column off the report, since it pushed the diagrams from
beside the table to below it. It is wanted there as well, and with the 7th.

**Decision.** The column is in both. After the triad's notes comes the one its seventh
chord adds, in the 7th's purple but paler than the **Dom** tag, which means something else.
On paper the columns are closer together and the diagrams go in rows of three instead of
four: narrower, and still as tall as the table.

**Consequences.** The widest keys (G# harmonic minor, with its F##) just fit beside the
diagrams on A4. Another column would not.

## 35. The key spells the fretboard's notes (extends #15)
**2027-01-01 · Accepted**

**Context.** The key table, the bars and the interval peek spelled notes by the key, but
the fretboard had only the ♭ checkbox, off by default: in F major the table said Bb and the
neck beside it A#. Pentatonic and blues keys weren't spelled at all, so C minor pentatonic
read C D# F G A#.

**Decision.** One function, `noteNamer` (`fretboardLayout.ts`), says what a fretboard calls
its notes, for the neck, its pickers, chips and legend, and the report.

- *The key:* the fretboard's own, or else the song's, as for intervals (#29).
- *A note outside the key is spelled by the first chord on the fretboard that has it*, its
  bars included: the 3rd of E7 in C major is G#, where the key alone would say Ab. Without
  such a chord, as in the bars (`rootsInKey`).
- *The ♭ checkbox only counts without a key*, and is disabled with one. Both deciding would
  bring the disagreement back. It is still saved, for when the key is turned off.
- *Scales with fewer than seven notes take the letters of the one they come from*
  (`ScaleType.within`), and the blues' extra note is its 5th lowered: G blues has a Db. A
  bar on a pentatonic fretboard is spelled by it too.
- *Key pickers name each tonic as its key does*: Db major, but C# minor.
- *Chord grids go by the song's key* (`songNamer`). A name typed in a manual box is the user's
  and stays; one never touched is recognized however it was spelled when the box was drawn.
- *Without a key, intervals are spelled as the major scale they count* (`namerFrom`): the 4th
  of F is Bb. The root keeps its name, and with it the ♭ checkbox its use (C# or Db), unless
  that takes double sharps: A# is read as Bb. In Intervals mode the whole fretboard follows,
  bars included; in Notes mode, only the peek.
- *Without a key, chords are spelled from their root*: C7 has a Bb. Sharps or flats for the
  roots is one choice for all the chords together (`readInFlats`): the one that doesn't give a
  note two names, then the one with fewer accidentals. So Fm Bbm C7, but F# B C#. Going chord
  by chord, A#m would be fine on its own and bring its A# to the C7. A lone C# becomes Db.
  Chord grids do the same; each fretboard and each grid decides for itself.
- *One name per note on a fretboard*, the first it gets: in C major, an E7 after an Fm shows
  the Fm's Ab.
- *Without a key, a tuning written with flats spells the neck* (`hasFlats`), or Eb Standard's
  open Eb would read D#. Worked out, not saved, so old boards get it too. Tunings written
  with sharps leave the checkbox free, as sharps are what it gives by default.

**Consequences.** Boards with a key may show other names than before, with no data change.
F# major shows its E#, as in the table. A string can be labelled Db (its tuning) and its open
note C# (a key that has it, or an A chord): each is right about its own.

## 36. Chords have colors of their own, apart from the degrees' (amends #2)
**2027-01-02 · Accepted**

**Context.** Fretboard chords took their colors from the same palette as the degrees (#21):
the first chord was the root's red, the second the 5th's blue, the third the 3rd's green. Both
are on the neck together, with the legend under it and target notes on top, so one color
said two things.

**Decision.** The degrees keep theirs, which were chosen one by one. `CHORD_PALETTE` is new:
**light colors with dark text**, where the degrees are earthy with white text.

- *Lightness, not only hue.* Seven degrees and eight chords are too many to tell apart by
  hue. This way a chord's color never reads as a degree's, whatever its hue.
- *Measured, not picked by eye.* The first four (gold, periwinkle, pink, mint) are at least 15
  apart from each other and from every degree (OKLab × 100), and 8 with red-green color
  blindness. The other four are closer to each other; few fretboards have that many.
- *A root's black ring limits how dark they can be*: on a navy it would be lost.
- *While choosing notes to keep*, the notes not chosen are pale with a brown outline and
  text, as the chord's own color is now too light to write with.

**Consequences.** Every board shows its chords in other colors, with no data change: a chord's
color comes from its position. Notes pinned by hand to match a chord's old color no longer do.
The brush still offers the degrees' colors, to paint degrees by hand. The **Major** and
**Minor** tags of the key table keep their orange and blue: they are words in a table, never
on the neck.

## 37. Each bar says its chord's numeral in the key (adds to #32)
**2027-01-02 · Accepted**

**Context.** The key table teaches that C is the V of F, and the bars under a fretboard play
C, F and Bb, but nothing joined the two: what a progression *does* had to be worked out.

**Decision.** Under each bar's chord goes its numeral, from one pure function, `chordNumeral`
(`harmony.ts`), which writes the table's too. It is worked out, not saved.

- *The same numeral as in the table, and no more*: C7 in F is V, not V7. The 7 is in the name
  just above, and the numeral is there to be found in the table.
- *Cased by the chord played*, not by the key's: an E in A minor is V, where the table has v.
  That difference is the point of using it. A sus chord has no 3rd, so the key's decides.
- *Counted in the key's scale*, as in #15: G is VII in A minor, not bVII. A root outside the
  key is the degree it is usually heard as, lowered or raised: Bb is bVII in C major. That
  holds even where the name takes another letter: B in Db major, which would be a Cb.
- *The key* is the one the bar's notes are read in (#32): the fretboard's or the song's,
  whichever has seven notes. With only a pentatonic or blues key, the scale it comes from
  counts, so a blues in A is I IV V. With no key, no numeral: guessing one could be wrong.
- *No color.* In the bars, colors are degrees of the chord (#36); this is one of the key.

**Consequences.** Bars are a line taller when there is a key.
