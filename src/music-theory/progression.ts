/**
 * The song's progression: which chord each bar holds, which notes to land on in
 * it, and when to show them. Pure — playing it is audio/backingPlayer.ts.
 */

import type { Progression, TargetId } from '../types';
import { chordToneRoles, parseChordId } from './chords';
import { Degree, degreesFrom } from './degrees';
import { keySummary } from './harmony';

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

/** Scale steps up from the chord's root; "new" depends on the chord before it. */
const STEPS: Record<Exclude<TargetId, 'new'>, number[]> = {
  root: [0],
  third: [2],
  fifth: [4],
  seventh: [6],
  guide: [2, 6],
  ninth: [1],
};

export function isTargetId(value: unknown): value is TargetId {
  return TARGETS.some((t) => t.id === value);
}

export function targetLabel(id: TargetId): string {
  return TARGETS.find((t) => t.id === id)!.label;
}

/** A bar of the progression in the song's key. */
export interface BarChord {
  /** Degree of the key, 1..7. */
  degree: number;
  /** Chord id, "<rootPc>:<typeId>". */
  chordId: string;
  /** Spelled as the key spells it, e.g. "Bbmaj7". */
  name: string;
  /** What it is made of, from the root up: 1, 3, 5, and 7 if it is a seventh chord. */
  notes: Degree[];
  /** Which target is in force: the bar's own, or else the progression's. */
  targetId: TargetId;
  /** The notes to land on, labelled by their degree in this chord. */
  targets: Degree[];
  /** Whether chord or target differ from the bar before: if not, nothing to prepare. */
  changes: boolean;
}

/**
 * The chords of a progression, bar by bar. The bar before the first is the last,
 * since it loops. Empty without a key, or in one that doesn't build chords
 * (pentatonics, blues).
 */
export function progressionChords(progression: Progression | undefined, keyId: string | undefined): BarChord[] {
  const inKey = keyId ? (keySummary(keyId)?.chords ?? []) : [];
  if (!progression || !keyId || inKey.length === 0) return [];

  const chords = progression.bars.flatMap((bar) => {
    const chord = inKey[bar.degree - 1];
    if (!chord) return [];
    const seventh = bar.seventh === true && chord.seventhId !== '';
    const chordId = seventh ? chord.seventhId : chord.triadId;
    return {
      degree: bar.degree,
      chordId,
      name: seventh ? chord.seventhName : chord.triadName,
      targetId: bar.target ?? progression.target,
      fromRoot: degreesFrom(parseChordId(chordId)!.root, keyId).degrees,
    };
  });

  return chords.map(({ fromRoot, ...chord }, i) => {
    const before = chords[(i + chords.length - 1) % chords.length];
    const tones = chordToneRoles(chord.chordId);
    return {
      ...chord,
      notes: fromRoot.filter((d) => tones.has(d.pc)),
      targets: targetsOf(chord.chordId, chord.targetId, before.chordId, fromRoot),
      changes: chord.chordId !== before.chordId || chord.targetId !== before.targetId,
    };
  });
}

/** `degrees`: the key's notes from the chord's root up. */
function targetsOf(chordId: string, target: TargetId, beforeId: string, degrees: Degree[]): Degree[] {
  if (target === 'new') {
    const chord = chordToneRoles(chordId);
    const before = chordToneRoles(beforeId);
    return degrees.filter((d) => chord.has(d.pc) && !before.has(d.pc));
  }
  return STEPS[target].map((step) => {
    const degree = degrees[step];
    // An octave up, the 2nd is called the 9th.
    return target === 'ninth' ? { ...degree, label: degree.label.replace('2', '9') } : degree;
  });
}

/** Where a backing track is. */
export interface Beat {
  /** Index of the bar sounding; -1 during the count-in. */
  bar: number;
  /** 0..3. */
  beat: number;
  /** The first bar, first time round: it comes after the count-in, not the last bar. */
  opening: boolean;
}

/** Which bar's target notes to show now: before its chord arrives, or as it does. */
export interface TargetCue {
  bar: number;
  phase: 'coming' | 'landed';
}

/**
 * Targets show for the last two beats before their chord and on its first beat.
 * A bar that changes nothing has none, except after the count-in: the first chord
 * is always worth preparing.
 */
export function targetCue(chords: BarChord[], at: Beat | null): TargetCue | null {
  if (!at || chords.length === 0 || at.beat === 1) return null;
  const phase = at.beat === 0 ? 'landed' : 'coming';
  const bar = phase === 'landed' ? at.bar : (at.bar + 1) % chords.length;
  const chord = chords[bar];
  if (!chord || chord.targets.length === 0) return null;
  const opening = phase === 'landed' ? at.opening : at.bar < 0;
  return chord.changes || opening ? { bar, phase } : null;
}
