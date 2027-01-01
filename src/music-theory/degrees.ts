/**
 * Reading a key from one of its notes: which notes to show from a root, what
 * degree each one is, and whether that root is major or minor there. Shared by
 * the interval peek, Intervals mode and the interval brush, so they agree.
 */

import { ChordType, parseChordId } from './chords';
import { keySummary, LETTERS, spellWithLetter } from './harmony';
import { DEGREE_COLORS, INTERVALS } from './intervals';
import { mod12, noteName, PitchClass } from './notes';
import { getScaleType, parseKeyId } from './scales';

export interface Degree {
  pc: PitchClass;
  /** "R", "2", "b3", "#4"… */
  label: string;
  /** The note's name, spelled as the key spells it. */
  note: string;
  /** Its degree's color, and the outline that goes with it. */
  color: string;
  stroke: string;
}

export interface RootReading {
  /** The key's notes from the root up; the root is always there, in the key or not. */
  degrees: Degree[];
  /** The key they come from, e.g. "D Natural Minor"; null = no key, the major scale. */
  keyName: string | null;
  /** Whether the root is a note of the key (true without one). */
  inKey: boolean;
  /**
   * "Major", "Minor", "Diminished" or "Augmented": the triad the key builds on the
   * root or, in scales that don't build triads, its third. Null when neither says.
   */
  quality: string | null;
}

const MAJOR = getScaleType('major')!.intervals;

/**
 * The notes of a key counted from `root`. Seven-note keys give each note its own
 * degree number, so an augmented 4th reads "#4" and a diminished 5th "b5"; with a
 * root outside the key, or a pentatonic or blues key, intervals keep their usual
 * names (`INTERVALS`). Without a key: the major scale of the root.
 */
export function degreesFrom(root: PitchClass, keyId: string | null, preferFlats = false): RootReading {
  const key = keyId ? parseKeyId(keyId) : null;
  const summary = key && keySummary(keyId!);
  const spelled = new Map(summary ? key.scale.intervals.map((iv, i) => [mod12(key.root + iv), summary.notes[i]]) : []);

  const inKey = !key || spelled.has(root);
  const semitones = key
    ? [...new Set([root, ...spelled.keys()])].map((pc) => mod12(pc - root)).sort((a, b) => a - b)
    : MAJOR;
  const byPosition = inKey && semitones.length === 7;

  const degrees = semitones.map((semitone, i): Degree => {
    const pc = mod12(root + semitone);
    const note = spelled.get(pc) ?? noteName(pc, preferFlats);
    if (!byPosition) {
      const { label, color, stroke } = INTERVALS[semitone];
      return { pc, label, note, color, stroke };
    }
    const altered = semitone - MAJOR[i];
    const accidental = altered < 0 ? 'b'.repeat(-altered) : '#'.repeat(altered);
    return { pc, label: i === 0 ? 'R' : `${accidental}${i + 1}`, note, ...DEGREE_COLORS[i] };
  });

  return {
    degrees,
    // "Natural Minor (Aeolian)" → "Natural Minor"
    keyName: summary ? `${summary.tonicName} ${summary.scaleName.replace(/ \(.*\)$/, '')}` : null,
    inKey,
    quality: key && inKey ? qualityOf(root, keyId!, semitones) : null,
  };
}

/** Which step up from its root each of a chord's notes is: its 3rd is 2 steps up. */
const STEP_OF_SEMITONE = [0, 1, 1, 2, 2, 3, 4, 4, 4, 5, 6, 6];

function stepOf(semitone: number, type: ChordType): number {
  // A diminished 7th sounds like a 6th, but it is the chord's 7th.
  return type.id === 'dim7' && semitone === 9 ? 6 : STEP_OF_SEMITONE[semitone];
}

/** The note `steps` letters above a spelled one, in plain names rather than double accidentals. */
function spellAbove(root: string, steps: number, pc: PitchClass): string {
  const name = spellWithLetter(LETTERS.indexOf(root[0]) + steps, pc);
  return name.length > 2 ? noteName(pc, root.includes('b')) : name;
}

/**
 * The seven notes to think of over a chord, from its root up: the chord's own, and
 * the key's on the steps it doesn't have. `degree` is the one the chord stands on and
 * `rootName` how its root is spelled; over a chord the key builds, all seven are the key's.
 * `keyNotes` are those of a seven-note key, from its tonic up. `tones` are the chord's alone.
 */
export function degreesOver(
  chordId: string,
  degree: number,
  rootName: string,
  keyNotes: Pick<Degree, 'pc' | 'note'>[],
): { degrees: Degree[]; tones: Degree[] } {
  const { root, type } = parseChordId(chordId)!;
  const own = new Map(type.intervals.map((semitone) => [stepOf(semitone, type), semitone]));

  const degrees = MAJOR.map((natural, step): Degree => {
    const inKey = keyNotes[(degree - 1 + step) % 7];
    const semitone = own.get(step);
    const pc = semitone === undefined ? inKey.pc : mod12(root + semitone);
    const altered = mod12(pc - root - natural + 6) - 6;
    const accidental = altered < 0 ? 'b'.repeat(-altered) : '#'.repeat(altered);
    return {
      pc,
      label: step === 0 ? 'R' : `${accidental}${step + 1}`,
      note: pc === inKey.pc ? inKey.note : spellAbove(rootName, step, pc),
      ...DEGREE_COLORS[step],
    };
  });
  return { degrees, tones: degrees.filter((_, step) => own.has(step)) };
}

function qualityOf(root: PitchClass, keyId: string, semitones: number[]): string | null {
  const chord = keySummary(keyId)!.chords.find((c) => parseChordId(c.triadId)?.root === root);
  if (chord) return chord.quality;
  const major = semitones.includes(4);
  const minor = semitones.includes(3);
  return major === minor ? null : major ? 'Major' : 'Minor';
}
