import { create } from 'zustand';
import { Metronome, practiceSpeed, SpeedUp } from '../audio/backing';
import { BarRange, Beat, DEFAULT_LEAD, Lead } from '../music-theory';

/** A stretch of the neck, both frets included. */
export interface FretRange {
  from: number;
  to: number;
}

interface PlayerState {
  /** The fretboard played last, or playing: the settings are shown on it. Null = none yet. */
  fretboardId: string | null;
  /** The bar whose notes are being chosen, by clicking on its fretboard. */
  editing: { fretboardId: string; bar: number } | null;
  /** Where the backing track is; null when stopped. */
  at: Beat | null;
  /** The bars that loop, of that fretboard; null = all of them. */
  loop: BarRange | null;
  /** Practice speed: a fraction of the song's tempo, which it never changes. */
  speed: number;
  /** How `speed` climbs as the loop goes round; null = it stays. */
  speedUp: SpeedUp | null;
  /** The round `speed` was chosen on, which it climbs from. */
  speedFrom: number;
  metronome: Metronome;
  /** Beats before its chord that a target note appears. */
  lead: Lead;
  /** Show the notes of the chord sounding, besides the target notes. */
  follow: boolean;
  /** Ring the notes of the chord sounding, leaving what each one shows as it is. */
  highlight: boolean;
  /** Where the notes to play show; null = the whole neck. */
  frets: FretRange | null;
}

/** How you are practising right now: not part of any board, and gone on reload. */
export const usePlayer = create<PlayerState>()(() => ({
  fretboardId: null,
  editing: null,
  at: null,
  loop: null,
  speed: 1,
  speedUp: null,
  speedFrom: 0,
  metronome: 'beats',
  lead: DEFAULT_LEAD,
  follow: false,
  highlight: false,
  frets: null,
}));

/** Choose a speed, or how it climbs, from now on: rounds already played don't count. */
export function setSpeed(patch: Partial<Pick<PlayerState, 'speed' | 'speedUp'>>): void {
  usePlayer.setState((s) => ({ ...patch, speedFrom: s.at?.round ?? 0 }));
}

/** The speed on a given round, now by default. */
export function speedOn(s: PlayerState, round = s.at?.round ?? 0): number {
  return practiceSpeed(s.speed, s.speedUp, round - s.speedFrom);
}
