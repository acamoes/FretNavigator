/**
 * How a backing track goes: which strings each strum of the song's pattern hits, how
 * hard and in what order, the drum beat, the metronome and the tempo. Pure —
 * backingPlayer.ts plays it.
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

/** Practice getting faster by itself: `step` more of the song's tempo `every` so many rounds. */
export interface SpeedUp {
  step: number;
  every: number;
}

/** Practice speed after some rounds of the loop. It climbs as far as the song's own tempo. */
export function practiceSpeed(speed: number, speedUp: SpeedUp | null, rounds: number): number {
  if (!speedUp || speed >= 1) return speed;
  const climbed = speed + speedUp.step * Math.floor(rounds / speedUp.every);
  return Math.min(1, Math.round(climbed * 100) / 100);
}

/** Seconds an eighth note lasts. Swung, the one on the beat takes two thirds of it. */
export function slotSeconds(bpm: number, slot: number, swing: boolean): number {
  const beat = 60 / bpm;
  return beat * (swing ? (slot % 2 === 0 ? 2 / 3 : 1 / 3) : 1 / 2);
}

/** When the metronome clicks: never, on every beat, or on 2 and 4 like a snare. */
export type Metronome = 'off' | 'beats' | 'backbeat';

/** Whether it clicks on a beat (0..3), and how. The count-in always counts all four. */
export function clickOn(metronome: Metronome, countIn: boolean, beat: number): 'strong' | 'weak' | null {
  if (countIn || metronome === 'beats') return beat === 0 ? 'strong' : 'weak';
  return metronome === 'backbeat' && beat % 2 === 1 ? 'weak' : null;
}

/** How loud each part of the backing track is, 0..1. */
export interface Volumes {
  guitar: number;
  metronome: number;
  drums: number;
}

/** Below the guitar you play in audio mode, so what you play stands out over it. */
export const DEFAULT_VOLUMES: Volumes = { guitar: 0.6, metronome: 0.6, drums: 0.6 };

export type Drum = 'kick' | 'snare' | 'hat';

/** A plain rock beat, as the force (0..1) of each drum on each eighth. Swung, it's a shuffle. */
const DRUM_BEAT: Record<Drum, number[]> = {
  kick: [1, 0, 0, 0, 0.9, 0, 0, 0],
  snare: [0, 0, 0.9, 0, 0, 0, 1, 0],
  hat: [0.8, 0.45, 0.7, 0.45, 0.8, 0.45, 0.7, 0.45],
};

/** The drums that sound on an eighth of the bar. */
export function drumHits(slot: number): { drum: Drum; force: number }[] {
  return (Object.keys(DRUM_BEAT) as Drum[])
    .map((drum) => ({ drum, force: DRUM_BEAT[drum][slot] }))
    .filter((hit) => hit.force > 0);
}

export interface Stroke {
  stringIndex: number;
  midi: number;
  force: number;
  /** Seconds after the strum begins. */
  delay: number;
  muted: boolean;
}

/** The strings a strum sounds, in the order the hand meets them. `pitches`: MIDI note per string, null = not played. */
export function strokes(pitches: (number | null)[], { hit, accent }: StrumSlot): Stroke[] {
  if (!hit) return [];
  const played = pitches.flatMap((midi, stringIndex) => (midi === null ? [] : [{ stringIndex, midi }]));
  // Upstrokes brush the high strings, from the top; the bass is the lowest one alone.
  const met = hit === 'up' ? played.reverse().slice(0, 4) : hit === 'bass' ? played.slice(0, 1) : played;
  const force = (hit === 'up' ? 0.42 : hit === 'bass' ? 0.65 : 0.5) + (accent ? 0.2 : 0);
  return met.map((note, i) => ({ ...note, force, delay: i * RAKE, muted: hit === 'mute' }));
}
