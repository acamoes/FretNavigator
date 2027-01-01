# Architecture

A map of the codebase: the main files, what they do, and how they depend on
each other. For the *why* behind non-obvious choices see [decisions.md](decisions.md);
for open work see [todo.md](todo.md).

![FretNavigator architecture diagram](ArquitecturaCodigo.png)

## Overview

FretNavigator is a **client-only** app (runs entirely in the browser) — **no
backend, no server, no API, no login**. Stack: **React + TypeScript + Vite**,
state via **Zustand + persist** (saved to the browser's `localStorage`). There
is **no router** — navigation is a small state machine in `App.tsx`.

The code splits into **three layers** with a strict dependency direction:

> **UI (React)** → **State + Persistence** → **Pure logic (no React)**

The pure logic never imports UI. "Backend" here means the state + persistence
layer (`src/store/`), which persists locally — there is no network tier.

## Layers & main files

### Entry / shell
| File | Role |
| --- | --- |
| `index.html` | HTML root, favicon, mounts `#root`. |
| `src/main.tsx` | React bootstrap; wraps `<App/>` in `<ErrorBoundary>`; imports the Literata font + `index.css`. |
| `src/App.tsx` | Top of the UI; **no router**; `view` state union `dashboard \| board \| report`; renders `AppHeader` + the active view. |
| `src/components/AppHeader.tsx` | Persistent top bar (logo, breadcrumb, GitHub link). |
| `src/components/ErrorBoundary.tsx` | Catches render errors, shows a recovery screen. |

### UI / Frontend (`src/components/`)
| File | Role |
| --- | --- |
| `Dashboard.tsx` | List of boards (create / open / duplicate / delete; per-board export, **Export all**, and one Import that takes either file shape). |
| `BoardView.tsx` | Edit one board: name/description, `StrummingEditor`, `KeyPanel`, the ordered list of **sections** (`FretboardCard` / `TabCard`), "+ Add fretboard" / "+ Add tab". |
| `KeyPanel.tsx` | Board-level song-key picker + "Apply to all fretboards"; hosts `KeyTable`, with the progression's Order column, and `ProgressionEditor`. |
| `ProgressionEditor.tsx` | The progression under the key table: `ProgressionStrip` plus the options of the clicked bar (triad / 7th / any other chord, own target note, move, remove). |
| `ProgressionStrip.tsx` / `TargetTags.tsx` | Pure render of the editor's bars and of their target notes. |
| `PlayerBar.tsx` | The backing track's bar, stuck to the bottom of the screen: play / stop, and what to play (chords, fingerings, speed) for `useBackingTrack`. |
| `PlayerBars.tsx` | Every bar with its chord's notes: sounding, coming, target notes, out of the loop. Clicking one plays from it. |
| `PlayerSettings.tsx` | The player's settings: target note, frets, loop, speed and following the chord on one line; cue lead, speed up, metronome, guitar, drums, swing and volumes under **More**. |
| `useBackingTrack.ts` | Hook that loads the guitar, runs `playBacking` and reports the beat to `usePlayer`. |
| `useTargetNotes.ts` | Hooks: a board's progression as chords (as written, or as it loops), and the target and sounding notes to show right now. |
| `useSpaceKey.ts` / `useWakeLock.ts` | Hooks for the player: Space plays and stops unless something else needs it; the screen stays on while it plays. |
| `KeyTable.tsx` | Pure render of a key's notes + diatonic chords/degrees, with a chord diagram per degree (editor + report). |
| `ChordDiagram.tsx` | Pure SVG chord box (fingering grid, X/O, barre, "5fr" label); optional click handlers make the grid editable (manual chords). |
| `FretboardCard.tsx` | One interactive fretboard section: controls + diagram + brush; owns transient local state (chord focus/refine). |
| `FretboardControls.tsx` | Tuning, frets, capo, notes/intervals, key, fretboard chords. |
| `FretboardDiagram.tsx` | **SVG renderer** of a fretboard model (interactive *or* static); shared by the card **and** the report. |
| `useHoldPeek.ts` | Hook for the press-and-hold gesture behind the interval peek; tells a hold from a click. Owned by `FretboardCard`, wired to the notes by `FretboardDiagram`. |
| `useStrum.ts` | Hook for playing in audio mode: press a note, drag to strum. Walks the path between pointer events with `strumPath`. |
| `useGuitarSound.ts` | Hook that loads the chosen guitar and holds the audio device while audio mode is on; reports loading / ready / error. |
| `AudioHint.tsx` | Takes the interval legend's place in audio mode: how to play, or the loading / error message. |
| `NoteBrush.tsx` | Color/outline brush for pinning notes, plus the **By interval** brush (each note takes its interval's color from the root) and the tools that take over from it, **Eraser** and **Audio** (with its guitar picker). |
| `StrummingEditor.tsx` | Board-level strumming pattern editor (palette). |
| `StrummingDiagram.tsx` | Pure SVG render of a strumming pattern (editor + report). |
| `TabCard.tsx` | Tab (tablature) section editor: keyboard grid + fretboard-click input; `x` writes a muted note, `m` palm-mutes the column, `/` slides into the next note. |
| `TuningOptions.tsx` | Tuning `<option>`s grouped by family; shared by the fretboard and tab pickers. |
| `ChordsCard.tsx` | Chord-grid section editor: a box per chord, with a picker and a position cycler — or, with **✎** pressed, a name field, a clickable grid and a start-fret input. |
| `TabDiagram.tsx` | Pure HTML render of a tab (editor + report). |
| `ReportView.tsx` | Consolidated, print-ready page; sections flow continuously and **the browser paginates** (`break-inside: avoid` per section, no JS chunking); renders the diagrams statically. |
| `IntervalLegend.tsx` | Legend of the interval peek under each editable fretboard: the gesture, a color per degree and, while a note is held, each degree's note name and whether the held note is major or minor in the key. |

### Pure logic (no React, unit-tested)
| File | Role |
| --- | --- |
| `src/components/fretboardLayout.ts` | The **heart**: `buildFretboardModel()` turns a `Fretboard` into geometry + a per-cell highlight model (priority `manual > chord > key > interval > plain`). Also `pitchClassAt` (the note heard at a position, capo included), `strumPath` (notes a drag passes over), `effectiveRootNote`, `intervalKeyId` (the key intervals are read in), `computeHighlight`, `GEOM`. The backing track's notes (targets, and the chord sounding) are a separate `Cell.target`, drawn over the highlight. (Lives in `components/` but is pure.) |
| `src/music-theory/notes.ts` | Pitch classes 0–11, note naming, `mod12`. |
| `src/music-theory/intervals.ts` | Interval labels + the one interval color convention (a color per degree; altered notes share it). |
| `src/music-theory/scales.ts` | Scale/key formulas, `parseKeyId`. |
| `src/music-theory/chords.ts` | Chord formulas, `chordToneRoles`, `parseChordId`, `chordDisplayName`. |
| `src/music-theory/harmony.ts` | `keySummary()`: a key's letter-spelled notes + its diatonic triads/sevenths with roman numerals and qualities. |
| `src/music-theory/degrees.ts` | `degreesFrom()`: a key's notes as degrees from any root (label, name, color) and whether that root is major or minor there; the major scale without a key. Shared by the interval peek, Intervals mode and the interval brush. `degreesOver()`: the seven notes over a chord of the progression, in the key or not. |
| `src/components/chordBox.ts` | What a chord box draws and is called (`chordBoxShape`/`chordBoxName`, catalog or manual), and the manual edits (`toggleFret`, `toggleString`, `setStartFret`). `gridShape`: how the song's chord grids play a chord, for the backing track. Shared by `ChordsCard` and the report. (Lives in `components/` but is pure.) |
| `src/components/tabEdits.ts` | Pure tab edits: `toggleTie` (slur / slide to the next note; setting one moves the cursor on and appends a column at the end). Used by `TabCard`. (Lives in `components/` but is pure.) |
| `src/music-theory/progression.ts` | `progressionChords()`: a progression's degrees as chords of the key, with each bar's notes and target notes; `rootsInKey()`: the twelve roots an outside chord can have, spelled; `loopedBars()` / `barAfter()`: which bars loop and what follows each; `targetCue()`: which bar's targets show on a given beat; `TARGETS`. |
| `src/music-theory/chordShapes.ts` | `chordShapes()`: curated guitar fingerings — every position of each chord, 15 chord types, standard tuning; `nearestShapes()`: the positions of a loop that move the hand least; `inferBarre()` for hand-drawn fingerings. |
| `src/music-theory/fretboard.ts` | `TUNINGS` (6-string, grouped by `TUNING_FAMILIES`), `getTuning`, `pitchAt` (string+fret → pitch), `openStringMidi` (a string's octave), `soundingFret` (capo), inlay dots. |
| `src/music-theory/index.ts` | Barrel re-exporting the nine music-theory modules above. |

### Audio (`src/audio/`)
| File | Role |
| --- | --- |
| `guitars.ts` | The recorded guitars and `sampleFor` (which recording plays a note, at what rate). Pure. |
| `guitarPlayer.ts` | Web Audio player: `loadGuitar`, `pluck`, `dampAll`, `holdAudioDevice`, and `openBacking` (a second guitar with its own strings, plus the metronome and drums, each with its volume). One guitar to play for the whole app; nothing is created or downloaded before audio mode is used. No React. |
| `drums.ts` | `hitDrum`: kick, snare and hi-hat, made with Web Audio; no recordings. |
| `backing.ts` | How the backing track goes: which strings each strum of the pattern hits, how hard, in what order (`strokes`), the drum beat, when the metronome clicks, swing, and the tempo played, speeding up or not. Pure. |
| `backingPlayer.ts` | `playBacking`: count-in, loop and jumps, scheduled ahead on the audio clock; reads the song afresh for every strum. No React. |
| `samples/` | The recordings, one MP3 per note, and `CREDITS.md` (all CC0). Bundled by Vite as hashed assets. |

### State + Persistence ("backend" = local)
| File | Role |
| --- | --- |
| `src/store/useStore.ts` | The **Zustand store**: `boards` + all actions (board / section / fretboard / tab / note level); `persist` config with `version = SCHEMA_VERSION`; `migrate()` + `merge()` (self-heal via `normalizeSections`/`normalizeChords`); `useBoard` selector. Writes to `localStorage`. |
| `src/store/useAudioSettings.ts` | The guitar chosen, and the backing track's volumes: browser preferences under their own `localStorage` key, not part of any board. |
| `src/store/usePlayer.ts` | Transient, not saved: the backing track's current beat, loop, practice speed and how it climbs, metronome, cue lead, following the chord, frets. |
| `src/store/progression.ts` | Pure edits of a progression: add, change, move, remove a bar. |
| `src/store/factories.ts` | Constructors + normalizers: `createBoard/createFretboard/createTabSection/createStrummingPattern`, `clone*`, `normalizeChords/normalizeSections/normalizeProgression`, `uid`. |
| `src/store/colorPresets.ts` | Color palettes (brush, `CHORD_PALETTE`, default note style) and `intervalBrushStyle` (what the interval brush paints). |
| `src/store/pinnedNotes.ts` | `paintNote`: what a click with the brush does to the pinned notes (pin, add a second color, take a color off); `eraseNote`: unpin whatever the colors. Pure. |
| `src/store/ioBoard.ts` | JSON export/import: one board (`downloadBoard`) or the whole library (`downloadLibrary`); `deserializeBoards` reads either shape. |

### Types
| File | Role |
| --- | --- |
| `src/types.ts` | Domain model: `Board` (incl. optional `bpm`/`keyId`/`strumming`/`progression`), `Section` (= `Fretboard \| TabSection \| ChordsSection`), `Fretboard`, `TabSection`/`TabColumn`/`TabCell` (a fret, `"x"` = muted note, or empty; `palmMute` per column), `ChordsSection`/`ChordBox` (+ `CustomFingering` for manual chords), `ChordEntry`, `SelectedNote`, `StrummingPattern`, `NoteStyle`, `SCHEMA_VERSION`. Imported almost everywhere. **A new `Section` kind must get its own branch in `normalizeSection` and `cloneSection` — both fall back to "fretboard".** |

## Tests (Vitest, co-located `*.test.ts`, run with `npm test`)
- `src/music-theory/music-theory.test.ts` — music theory (notes, intervals, scales, chords, diatonic harmony).
- `src/music-theory/degrees.test.ts` — degrees from any root of a key: names, spelling, colors, major/minor, roots outside the key.
- `src/components/fretboardLayout.test.ts` — `buildFretboardModel` (highlights, `keep` voicing, refine, interval peek, capo) and `strumPath`.
- `src/store/factories.test.ts` — factories, `normalizeSections`, clones, strumming/tab.
- `src/store/ioBoard.test.ts` — export/import round trip (library + single board, legacy and junk files).
- `src/music-theory/chordShapes.test.ts` — every shape replayed through the theory (right notes, four-fret window).
- `src/audio/guitars.test.ts` — a file for every listed sample; every note of every tuning has a nearby recording.
- `src/music-theory/progression.test.ts` — a progression in any key, every target note, when targets show (loop, count-in, repeats).
- `src/audio/backing.test.ts` — which strings a strum hits, the fallback pattern, the tempo played, speeding up, swing, metronome, drums.
- `src/audio/backingPlayer.test.ts` — the scheduler on a clock moved by hand: count-in, loop, jumps, speeding up, edits while it plays.
- `src/store/progression.test.ts` — editing a progression; export, clone and junk data.
- `src/components/chordBox.test.ts` — manual chord edits, what a box draws/prints, `inferBarre` against the catalog.
- `src/components/tabEdits.test.ts` — tying to the next note: from the last column, toggling off, slide vs slur.
- `src/store/pinnedNotes.test.ts` — painting pinned notes: second color, taking a color off, erasing, persistence of both colors.
- `src/store/colorPresets.test.ts` — the interval brush: a color per degree, altered notes, the 2nd vs the default pin brown.

## Build / config / deploy
- `vite.config.ts` — Vite + React plugin; `base = /FretNavigator/` in production; Vitest config.
- `tsconfig*.json`, `package.json` (scripts `dev`/`build`/`test`; deps: react, zustand, @fontsource-variable/literata).
- `.github/workflows/deploy.yml` — CI: build + test + deploy to **GitHub Pages**.
- `public/` — `logo.png`, `icon.svg`.

## Visual diagram

Two renderable sources of the same map:

- **`architecture.dot`** (Graphviz) — the richer, layered file map. Render with
  `dot -Tsvg architecture.dot -o architecture.svg`, or paste it into an online
  viewer (e.g. dreampuf.github.io/GraphvizOnline, edotor.net).
- The **Mermaid** diagram below renders directly on GitHub / in Markdown viewers.

```mermaid
flowchart TD
    main["main.tsx"] --> EB["ErrorBoundary"] --> App["App.tsx · view router (no lib)"]
    App --> Header["AppHeader"]

    subgraph UI["UI / Frontend (src/components)"]
        App --> Dash["Dashboard"]
        App --> BV["BoardView"]
        App --> RV["ReportView (print)"]
        BV --> SE["StrummingEditor"]
        BV --> KP["KeyPanel · KeyTable · ProgressionEditor"]
        BV --> PB["PlayerBar"]
        PB --> BP["audio/ · backingPlayer"]
        BV --> FC["FretboardCard"]
        BV --> TC["TabCard"]
        FC --> FCtrl["FretboardControls"]
        FC --> FD["FretboardDiagram (SVG)"]
        FC --> NB["NoteBrush"]
        FC --> GP["audio/ · guitarPlayer (Web Audio)"]
        BP --> GP
        SE --> SD["StrummingDiagram"]
        TC --> TD["TabDiagram (HTML)"]
        TC --> FD
        RV --> FD
        RV --> TD
        RV --> SD
    end

    subgraph LOGIC["Pure logic (no React, tested)"]
        FL["fretboardLayout.ts · buildFretboardModel()"]
        MT["music-theory/ · notes·intervals·scales·chords·fretboard"]
        FL --> MT
    end

    subgraph STATE["State + Persistence"]
        Store["useStore · Zustand + persist"]
        Fact["factories · create/clone/normalize"]
        IO["ioBoard · JSON in/out"]
        CP["colorPresets"]
        LS[("localStorage")]
        Store --> Fact
        Store --> LS
    end

    Types["types.ts"]

    FD --> FL
    FCtrl --> MT
    TC --> MT
    TD --> MT
    SD --> MT
    Dash --> Store
    Dash --> IO
    BV --> Store
    FC --> Store
    FCtrl --> Store
    SE --> Store
    TC --> Store
    RV --> Store
    FL --> CP
    Store --> Types
    FL --> Types
```
