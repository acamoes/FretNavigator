/**
 * The song's progression: which chord each bar holds, which notes to land on in
 * it, and when to show them. Pure — playing it is audio/backingPlayer.ts.
 */

import type { Progression, TargetId } from '../types';
import { chordId, chordToneRoles, getChordType } from './chords';
import { Degree, degreesOver } from './degrees';
import { keySummary, LETTERS, spellWithLetter } from './harmony';
import { mod12, noteName } from './notes';
import { parseKeyId } from './scales';

/** Longest progression: enough for a 12-bar blues or an A and a B part. */
export const MAX_BARS = 16;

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

/** A bar of the progression in the song's key. */
export interface BarChord {
  /** Degree of the key it stands on, 1..7. */
  degree: number;
  /** Chord id, "<rootPc>:<typeId>". */
  chordId: string;
  /** Spelled as the key spells it, e.g. "Bbmaj7". */
  name: string;
  /** What it is made of, from the root up: 1, 3, 5, and 7 if it is a seventh chord. */
  notes: Degree[];
  /** Whether it is a chord the key doesn't build (`ProgressionBar.outside`). */
  outside: boolean;
  /** Which target is in force: the bar's own, or else the progression's. */
  targetId: TargetId;
  /** The notes to land on, labelled by their degree in this chord. */
  targets: Degree[];
  /** Whether chord or target differ from the bar before: if not, nothing to prepare. */
  changes: boolean;
}

/** A stretch of the progression, both bars included. */
export interface BarRange {
  from: number;
  to: number;
}

/** The bars that loop: the chosen stretch, as far as it still exists, or else all of them. */
export function loopedBars(loop: BarRange | null | undefined, count: number): BarRange {
  const last = count - 1;
  return loop && loop.from <= last ? { from: loop.from, to: Math.min(loop.to, last) } : { from: 0, to: last };
}

/**
 * The bar after another. Only the last bar of the loop goes back to its first, so
 * starting outside the loop plays on until it gets there.
 */
export function barAfter(bar: number, count: number, loop: BarRange): number {
  return bar === loop.to ? loop.from : (bar + 1) % count;
}

/**
 * The chords of a progression, bar by bar. The bar before the loop's first is its
 * last. Empty without a key, or in one that doesn't build chords (pentatonics, blues).
 */
export function progressionChords(
  progression: Progression | undefined,
  keyId: string | undefined,
  loop?: BarRange | null,
): BarChord[] {
  const key = keyId ? parseKeyId(keyId) : null;
  const summary = key && keySummary(keyId!);
  if (!progression || !key || !summary || summary.chords.length === 0) return [];
  const keyNotes = summary.notes.map((note, i) => ({ pc: mod12(key.root + key.scale.intervals[i]), note }));
  const roots = rootsInKey(keyId!);

  const chords = progression.bars.flatMap((bar) => {
    const targetId = bar.target ?? progression.target;
    if (bar.outside) {
      const { root, type } = bar.outside;
      const { degree, name } = roots[root];
      const id = chordId(key.root + root, type);
      const symbol = getChordType(type)?.symbol ?? '';
      const over = degreesOver(id, degree, name, keyNotes);
      return { degree, chordId: id, name: name + symbol, outside: true, targetId, ...over };
    }
    const chord = summary.chords[bar.degree - 1];
    if (!chord) return [];
    const seventh = bar.seventh === true && chord.seventhId !== '';
    const id = seventh ? chord.seventhId : chord.triadId;
    return {
      degree: bar.degree,
      chordId: id,
      name: seventh ? chord.seventhName : chord.triadName,
      outside: false,
      targetId,
      ...degreesOver(id, bar.degree, chord.rootName, keyNotes),
    };
  });

  const looped = loopedBars(loop, chords.length);
  return chords.map(({ degrees, tones, ...chord }, i) => {
    const before = chords[i === looped.from ? looped.to : (i + chords.length - 1) % chords.length];
    return {
      ...chord,
      notes: tones,
      targets: targetsOf(chord.targetId, tones, degrees, before.chordId),
      changes: differ(chord, before),
    };
  });
}

/** Whether going from one bar to the other gives something to prepare. */
function differ(a: Pick<BarChord, 'chordId' | 'targetId'>, b: Pick<BarChord, 'chordId' | 'targetId'>): boolean {
  return a.chordId !== b.chordId || a.targetId !== b.targetId;
}

/** `tones` are the chord's notes; `degrees` the seven from its root up (see `degreesOver`). */
function targetsOf(target: TargetId, tones: Degree[], degrees: Degree[], beforeId: string): Degree[] {
  // In a sus chord, the note it has in place of its 3rd.
  const third = tones[1];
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
      // An octave up, the 2nd is called the 9th.
      return [{ ...degrees[1], label: degrees[1].label.replace('2', '9') }];
    case 'new': {
      const before = chordToneRoles(beforeId);
      return tones.filter((d) => !before.has(d.pc));
    }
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
export function targetCue(chords: BarChord[], at: Beat | null, lead: Lead = DEFAULT_LEAD): TargetCue | null {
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
