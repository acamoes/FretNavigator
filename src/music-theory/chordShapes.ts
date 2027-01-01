/**
 * Guitar fingerings: where a chord is actually played.
 *
 * A curated table, not a search. Finding voicings algorithmically would need
 * octave-aware pitches (the model only has pitch classes) plus playability
 * heuristics that produce awkward shapes easily. A table stays predictable and
 * gives the shapes a guitarist recognizes; a unit test replays every entry
 * through the theory, so a transcription slip fails the build.
 *
 * STANDARD TUNING ONLY. Chords here carry no tuning of their own, and covering
 * DADGAD/open G would require exactly the search this avoids.
 */

import { parseChordId } from './chords';
import { mod12, PitchClass } from './notes';

export interface ChordShape {
  /** Fret per string, low → high. null = muted, 0 = open. Absolute frets. */
  frets: (number | null)[];
  /** Lowest fret drawn; 1 = at the nut. Diagrams label anything higher. */
  baseFret: number;
  /** Barre across a fret, inclusive string indices. */
  barre?: { fret: number; from: number; to: number };
}

const X = null;

/** Frets a chord box shows: every shape fits this window (enforced by a test). */
export const CHORD_WINDOW = 4;

/** Highest first fret of a window, so it still ends on a 24-fret neck. */
export const MAX_BASE_FRET = 25 - CHORD_WINDOW;

/** The chord types this module can draw, in picker order. Also those a progression can play. */
export const SHAPED_CHORD_TYPES = [
  'maj',
  'min',
  'dim',
  'aug',
  'maj7',
  '7',
  'm7',
  'm7b5',
  'sus2',
  'sus4',
  '6',
  'm6',
  'dim7',
  'mMaj7',
  'maj7#5',
] as const;

/**
 * Open shapes win when they exist: in the key of C you want the open C, not a
 * barre at the 8th fret. Keyed by the app's usual "<rootPc>:<typeId>" id.
 */
const OPEN_SHAPES: Record<string, (number | null)[]> = {
  '0:maj': [X, 3, 2, 0, 1, 0], // C
  '2:maj': [X, X, 0, 2, 3, 2], // D
  '4:maj': [0, 2, 2, 1, 0, 0], // E
  '7:maj': [3, 2, 0, 0, 0, 3], // G
  '9:maj': [X, 0, 2, 2, 2, 0], // A
  '2:min': [X, X, 0, 2, 3, 1], // Dm
  '4:min': [0, 2, 2, 0, 0, 0], // Em
  '9:min': [X, 0, 2, 2, 1, 0], // Am
  '0:maj7': [X, 3, 2, 0, 0, 0], // Cmaj7
  '0:7': [X, 3, 2, 3, 1, 0], // C7
  '0:6': [X, 3, 2, 2, 1, 0], // C6
  '2:7': [X, X, 0, 2, 1, 2], // D7
  '2:m7': [X, X, 0, 2, 1, 1], // Dm7
  '2:sus2': [X, X, 0, 2, 3, 0], // Dsus2
  '2:sus4': [X, X, 0, 2, 3, 3], // Dsus4
  '4:7': [0, 2, 0, 1, 0, 0], // E7
  '4:m7': [0, 2, 0, 0, 0, 0], // Em7
  '4:sus4': [0, 2, 2, 2, 0, 0], // Esus4
  '7:7': [3, 2, 0, 0, 0, 1], // G7
  '9:7': [X, 0, 2, 0, 2, 0], // A7
  '9:m7': [X, 0, 2, 0, 1, 0], // Am7
  '9:sus2': [X, 0, 2, 2, 0, 0], // Asus2
  '9:sus4': [X, 0, 2, 2, 3, 0], // Asus4
};

/**
 * Movable patterns, as offsets from the root fret. `rootString` is the string
 * the root sits on (0 = low E), which is what decides where the shape lands.
 */
interface MovableShape {
  rootString: 0 | 1;
  offsets: (number | null)[];
  barred: boolean;
}

