/**
 * How a backing track is strummed: which strings each strum of the song's pattern
 * hits, how hard and in what order. Pure — backingPlayer.ts plays it.
 */

import type { StrummingPattern, StrumSlot } from '../types';

export const DEFAULT_BPM = 80;

/** Seconds between neighbouring strings of a strum. */
const RAKE = 0.012;

/** A strum per beat, for songs without a pattern: plain, and it leaves room. */
export const PLAIN_PATTERN: StrummingPattern = {
  slots: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ hit: i % 2 === 0 ? 'down' : null, accent: i === 0 })),
};

/** The song's pattern, or a plain one when it has none or it's still blank. */
export function patternToPlay(pattern: StrummingPattern | undefined): StrummingPattern {
  return pattern?.slots.some((s) => s.hit) ? pattern : PLAIN_PATTERN;
}

/** The tempo to play at. A tempo half-typed in its field must not stall the track. */
export function playedBpm(bpm: number | undefined, speed: number): number {
  return Math.min(400, Math.max(20, bpm || DEFAULT_BPM)) * speed;
}

export interface Stroke {
  stringIndex: number;
  fret: number;
  force: number;
  /** Seconds after the strum begins. */
  delay: number;
  muted: boolean;
}

/** The strings a strum sounds on a fingering, in the order the hand meets them. */
export function strokes(frets: (number | null)[], { hit, accent }: StrumSlot): Stroke[] {
  if (!hit) return [];
  const played = frets.flatMap((fret, stringIndex) => (fret === null ? [] : [{ stringIndex, fret }]));
  // Upstrokes brush the high strings, from the top; the bass is the lowest one alone.
  const met = hit === 'up' ? played.reverse().slice(0, 4) : hit === 'bass' ? played.slice(0, 1) : played;
  const force = (hit === 'up' ? 0.42 : hit === 'bass' ? 0.65 : 0.5) + (accent ? 0.2 : 0);
  return met.map((note, i) => ({ ...note, force, delay: i * RAKE, muted: hit === 'mute' }));
}
