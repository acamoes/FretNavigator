import { create } from 'zustand';
import type { Beat } from '../music-theory';

/** A stretch of the neck, both frets included. */
export interface FretRange {
  from: number;
  to: number;
}

interface PlayerState {
  /** Where the backing track is; null when stopped. */
  at: Beat | null;
  /** Practice speed: a fraction of the song's tempo, which it never changes. */
  speed: number;
  metronome: boolean;
  /** Where target notes show; null = the whole neck. */
  frets: FretRange | null;
}

/** How you are practising right now: not part of any board, and gone on reload. */
export const usePlayer = create<PlayerState>()(() => ({ at: null, speed: 1, metronome: true, frets: null }));
