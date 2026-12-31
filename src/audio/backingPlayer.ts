/**
 * Plays a progression in a loop. Notes are scheduled a moment ahead on the audio
 * clock (timers alone would wobble), reading the song afresh for every strum, so
 * edits are heard while it plays. No React.
 */

import { BarChord, Beat, chordShape, getTuning, openStringMidi } from '../music-theory';
import type { StrummingPattern } from '../types';
import { strokes } from './backing';
import { openBacking } from './guitarPlayer';
import type { GuitarId } from './guitars';

export interface Song {
  chords: BarChord[];
  pattern: StrummingPattern;
  bpm: number;
  metronome: boolean;
  /** A guitar that has loaded. */
  guitar: GuitarId;
}

/** Eighth notes in a bar, like the strumming pattern's slots. */
const SLOTS = 8;
/** Seconds scheduled ahead, and between checks. */
const AHEAD = 0.2;
const CHECK_EVERY = 0.025;

/** Chord fingerings are E Standard; fretboards show sounding pitches, so they agree. */
const TUNING = getTuning('standard')!;

/** Count one bar in, then loop until the returned function is called. */
export function playBacking(readSong: () => Song, onBeat: (beat: Beat) => void): () => void {
  const backing = openBacking();
  let next = { bar: -1, slot: 0, opening: true };
  let at = backing.now() + 0.1;
  let sounding = '';
  /** Beats scheduled but not heard yet. */
  const ahead: { at: number; beat: Beat }[] = [];

  const scheduleSlot = () => {
    const { chords, pattern, bpm, metronome, guitar } = readSong();
    if (chords.length === 0) return;
    // Bars may have been removed since the last strum.
    if (next.bar >= chords.length) next.bar = 0;
    const { bar, slot, opening } = next;

    if (slot % 2 === 0) {
      ahead.push({ at, beat: { bar, beat: slot / 2, opening } });
      if (metronome || bar < 0) backing.click(at, slot === 0);
    }
    if (bar >= 0) {
      const { chordId } = chords[bar];
      if (chordId !== sounding) backing.dampAt(at);
      sounding = chordId;
      const strum = strokes(chordShape(chordId)?.frets ?? [], pattern.slots[slot] ?? { hit: null });
      for (const { stringIndex, fret, force, delay, muted } of strum) {
        backing.play(guitar, { stringIndex, midi: openStringMidi(TUNING, stringIndex) + fret, force, at: at + delay, muted });
      }
    }

    at += 60 / bpm / 2;
    next =
      slot + 1 < SLOTS
        ? { bar, slot: slot + 1, opening }
        : { bar: (bar + 1) % chords.length, slot: 0, opening: bar < 0 };
  };

  const schedule = () => {
    // After the computer slept or the tab stalled: carry on from here, without a
    // burst of everything missed.
    if (at < backing.now()) at = backing.now() + 0.05;
    const until = backing.now() + AHEAD;
    while (at < until && readSong().chords.length > 0) scheduleSlot();
  };
  schedule();
  const timer = setInterval(schedule, CHECK_EVERY * 1000);

  let frame = requestAnimationFrame(function show() {
    let heard: Beat | undefined;
    while (ahead.length > 0 && ahead[0].at <= backing.heard()) heard = ahead.shift()!.beat;
    if (heard) onBeat(heard);
    frame = requestAnimationFrame(show);
  });

  return () => {
    clearInterval(timer);
    cancelAnimationFrame(frame);
    backing.close();
  };
}
