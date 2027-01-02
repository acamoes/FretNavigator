/**
 * Diatonic harmony: what a key is actually made of.
 *
 * Turns a key id into its spelled notes plus the chord built on every scale
 * degree (triad + seventh) with a roman numeral, so a song's harmony can be read
 * at a glance. Pure — no React, no store.
 */

import { ChordType, chordId, getChordType, parseChordId } from './chords';
import { mod12, noteName, PitchClass } from './notes';
import { getScaleType, parseKeyId, ScaleType } from './scales';

export interface DiatonicChord {
  /** 1-based scale degree. */
  degree: number;
  /** Roman numeral, cased by quality: "I", "ii", "vii°", "III+". */
  numeral: string;
  /** Quality of the triad in words: "Major", "Minor", "Diminished", "Augmented". */
  quality: string;
  /** Correctly spelled chord root, e.g. "Bb" (never "A#"). */
  rootName: string;
  /** Chord ids in the app's usual "<rootPc>:<typeId>" form ('' if unmatched). */
  triadId: string;
  seventhId: string;
  /** Display symbols, e.g. "Dm" and "Dm7". */
  triadName: string;
  seventhName: string;
  /** The triad's spelled tones, from its root up: D, F, A. */
  triadNotes: string[];
  /** The note the seventh chord adds to them: C. */
  seventhNote: string;
  /** The seventh chord's spelled tones, e.g. "D F A C". */
  seventhNotes: string;
  /** Whether the seventh chord is a dominant 7th (G7), on whatever degree. */
  isDominant: boolean;
  /** Degree name: "Tonic", "Supertonic", … "Leading tone" / "Subtonic". */
  functionName: string;
}

export interface KeySummary {
  /** Spelled tonic, e.g. "Eb". */
  tonicName: string;
  /** Scale display name from SCALE_TYPES, e.g. "Major (Ionian)". */
  scaleName: string;
  /** Spelled scale notes, in degree order. */
  notes: string[];
  /** Semitones from each note to the next: one fewer than the notes. */
  steps: number[];
  /** Empty for scales that aren't 7-note (pentatonics, blues). */
  chords: DiatonicChord[];
}

export const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const LETTER_PC = [0, 2, 4, 5, 7, 9, 11];

const NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
const DEGREE_NAMES = ['Tonic', 'Supertonic', 'Mediant', 'Subdominant', 'Dominant', 'Submediant'];

/**
 * Candidates are deliberately short lists, not all of CHORD_TYPES: searching
 * every type lets sus2/add9 win over the plain triad they share notes with.
 */
const TRIAD_IDS = ['maj', 'min', 'dim', 'aug'];
const QUALITIES: Record<string, string> = { maj: 'Major', min: 'Minor', dim: 'Diminished', aug: 'Augmented' };
const SEVENTH_IDS = ['maj7', '7', 'm7', 'm7b5', 'dim7', 'mMaj7', 'maj7#5'];

function mod7(n: number): number {
  return ((n % 7) + 7) % 7;
}

/** Signed distance from a letter's natural pitch: -1 = flat, +1 = sharp. */
function accidentalDelta(letterIdx: number, pc: PitchClass): number {
  const delta = mod12(pc - LETTER_PC[mod7(letterIdx)]);
  return delta > 6 ? delta - 12 : delta;
}

/** Spell `pc` using a given letter: (letter E, pc 3) -> "Eb". */
export function spellWithLetter(letterIdx: number, pc: PitchClass): string {
  const delta = accidentalDelta(letterIdx, pc);
  return LETTERS[mod7(letterIdx)] + (delta > 0 ? '#'.repeat(delta) : 'b'.repeat(-delta));
}

/**
 * Spell a 7-note scale with one letter per degree, picking the tonic letter that
 * needs the fewest accidentals overall (ties go to sharps, since candidates are
 * tried in letter order). That reproduces the conventional key signatures —
 * Eb major as "Eb F G Ab Bb C D", never the "D# F G G# A# C D" that a single
 * sharps/flats table would give.
 */
function spellHeptatonic(root: PitchClass, intervals: number[]): string[] {
  let best: string[] | null = null;
  let bestCost = Infinity;

  for (let letter = 0; letter < 7; letter++) {
    // A tonic spelled with more than one accidental is never the better reading.
    if (Math.abs(accidentalDelta(letter, root)) > 1) continue;
    const names = intervals.map((iv, degree) => spellWithLetter(letter + degree, mod12(root + iv)));
    const cost = names.reduce((sum, n) => sum + (n.length - 1), 0); // accidental chars
    if (cost < bestCost) {
      best = names;
      bestCost = cost;
    }
  }
  return best ?? intervals.map((iv) => noteName(mod12(root + iv)));
}

