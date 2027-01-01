/**
 * Plays a progression in a loop. Notes are scheduled a moment ahead on the audio
 * clock (timers alone would wobble), reading the song afresh for every strum, so
 * edits are heard while it plays. No React.
 */

import { barAfter, BarRange, Beat, getTuning, loopedBars, openStringMidi } from '../music-theory';
import type { StrummingPattern } from '../types';
import { clickOn, drumHits, Metronome, slotSeconds, strokes, Volumes } from './backing';
import { openBacking } from './guitarPlayer';
import type { GuitarId } from './guitars';

export interface Song {
  /** Each bar's fingering, fret per string (null = not played). */
  bars: (number | null)[][];
  /** The bars that loop; null = all of them. */
  loop: BarRange | null;
  pattern: StrummingPattern;
  /** The tempo on a round of the loop, counting from 0: practice may speed up. */
  bpm: (round: number) => number;
  swing: boolean;
  drums: boolean;
  metronome: Metronome;
  volumes: Volumes;
  /** A guitar that has loaded. */
  guitar: GuitarId;
}

export interface Playing {
  /** Go to a bar when the one sounding ends, so the beat isn't broken. */
  jump: (bar: number) => void;
  stop: () => void;
}

/** Eighth notes in a bar, like the strumming pattern's slots. */
const SLOTS = 8;
/** Seconds scheduled ahead, and between checks. */
const AHEAD = 0.2;
const CHECK_EVERY = 0.025;

/** Chord fingerings are E Standard; fretboards show sounding pitches, so they agree. */
const TUNING = getTuning('standard')!;

/** Count one bar in, play from `start`, and loop until stopped. */
export function playBacking(readSong: () => Song, onBeat: (beat: Beat) => void, start: number): Playing {
  const backing = openBacking(readSong().volumes);
  let bar = -1;
  let slot = 0;
  let round = 0;
  let opening = true;
  /** The bar to go to instead of the one that follows. */
  let jumpTo: number | null = start;
  let at = backing.now() + 0.1;
  let sounding = '';
  /** Beats scheduled but not heard yet, and the last one heard. */
  let ahead: { at: number; beat: Beat }[] = [];
  let heard: Beat | undefined;

  const scheduleSlot = () => {
    const { bars, loop, pattern, bpm, swing, drums, metronome, guitar } = readSong();
    if (bars.length === 0) return;
    const range = loopedBars(loop, bars.length);
    // Bars may have been removed since the last strum.
    if (bar >= bars.length) bar = range.from;
    const next = jumpTo !== null && jumpTo < bars.length ? jumpTo : bar < 0 ? range.from : barAfter(bar, bars.length, range);

    if (slot % 2 === 0) {
      const beat = slot / 2;
      ahead.push({ at, beat: { bar, beat, next, opening, round } });
      const click = clickOn(metronome, bar < 0, beat);
      if (click) backing.click(at, click === 'strong');
    }
    if (bar >= 0) {
      const frets = bars[bar];
      const fingering = frets.join();
      if (fingering !== sounding) backing.dampAt(at);
      sounding = fingering;
      for (const { stringIndex, fret, force, delay, muted } of strokes(frets, pattern.slots[slot] ?? { hit: null })) {
        backing.play(guitar, { stringIndex, midi: openStringMidi(TUNING, stringIndex) + fret, force, at: at + delay, muted });
      }
      if (drums) for (const { drum, force } of drumHits(slot)) backing.drum(drum, force, at);
    }

    at += slotSeconds(bpm(round), slot, swing);
    slot++;
    if (slot === SLOTS) {
      if (bar === range.to) round++;
      opening = jumpTo !== null;
      bar = next;
      jumpTo = null;
      slot = 0;
    }
  };

  const schedule = () => {
    backing.setVolumes(readSong().volumes);
    // After the computer slept or the tab stalled: carry on from here, without a
    // burst of everything missed.
    if (at < backing.now()) at = backing.now() + 0.05;
    const until = backing.now() + AHEAD;
    while (at < until && readSong().bars.length > 0) scheduleSlot();
  };
  schedule();
  const timer = setInterval(schedule, CHECK_EVERY * 1000);

  let frame = requestAnimationFrame(function show() {
    const before = heard;
    while (ahead.length > 0 && ahead[0].at <= backing.heard()) heard = ahead.shift()!.beat;
    if (heard && heard !== before) onBeat(heard);
    frame = requestAnimationFrame(show);
  });

  return {
    jump: (to) => {
      jumpTo = to;
      // Show it as the next bar right away, not from the next beat on.
      const redirect = (beat: Beat) => (beat.bar === bar ? { ...beat, next: to } : beat);
      ahead = ahead.map((a) => ({ ...a, beat: redirect(a.beat) }));
      if (heard && heard.bar === bar) onBeat((heard = redirect(heard)));
    },
    stop: () => {
      clearInterval(timer);
      cancelAnimationFrame(frame);
      backing.close();
    },
  };
}
