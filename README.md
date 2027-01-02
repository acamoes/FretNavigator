<p align="center">
  <img src="public/logo.png" alt="FretNavigator" width="440">
</p>

<p align="center">
  Visualize and interact with the guitar fretboard — notes, intervals, keys and chords —<br>
  organized into <strong>boards</strong> per song, with configurable per-note color highlighting.
</p>

---

Built with **React + TypeScript + Vite**, Zustand for state, and a pure, testable `music-theory/` module. The fretboard is rendered in **SVG** for crisp styling, hover/click interaction, and clean printing. The interface uses a warm, editorial **brown design system** with the **Literata** typeface.

## Features

- **Boards → Fretboards hierarchy.** A board (e.g. _"Jungle – Tash Sultana"_) holds any number of independent fretboards (e.g. _Chords_, _Solo – Verse_, _Solo – Chorus_). Create, rename, duplicate, delete, reorder.
- **Configurable fretboards:** tuning — 16 six-string tunings grouped by family: Standard (E, Eb, D, C#, C, B), Drop (D, C#, C, B), Open (G, D, E, A, C) and DADGAD, fret count (5–24), capo.
- **Notes / Intervals toggle.** In intervals mode the chosen root shows **R** and the key's other notes show their degree from it (**2, b3, 4…**); notes outside the key are left blank. The key is the fretboard's own or, if off, the song's; with neither, it's the major scale. The root comes from the Root selector _or_ simply the first note you pin on the fretboard.
- **Key selector.** Highlights all notes of a key (major, the modes, harmonic/melodic minor, pentatonics, blues) in a neutral base color, and spells the fretboard's notes as the key does (_Bb_ in F major, not _A#_). Without a key of its own, a fretboard is spelled by the song's; with neither, each chord is spelled from its root (C7 has a _Bb_), a tuning written with flats (Eb Standard) uses flats, and the **♭** checkbox asks for them anywhere else.
- **Song key + degree table.** Set the key at the top of a board to get its correctly spelled notes (Eb major reads _Eb F G Ab Bb C D_, never _D#…_) and the chord on every degree — roman numeral, quality, triad, its notes plus the 7th in another color, seventh and function (_V · Major · G · G B D + F · G7 · Dominant_). Small marks between the key's notes give the step from each to the next (1 or ½). Dominant 7ths are tagged **Dom**, whatever degree they fall on. One click applies the key to every fretboard.
- **Chord diagrams for the key.** Beside the degree table, a songbook chord box for each degree — open shapes where they exist, otherwise the lowest barre position (standard tuning).
- **Chord grid sections.** Add a _chords_ section to a board and fill it with the song's chords, each drawn as a fingering box. Pick any of 15 chord types (triads, sevenths, sus, 6ths) and cycle through that chord's positions up the neck. Chords are named as the song's key spells them or, without one, as they read better together (_Fm Bbm C7_).
- **A backing track for every fretboard.** Under each fretboard there are four bars. Click one and then up to four notes on the neck, one per string: the bar names the chord they make (_C E G_ → **C**) and, with a key on the fretboard or the song, its roman numeral in it (_C F G_ in C major are **I IV V**), as in the degree table. When they can be more than one (_C E G A_ is C6 or Am7), or miss a note (_C E Bb_), it takes the likeliest and a list offers the others. **Play** loops the bars with notes on the recorded guitar, exactly as you placed them, in the fretboard's tuning and capo, with the song's strumming pattern and tempo, a count-in and a metronome.
- **Practise the hard part.** Loop only some bars, click any bar to go there, and slow down without touching the song's tempo, from 50% in steps of 5; **Speed up** brings it back little by little as the loop goes round. <kbd>Space</kbd> plays and stops, and the screen stays on while it plays.
- **Backing track sound.** Choose the guitar, a metronome on every beat or on 2 and 4, drums, swing, and a volume for each.
- **Target notes.** While it plays, the fretboard shows the note to land on two beats before the next chord arrives (or one, or three): its root, 3rd, 5th, 7th, 9th, guide tones (3rd + 7th) or just the notes the last chord didn't have. One target for all, or a different one for any bar, over the whole neck or only the frets you choose. **Follow chord** also shows, in pale colors, all the notes of the chord sounding, even those you left out of the bar; **Highlight notes** only puts a ring around them, over whatever the fretboard shows.
- **Fretboard chords.** Add several chords to one fretboard, each in its own light color, never one of the degrees'. All show at once; notes shared by multiple chords are **split into colored wedges** (common tones), and each chord's root is emphasized. Click a chip to **isolate** one chord.
- **Chord voicings.** Focus a chord and _"Select notes to keep"_ → click the exact positions of a shape, then **Remove Unselected Notes** to narrow that chord to your voicing.
- **Manual note pinning** with a color brush: preset fills + independent **outline** presets + free color pickers + dashed outline. Click a pinned note with another color to **split it in two colors**; click with a color it already has to take that color off. Clear a note with the **Eraser**, a right-click, or <kbd>Delete</kbd> on the focused note.
- **Interval peek.** Hold any note to see the key's notes counted from it (2nd, 3rd, 4th…) across the fretboard, one color per degree; release and everything is back as it was. The legend under the fretboard names each color and, while you hold, each note, and says whether the held note is major or minor in the key (_Intervals from F · Major · in D Natural Minor_).
- **Audio mode.** Press **Audio** and click a note to hear it on a real recorded guitar — steel-string acoustic, nylon-string classical or clean electric. Strings ring together like on the instrument, and dragging across them strums. It follows the tuning and the capo, and changes nothing on the fretboard. Sounds are only downloaded when first used.
- **Report view.** A clean, consolidated, print-ready page of every fretboard — print to PDF via the browser.
- **Local persistence** in `localStorage` (versioned schema with automatic migrations), **per-board JSON export/import**, and **Export all** — every board in one file, for a backup or to move to another browser. Import takes either file.

## Getting started

Requires **Node.js 18+**.

```bash
npm install
npm run dev        # start the dev server (http://localhost:5173)
```

Other scripts:

```bash
npm run build      # type-check + production build
npm run preview    # preview the production build
npm test           # run the music-theory unit tests (Vitest)
```

## Architecture

Three clean layers — **UI** (React), **pure logic** (no UI, unit-tested), and **state & persistence** (Zustand + `localStorage`). UI reads/writes the store and renders via the pure logic; the pure logic never imports UI.

```mermaid
flowchart TD
    Main["main.tsx"] --> EB["ErrorBoundary"] --> App["App · view router"]

    subgraph UI["UI · React components"]
        App --> Header["AppHeader"]
        App --> Dash["Dashboard"]
        App --> BV["BoardView"]
        App --> RV["ReportView"]
        BV --> Card["FretboardCard"]
        Card --> Ctrl["FretboardControls"]
        Card --> Diag["FretboardDiagram (SVG)"]
        Card --> Brush["NoteBrush"]
        RV --> Diag
    end

    subgraph LOGIC["Pure logic · no UI, unit-tested"]
        Layout["fretboardLayout"]
        Theory["music-theory/"]
        Layout --> Theory
    end

    subgraph DATA["State & persistence"]
        Store["useStore · Zustand"]
        LS[("localStorage")]
        IO["ioBoard · JSON in/out"]
        Store --> LS
        Store --> IO
    end

    Diag --> Layout
    Ctrl --> Layout
    Dash --> Store
    BV --> Store
    Card --> Store
    Ctrl --> Store
```

### Data model

```mermaid
classDiagram
    class Board {
        string id
        string name
        string description
        Fretboard[] fretboards
    }
    class Fretboard {
        string id
        string label
        string tuningId
        int numFrets
        int capo
        string displayMode
        int rootNote
        string keyId
        bool preferFlats
        ChordEntry[] chords
        SelectedNote[] selectedNotes
    }
    class ChordEntry {
        string id
        FretPosition[] keep
    }
    class SelectedNote {
        int stringIndex
        int fret
        NoteStyle style
    }
    Board "1" o-- "N" Fretboard
    Fretboard "1" o-- "N" ChordEntry
    Fretboard "1" o-- "N" SelectedNote
```

### Source layout

```
src/
├── music-theory/          # pure, UI-free, unit-tested
│   ├── notes.ts           # pitch classes, naming, parsing
│   ├── intervals.ts       # interval labels + color convention
│   ├── scales.ts          # scale/key formulas
│   ├── chords.ts          # chord formulas, tone roles, display names
│   ├── degrees.ts         # a key's notes as degrees from any root
│   ├── progression.ts     # the song's chords bar by bar + target notes
│   └── fretboard.ts       # tunings + (string, fret) → pitch
├── store/
│   ├── useStore.ts        # Zustand store + persist + schema migrations
│   ├── factories.ts       # board/fretboard/chord factories + normalizers
│   ├── colorPresets.ts    # brush + chord palettes
│   └── ioBoard.ts         # per-board JSON export / import
├── audio/                 # recorded guitars: note → recording, Web Audio player, backing track, samples/
├── components/
│   ├── App / AppHeader / Dashboard / BoardView / ReportView
│   ├── FretboardCard      # one interactive fretboard (state orchestration)
│   ├── FretboardControls  # tuning, key, fretboard chords, refine bar
│   ├── FretboardDiagram   # SVG rendering (interactive + report)
│   ├── fretboardLayout.ts # pure geometry + highlight computation
│   ├── KeyPanel / FretboardPlayer   # song key, backing track of a fretboard
│   ├── NoteBrush / IntervalLegend / ErrorBoundary
└── types.ts               # domain model (Board, Fretboard, ChordEntry, …)
```

### How highlighting layers work

For each fret position the app computes a single highlight by priority:

1. **Manual** pinned note (your brush color/outline) — always wins.
2. **Fretboard chord** tone — one color per chord; a wedge-split circle when a note belongs to several chords.
3. **Key** membership — neutral base color.
4. **Interval** degree (intervals mode) — root + the key's other notes (major scale without a key).
5. Otherwise a low-key note-map cell.

While the backing track plays, **target notes** are drawn on top of all of these for a few beats, leaving them as they were.

## Out of scope (v1)

No login / multi-user (everything is local), no tuner or microphone input, no full tablature — the focus is exclusively the fretboard diagram.