/**
 * Spell any scale. One with fewer than seven notes takes the letters of the scale it
 * comes from: C minor pentatonic is C Eb F G Bb, out of C minor. The blues' extra note
 * is that scale's 5th lowered.
 */
function spellScale(root: PitchClass, scale: ScaleType): string[] {
  const whole = scale.within ? getScaleType(scale.within)! : scale;
  const notes = spellHeptatonic(root, whole.intervals);
  if (whole === scale) return notes;
  return scale.intervals.map((iv) => {
    const step = whole.intervals.indexOf(iv);
    if (step >= 0) return notes[step];
    const lowered = whole.intervals.indexOf(iv + 1);
    return spellWithLetter(LETTERS.indexOf(notes[lowered][0]), mod12(root + iv));
  });
}

/** What a key is called: pitch class 10 is Bb major, never A#, but 1 is Db major and C# minor. */
export function tonicName(root: PitchClass, scaleId: string): string {
  const scale = getScaleType(scaleId);
  return scale ? spellScale(root, scale)[0] : noteName(root);
}

/** Find the chord type whose intervals match a signature, within a candidate list. */
function matchChordType(signature: number[], candidateIds: string[]): ChordType | null {
  const want = [...signature].sort((a, b) => a - b).join(',');
  for (const id of candidateIds) {
    const type = getChordType(id);
    if (!type) continue;
    const have = type.intervals
      .map((i) => mod12(i))
      .sort((a, b) => a - b)
      .join(',');
    if (have === want) return type;
  }
  return null;
}

/** A degree in roman numerals, by the quality of the chord on it: "V", "ii", "vii°", "III+". */
function romanNumeral(step: number, chord: number[]): string {
  const numeral = chord.includes(3) ? NUMERALS[step].toLowerCase() : NUMERALS[step];
  return numeral + (chord.includes(6) ? '°' : chord.includes(8) ? '+' : '');
}

/** Stack scale thirds on every degree: indices i, i+2, i+4 (+6 for the seventh). */
function diatonicChords(pcs: PitchClass[], notes: string[], root: PitchClass): DiatonicChord[] {
  return pcs.map((chordRoot, i) => {
    const pick = (offsets: number[]) => offsets.map((o) => pcs[mod7(i + o)]);
    const signature = (members: PitchClass[]) => members.map((pc) => mod12(pc - chordRoot));

    const triad = matchChordType(signature(pick([0, 2, 4])), TRIAD_IDS);
    const seventh = matchChordType(signature(pick([0, 2, 4, 6])), SEVENTH_IDS);

    const rootName = notes[i];

    // The 7th degree is a leading tone only when it's a semitone below the tonic;
    // a whole tone below (natural minor, mixolydian…) is a subtonic.
    const functionName =
      i < DEGREE_NAMES.length
        ? DEGREE_NAMES[i]
        : mod12(chordRoot - root) === 11
          ? 'Leading tone'
          : 'Subtonic';

    return {
      degree: i + 1,
      numeral: romanNumeral(i, triad?.intervals ?? []),
      quality: triad ? QUALITIES[triad.id] : '—',
      rootName,
      triadId: triad ? chordId(chordRoot, triad.id) : '',
      seventhId: seventh ? chordId(chordRoot, seventh.id) : '',
      triadName: triad ? `${rootName}${triad.symbol}` : '—',
      seventhName: seventh ? `${rootName}${seventh.symbol}` : '—',
      triadNotes: [0, 2, 4].map((o) => notes[mod7(i + o)]),
      seventhNote: notes[mod7(i + 6)],
      seventhNotes: [0, 2, 4, 6].map((o) => notes[mod7(i + o)]).join(' '),
      isDominant: seventh?.id === '7',
      functionName,
    };
  });
}

/**
 * Everything worth knowing about a key: its spelled notes and its diatonic
 * chords. Returns null for an unparseable key id; `chords` is empty for scales
 * that don't stack into thirds (pentatonics, blues).
 */
