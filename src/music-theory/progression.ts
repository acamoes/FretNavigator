/**
 * A fretboard's progression: which chord the notes of each bar make, which notes to
 * land on in it, and when to show them. Pure — playing it is audio/backingPlayer.ts.
 */

import type { Fretboard, FretPosition, ProgressionBar, TargetId } from '../types';
import { readChord } from './chordFinder';
import { chordToneRoles, parseChordId } from './chords';
import { Degree, degreesOver } from './degrees';
import { getTuning, openStringMidi, soundingFret } from './fretboard';
import { keySummary, LETTERS, spellWithLetter } from './harmony';
import { INTERVALS } from './intervals';
import { mod12, noteName, PitchClass } from './notes';
import { getScaleType, parseKeyId } from './scales';

/** Bars in a progression, whether or not they have notes. */
export const BARS = 4;

/** Most notes a bar takes. */
export const MAX_NOTES = 4;

export const DEFAULT_TARGET: TargetId = 'third';

export interface TargetOption {
  id: TargetId;
  label: string;
  /** What practising it is good for. */
  hint: string;
}

/** The target notes on offer, in picker order. */
export const TARGETS: TargetOption[] = [
  { id: 'root', label: 'Root', hint: 'The safest landing' },
  { id: 'third', label: '3rd', hint: 'Says whether the chord is major or minor' },
  { id: 'fifth', label: '5th', hint: 'Stable and neutral' },
  { id: 'seventh', label: '7th', hint: 'The jazz and blues color' },
  { id: 'guide', label: '3rd + 7th', hint: 'Guide tones: the two notes that define the chord' },
  { id: 'ninth', label: '9th', hint: 'A melodic tension; b9 on some degrees' },
  { id: 'new', label: 'New notes', hint: 'Only the notes the chord before did not have' },
];

export function isTargetId(value: unknown): value is TargetId {
  return TARGETS.some((t) => t.id === value);
}