const MOVABLE: Record<string, MovableShape[]> = {
  maj: [
    { rootString: 0, offsets: [0, 2, 2, 1, 0, 0], barred: true }, // E shape
    { rootString: 1, offsets: [X, 0, 2, 2, 2, 0], barred: true }, // A shape
  ],
  min: [
    { rootString: 0, offsets: [0, 2, 2, 0, 0, 0], barred: true }, // Em shape
    { rootString: 1, offsets: [X, 0, 2, 2, 1, 0], barred: true }, // Am shape
  ],
  // Root, b5, root, b3. Two rootings, so a chord like F#dim lands at the 2nd
  // fret off the E string instead of the 9th off the A string.
  dim: [
    { rootString: 0, offsets: [0, 1, 2, 0, X, X], barred: false },
    { rootString: 1, offsets: [X, 0, 1, 2, 1, X], barred: false },
  ],
  // Root, #5, root, 3rd.
  aug: [
    { rootString: 0, offsets: [0, 3, 2, 1, X, X], barred: false },
    { rootString: 1, offsets: [X, 0, 3, 2, 2, X], barred: false },
  ],
  maj7: [
    { rootString: 0, offsets: [0, 2, 1, 1, 0, 0], barred: true },
    { rootString: 1, offsets: [X, 0, 2, 1, 2, 0], barred: true },
  ],
  '7': [
    { rootString: 0, offsets: [0, 2, 0, 1, 0, 0], barred: true },
    { rootString: 1, offsets: [X, 0, 2, 0, 2, 0], barred: true },
  ],
  m7: [
    { rootString: 0, offsets: [0, 2, 0, 0, 0, 0], barred: true },
    { rootString: 1, offsets: [X, 0, 2, 0, 1, 0], barred: true },
  ],
  m7b5: [
    { rootString: 0, offsets: [0, 1, 0, 0, X, X], barred: false },
    { rootString: 1, offsets: [X, 0, 1, 0, 1, X], barred: false },
  ],
  // No E-string sus2 fits four frets — the 2nd forces `0 2 4 4 0 0` (span 4),
  // so this type gets one movable position instead of two.
  sus2: [{ rootString: 1, offsets: [X, 0, 2, 2, 0, 0], barred: true }],
  sus4: [
    { rootString: 0, offsets: [0, 2, 2, 2, 0, 0], barred: true },
    { rootString: 1, offsets: [X, 0, 2, 2, 3, 0], barred: true },
  ],
  '6': [
    { rootString: 0, offsets: [0, 2, 2, 1, 2, 0], barred: true },
    { rootString: 1, offsets: [X, 0, 2, 2, 2, 2], barred: true },
  ],
  m6: [
    { rootString: 0, offsets: [0, 2, 2, 0, 2, 0], barred: true },
    { rootString: 1, offsets: [X, 0, 2, 2, 1, 2], barred: true },
  ],
  // The sevenths only harmonic and melodic minor build.
  dim7: [
    { rootString: 0, offsets: [0, 1, 2, 0, 2, 0], barred: true },
    { rootString: 1, offsets: [X, 0, 1, 2, 1, 2], barred: false },
  ],
  mMaj7: [
    { rootString: 0, offsets: [0, 2, 1, 0, 0, 0], barred: true },
    { rootString: 1, offsets: [X, 0, 2, 1, 1, 0], barred: true },
  ],
  // Root, 7th, 3rd, #5; and root, #5, 7th, 3rd.
  'maj7#5': [
    { rootString: 0, offsets: [0, X, 1, 1, 1, X], barred: false },
    { rootString: 1, offsets: [X, 0, 3, 1, 2, X], barred: false },
  ],
};

/** Open-string pitch classes in standard tuning, low → high (E A D G B E). */
const STANDARD = [4, 9, 2, 7, 11, 4];

/** Fret on `stringIndex` that sounds `pc`, in 0..11. */
function rootFret(stringIndex: number, pc: PitchClass): number {
  return mod12(pc - STANDARD[stringIndex]);
}