export function keySummary(id: string): KeySummary | null {
  const parsed = parseKeyId(id);
  if (!parsed) return null;

  const { root, scale } = parsed;
  const pcs = scale.intervals.map((i) => mod12(root + i));
  const heptatonic = scale.intervals.length === 7;
  const notes = spellScale(root, scale);

  return {
    tonicName: notes[0],
    scaleName: scale.name,
    notes,
    steps: scale.intervals.slice(1).map((semitone, i) => semitone - scale.intervals[i]),
    chords: heptatonic ? diatonicChords(pcs, notes, root) : [],
  };
}

/** A note of the octave as the root of a chord in a key. */
export interface RootOption {
  /** Semitones above the tonic, 0..11. */
  root: number;
  /** The degree it belongs to: Bb is a lowered 7th in C major. */
  degree: number;
  /** Spelled in the key, e.g. "Bb". */
  name: string;
}

/**
 * Degree each semitone above the tonic is usually heard as when the key doesn't have
 * it: lowered 2nd, 3rd, 6th and 7th, raised 4th, and major where the key is minor.
 */
const USUAL_DEGREE = [1, 2, 2, 3, 3, 4, 4, 5, 6, 6, 7, 7];

/** All twelve roots a chord can have in a key, from the tonic up. Empty without seven notes. */
export function rootsInKey(keyId: string): RootOption[] {
  const key = parseKeyId(keyId);
  const notes = keySummary(keyId)?.notes ?? [];
  if (!key || notes.length !== 7) return [];
  return USUAL_DEGREE.map((usual, root) => {
    const inKey = key.scale.intervals.indexOf(root);
    if (inKey >= 0) return { root, degree: inKey + 1, name: notes[inKey] };
    const pc = mod12(key.root + root);
    const plain = [noteName(pc), noteName(pc, true)];
    // A neighbour's letter, where the usual degree's would give a Cb or a Bbb.
    for (const degree of [usual, usual - 1, usual + 1]) {
      const letter = LETTERS.indexOf(notes[(degree + 6) % 7][0]);
      const name = spellWithLetter(letter, pc);
      if (plain.includes(name)) return { root, degree: ((degree + 6) % 7) + 1, name };
    }
    return { root, degree: usual, name: plain[0] };
  });
}

/**
 * Any chord's numeral in a key, written as in the key's table: counted in its scale, and
 * cased by the chord's own quality, so an E in A minor is V where the table has v. A root
 * outside the key is the degree it is usually heard as, lowered or raised: Bb is bVII in C
 * major. Scales with fewer than seven notes count in the one they come from. Null without a key.
 */
export function chordNumeral(chord: string, keyId: string | null | undefined): string | null {
  const key = keyId ? parseKeyId(keyId) : null;
  const parsed = parseChordId(chord);
  if (!key || !parsed) return null;
  const scale = (key.scale.within ? getScaleType(key.scale.within)! : key.scale).intervals;
  const root = mod12(parsed.root - key.root);

  const inScale = scale.indexOf(root);
  // The blues' extra note is its 5th lowered, as it is spelled.
  const outside = key.scale.intervals.includes(root) ? scale.indexOf(root + 1) : USUAL_DEGREE[root] - 1;
  const step = inScale >= 0 ? inScale : outside;
  const accidental = root < scale[step] ? 'b' : root > scale[step] ? '#' : '';

  // A sus chord has no 3rd to say minor or major: the key's does, if it has the root.
  const { intervals } = parsed.type;
  const suspended = !intervals.includes(3) && !intervals.includes(4);
  const third = inScale >= 0 ? mod12(scale[mod7(step + 2)] - root) : 4;
  return accidental + romanNumeral(step, suspended ? [third] : intervals);
}

/**
 * All twelve notes as a key calls them, by pitch class: its own as it spells them, the
 * rest as they are usually heard in it. Null without a key.
 */
export function noteNamesIn(keyId: string | null | undefined): string[] | null {
  const key = keyId ? parseKeyId(keyId) : null;
  if (!key) return null;
  const names: string[] = [];
  const whole = `${key.root}:${key.scale.within ?? key.scale.id}`;
  for (const { root, name } of rootsInKey(whole)) names[mod12(key.root + root)] = name;
  // The blues' lowered 5th is the key's own, though not of the scale it comes from.
  spellScale(key.root, key.scale).forEach((name, i) => (names[mod12(key.root + key.scale.intervals[i])] = name));
  return names;
}