export function targetLabel(id: TargetId): string {
  return TARGETS.find((t) => t.id === id)!.label;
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

/** A note chosen for a bar, as it sounds. */
export interface BarNote extends FretPosition {
  midi: number;
  pc: PitchClass;
  /** Its name, spelled as the bar's chord spells it. */
  note: string;
  /** What it is in the bar's chord; absent while there is none. */
  degree?: Degree;
}

/** A bar of the progression with notes in it. */
export interface BarChord {
  /** The notes chosen, from the lowest up. */
  notes: BarNote[];
  /** Chord id, "<rootPc>:<typeId>"; null while the notes don't make one. */
  chordId: string | null;
  /** Spelled as the key spells it, e.g. "Bbmaj7"; "?" without a chord. */
  name: string;
  /** The chords the notes can be, likeliest first. */
  options: { id: string; name: string }[];
  /** What the chord is made of, from its root up, chosen or not. Empty without one. */
  tones: Degree[];
  /** Which target is in force: the bar's own, or else the progression's. */
  targetId: TargetId;
  /** The notes to land on, labelled by their degree in this chord. None without one. */
  targets: Degree[];
  /** Whether chord or target differ from the bar before: if not, nothing to prepare. */
  changes: boolean;
}

/** A stretch of the progression, both bars included. */
export interface BarRange {
  from: number;
  to: number;
}

/** The bars that play: those with notes. */
export function filledBars(chords: unknown[]): number[] {
  return chords.flatMap((chord, i) => (chord ? [i] : []));
}

/** The bars that loop, out of those that play: the chosen stretch's, or all if it has none. */
export function loopedBars(filled: number[], loop: BarRange | null | undefined): number[] {
  const within = loop ? filled.filter((bar) => bar >= loop.from && bar <= loop.to) : filled;
  return within.length > 0 ? within : filled;
}

/**
 * The bar after another. Only the last bar of the loop goes back to its first, so
 * starting outside the loop plays on until it gets there.
 */
export function barAfter(bar: number, filled: number[], looped: number[]): number {
  return bar === looped[looped.length - 1] ? looped[0] : (filled.find((b) => b > bar) ?? filled[0]);
}

/** What the notes of a bar are read from: the neck they are on and its key. */
export type Neck = Pick<Fretboard, 'tuningId' | 'numFrets' | 'capo' | 'preferFlats' | 'keyId' | 'progression'>;

/**
 * The bars of a fretboard's progression, in place; null = nothing to play. The bar
 * before the loop's first is its last. Notes the neck doesn't have for now, past its
 * last fret or behind the capo, don't count.
 */
export function progressionChords(
  neck: Neck,
  songKeyId?: string | null,
  loop?: BarRange | null,
): (BarChord | null)[] {
  const { progression } = neck;
  if (!progression) return Array<null>(BARS).fill(null);
  const names = [neck.keyId, songKeyId].map(namesInKey).find((n) => n !== null) ?? namesWithoutKey(neck.preferFlats);

  const chords = progression.bars.map((bar) => readBar(bar, neck, names));
  const filled = filledBars(chords);
  const looped = loopedBars(filled, loop);
  const targetIn = (bar: number) => progression.bars[bar].target ?? progression.target;
  return chords.map((chord, i) => {
    if (!chord) return null;
    const { degrees, ...rest } = chord;
    const previous = filled[(filled.indexOf(i) + filled.length - 1) % filled.length];
    const b = i === looped[0] ? looped[looped.length - 1] : previous;
    const before = { ...chords[b]!, targetId: targetIn(b) };
    const targetId = targetIn(i);
    return {
      ...rest,
      targetId,
      targets: degrees ? targetsOf(targetId, chord.tones, degrees, notesOf(before)) : [],
      changes: differ({ ...chord, targetId }, before),
    };
  });
}

/** A bar before knowing what comes before it. `degrees` are the seven notes over its chord. */
type ReadBar = Omit<BarChord, 'targetId' | 'targets' | 'changes'> & { degrees?: Degree[] };

function readBar(bar: ProgressionBar, neck: Neck, names: Names): ReadBar | null {
  const tuning = getTuning(neck.tuningId) ?? getTuning('standard')!;
  const heard = bar.notes
    .filter(
      ({ stringIndex, fret }) =>
        stringIndex < tuning.strings.length && fret <= neck.numFrets && (fret === 0 || fret >= neck.capo),
    )
    .map(({ stringIndex, fret }) => {
      const midi = openStringMidi(tuning, stringIndex) + soundingFret(fret, neck.capo);
      return { stringIndex, fret, midi, pc: mod12(midi) };
    })
    .sort((a, b) => a.midi - b.midi);
  if (heard.length === 0) return null;

  const { likeliest, options } = readChord(heard.map((n) => n.pc));
  const chordId = bar.chordId && options.includes(bar.chordId) ? bar.chordId : likeliest;
  const chordName = (id: string) => {
    const { root, type } = parseChordId(id)!;
    return names.of(root) + type.symbol;
  };
  const read = { chordId, options: options.map((id) => ({ id, name: chordName(id) })) };
  if (!chordId) {
    return { ...read, name: '?', tones: [], notes: heard.map((n) => ({ ...n, note: names.of(n.pc) })) };
  }

  const { degrees, tones } = ninthsNamed(chordId, names.over(chordId));
  const notes = heard.map((n) => {
    // A chord chosen by hand may not have them all.
    const degree = degrees.find((d) => d.pc === n.pc) ?? degreeOutside(n.pc, chordId, names);
    return { ...n, note: degree.note, degree };
  });
  return { ...read, name: chordName(chordId), notes, tones, degrees };
}

function degreeOutside(pc: PitchClass, chordId: string, names: Names): Degree {
  const { label, color, stroke } = INTERVALS[mod12(pc - parseChordId(chordId)!.root)];
  return { pc, label, note: names.of(pc), color, stroke };
}

/** In a chord that has its 3rd as well, the 2nd is called the 9th. */
function ninthsNamed(chordId: string, over: ReturnType<typeof degreesOver>): ReturnType<typeof degreesOver> {
  const { intervals } = parseChordId(chordId)!.type;
  if (!intervals.includes(2) || !(intervals.includes(3) || intervals.includes(4))) return over;
  const name = (d: Degree, second: Degree) => (d.pc === second.pc ? asNinth(d) : d);
  return {
    degrees: over.degrees.map((d) => name(d, over.degrees[1])),
    tones: over.tones.map((d) => name(d, over.degrees[1])),
  };
}

function asNinth(second: Degree): Degree {
  return { ...second, label: second.label.replace('2', '9') };
}

/** How notes are called, and which seven go over a chord. */
interface Names {
  of: (pc: PitchClass) => string;
  over: (chordId: string) => ReturnType<typeof degreesOver>;
}

/** As a key has them; null if it isn't one of seven notes. */
function namesInKey(keyId: string | null | undefined): Names | null {
  const key = keyId ? parseKeyId(keyId) : null;
  const roots = key ? rootsInKey(keyId!) : [];
  if (!key || roots.length === 0) return null;
  const keyNotes = key.scale.intervals.map((i) => ({ pc: mod12(key.root + i), note: roots[i].name }));
  const rootAt = (pc: PitchClass) => roots[mod12(pc - key.root)];
  return {
    of: (pc) => rootAt(pc).name,
    over: (id) => {
      const { degree, name } = rootAt(parseChordId(id)!.root);
      return degreesOver(id, degree, name, keyNotes);
    },
  };
}

/** Without a key: over a chord go the notes of its own major or minor scale. */
function namesWithoutKey(preferFlats: boolean): Names {
  const of = (pc: PitchClass) => noteName(pc, preferFlats);
  return {
    of,
    over: (id) => {
      const { root, type } = parseChordId(id)!;
      const scale = getScaleType(type.intervals.includes(3) ? 'minor' : 'major')!;
      const scaleNotes = scale.intervals.map((i) => ({ pc: mod12(root + i), note: '' }));
      const { degrees, tones } = degreesOver(id, 1, of(root), scaleNotes);
      const name = (d: Degree) => ({ ...d, note: of(d.pc) });
      return { degrees: degrees.map(name), tones: tones.map(name) };
    },
  };
}

/** The notes a bar already had: its chord's, or those chosen while it has no chord. */
function notesOf(bar: ReadBar): Set<PitchClass> {
  return new Set(bar.chordId ? chordToneRoles(bar.chordId).keys() : bar.notes.map((n) => n.pc));
}

/** Whether going from one bar to the other gives something to prepare. */
function differ(a: Pick<BarChord, 'chordId' | 'targetId'>, b: Pick<BarChord, 'chordId' | 'targetId'>): boolean {
  return a.chordId !== b.chordId || a.targetId !== b.targetId;
}

/** `tones` are the chord's notes; `degrees` the seven from its root up (see `degreesOver`). */
function targetsOf(target: TargetId, tones: Degree[], degrees: Degree[], before: Set<PitchClass>): Degree[] {
  // In a sus chord, the note it has in place of its 3rd.
  const third = tones.find((t) => t.pc === degrees[2].pc) ?? tones[1];
  switch (target) {
    case 'root':
      return [degrees[0]];
    case 'third':
      return [third];
    case 'fifth':
      return [degrees[4]];
    case 'seventh':
      return [degrees[6]];
    case 'guide':
      return [third, degrees[6]];
    case 'ninth':
      return [asNinth(degrees[1])];
    case 'new':
      return tones.filter((d) => !before.has(d.pc));
  }
}

/** Where a backing track is. */
export interface Beat {
  /** Index of the bar sounding; -1 during the count-in. */
  bar: number;
  /** 0..3. */
  beat: number;
  /** Index of the bar that comes after this one. */
  next: number;
  /** The bar was jumped to, or is the first after the count-in: it follows no other. */
  opening: boolean;
  /** Times the loop has been played through. */
  round: number;
}

/** Which bar's target notes to show now: before its chord arrives, or as it does. */
export interface TargetCue {
  bar: number;
  phase: 'coming' | 'landed';
}

/** Beats before its chord that a target can appear. */
export const LEADS = [1, 2, 3] as const;
export type Lead = (typeof LEADS)[number];
export const DEFAULT_LEAD: Lead = 2;

/**
 * Targets show for the last beats before their chord (`lead` of them) and on its
 * first beat. A bar that changes nothing has none, except after the count-in or a
 * jump: the first chord is always worth preparing.
 */
export function targetCue(chords: (BarChord | null)[], at: Beat | null, lead: Lead = DEFAULT_LEAD): TargetCue | null {
  if (!at) return null;
  const landed = at.beat === 0;
  if (!landed && at.beat < 4 - lead) return null;
  const bar = landed ? at.bar : at.next;
  const chord = chords[bar];
  if (!chord || chord.targets.length === 0) return null;
  const sounding = chords[at.bar];
  const changes = landed ? at.opening || chord.changes : !sounding || differ(chord, sounding);
  return changes ? { bar, phase: landed ? 'landed' : 'coming' } : null;
}