/** Place a movable pattern at a root fret, working out the barre span. */
function place(shape: MovableShape, fret: number): ChordShape {
  const frets = shape.offsets.map((o) => (o === null ? null : o + fret));
  // At the nut the open strings do the barre's job, so there is nothing to bar.
  if (!shape.barred || fret === 0) return { frets, baseFret: Math.max(1, fret) };

  // The barre runs from the root to the last string still pressed at that fret.
  let last: number = shape.rootString;
  shape.offsets.forEach((o, si) => {
    if (o === 0) last = si;
  });
  return { frets, baseFret: fret, barre: { fret, from: shape.rootString, to: last } };
}

/**
 * Every playable position for a chord, lowest first. Empty when the type isn't
 * one this module draws (see SHAPED_CHORD_TYPES).
 */
export function chordShapes(id: string): ChordShape[] {
  const parsed = parseChordId(id);
  if (!parsed) return [];

  const found: ChordShape[] = [];
  const open = OPEN_SHAPES[id];
  if (open) found.push({ frets: [...open], baseFret: 1 });

  for (const shape of MOVABLE[parsed.type.id] ?? []) {
    found.push(place(shape, rootFret(shape.rootString, parsed.root)));
  }

  // A movable landing at the nut can reproduce the open shape exactly.
  const seen = new Set<string>();
  return found
    .filter((s) => {
      const key = s.frets.join(',');
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => a.baseFret - b.baseFret);
}

/**
 * The barre a hand-drawn fingering implies, if any: the lowest fretted fret,
 * held by strings at least five apart (inclusive) with every string between
 * them fretted too — a full barre, like F 133211 or Bm x24432. A muted or open
 * string in between breaks it. Shorter spans stay as dots: the open D (xx0232)
 * or the dim shapes would otherwise grow a barre nobody draws.
 *
 * Reproduces every multi-string barre in the catalog above, so a catalog shape
 * turned into a manual one looks the same.
 */
export function inferBarre(frets: (number | null)[]): ChordShape['barre'] {
  const fretted = frets.filter((f): f is number => f !== null && f > 0);
  if (fretted.length === 0) return undefined;
  const fret = Math.min(...fretted);
  const from = frets.indexOf(fret);
  const to = frets.lastIndexOf(fret);
  if (to - from + 1 < 5) return undefined;
  const held = frets.slice(from, to + 1).every((f) => f !== null && f > 0);
  return held ? { fret, from, to } : undefined;
}

/**
 * One position per chord of a loop, out of those each can be played in: the ones that
 * move the hand least from chord to chord, last back to first included, and the
 * lowest of those. A chord with a single option keeps it, and the rest settle around it.
 */
export function nearestShapes(options: ChordShape[][]): (ChordShape | null)[] {
  /** The best way from a given first shape to each shape of the chord reached so far. */
  interface Route {
    cost: number;
    shapes: (ChordShape | null)[];
    last: ChordShape;
  }
  const move = (a: ChordShape, b: ChordShape) => Math.abs(a.baseFret - b.baseFret);
  // Too little to ever outweigh moving the hand by a fret.
  const height = (s: ChordShape) => s.baseFret / 1000;
  const cheapest = (routes: Route[]) => routes.reduce((a, b) => (b.cost < a.cost ? b : a));

  const start = options.findIndex((o) => o.length > 0);
  if (start < 0) return options.map(() => null);

  const loops = options[start].map((first): Route => {
    let routes: Route[] = [{ cost: height(first), shapes: [...Array(start).fill(null), first], last: first }];
    for (const choices of options.slice(start + 1)) {
      routes =
        choices.length === 0
          ? routes.map((r) => ({ ...r, shapes: [...r.shapes, null] }))
          : choices.map((shape) => {
              const from = cheapest(routes.map((r) => ({ ...r, cost: r.cost + move(r.last, shape) })));
              return { cost: from.cost + height(shape), shapes: [...from.shapes, shape], last: shape };
            });
    }
    return cheapest(routes.map((r) => ({ ...r, cost: r.cost + move(r.last, first) })));
  });
  return cheapest(loops).shapes;
}

/** The lowest position for a chord, or null if there is no shape for it. */
export function chordShape(id: string): ChordShape | null {
  return chordShapes(id)[0] ?? null;
}
