/** Naming a chord from its notes. Pure. */

import { CHORD_TYPES, chordId } from './chords';
import { mod12, PitchClass } from './notes';

/** What some notes can be called. */
export interface ChordReading {
  /** The chord they most likely are; null while the notes don't say. */
  likeliest: string | null;
  /** The chord ids to choose from, likeliest first. A single one when nothing else fits. */
  options: string[];
}

/** Chord types from the most to the least usual, to break ties. */
export const USUAL_TYPES = [
  'maj', 'min', '7', 'm7', 'maj7', 'sus4', 'sus2', 'dim', 'm7b5', 'add9',
  '6', 'm6', 'dim7', 'aug', '9', 'm9', 'maj9', 'mMaj7', 'maj7#5',
];

/** Notes it takes to name a chord: two are in too many. */
const ENOUGH = 3;

const ALL_CHORDS = Array.from({ length: 12 }, (_, root) =>
  CHORD_TYPES.map((type) => ({
    id: chordId(root, type.id),
    root,
    usual: USUAL_TYPES.indexOf(type.id),
    notes: new Set(type.intervals.map((i) => mod12(root + i))),
  })),
).flat();

/**
 * The chords that some notes can be, given from the lowest up (an octave repeated
 * doesn't matter). Those made of exactly these notes come before those missing some of
 * theirs (C E Bb is a C7 without its 5th), and the lowest note is the likeliest root.
 * With too few notes, or when no chord has them all, there is no likeliest one.
 */
export function readChord(notes: PitchClass[]): ChordReading {
  const pcs = [...new Set(notes)];
  if (pcs.length === 0) return { likeliest: null, options: [] };

  const likelier = (a: (typeof ALL_CHORDS)[number], b: (typeof ALL_CHORDS)[number]) =>
    Number(b.root === pcs[0]) - Number(a.root === pcs[0]) || a.notes.size - b.notes.size || a.usual - b.usual;
  const fits = ALL_CHORDS.filter((c) => pcs.every((pc) => c.notes.has(pc))).sort(likelier);

  if (fits.length === 0) {
    // Nothing has them all (E7#9, say): any chord on one of them, for the player to say.
    const onOneOfThem = ALL_CHORDS.filter((c) => pcs.includes(c.root)).sort(
      (a, b) => pcs.indexOf(a.root) - pcs.indexOf(b.root) || a.usual - b.usual,
    );
    return { likeliest: null, options: onOneOfThem.map((c) => c.id) };
  }
  if (pcs.length < ENOUGH) return { likeliest: null, options: fits.map((c) => c.id) };

  const exact = fits.filter((c) => c.notes.size === pcs.length);
  const options = (exact.length > 0 ? exact : fits).map((c) => c.id);
  return { likeliest: options[0], options };
}
