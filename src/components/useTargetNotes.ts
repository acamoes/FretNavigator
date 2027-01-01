import { useMemo } from 'react';
import { BarChord, progressionChords, targetCue } from '../music-theory';
import { usePlayer } from '../store/usePlayer';
import { Board } from '../types';
import type { BuildOptions } from './fretboardLayout';

/** The board's progression in its key; empty when it has none, or its key builds no chords. */
export function useProgressionChords(board: Board | undefined): BarChord[] {
  const progression = board?.progression;
  const keyId = board?.keyId;
  return useMemo(() => progressionChords(progression, keyId), [progression, keyId]);
}

/** The same as it is being played: what comes before a bar depends on which ones loop. */
export function useLoopedChords({ progression, keyId }: Board): BarChord[] {
  const loop = usePlayer((s) => s.loop);
  return useMemo(() => progressionChords(progression, keyId, loop), [progression, keyId, loop]);
}

/** What the backing track shows on the board's fretboards right now, if anything. */
export function useTargetNotes(board: Board): Pick<BuildOptions, 'target' | 'sounding'> {
  const chords = useLoopedChords(board);
  const frets = usePlayer((s) => s.frets);
  // Plain values, not the cue itself: a new object per beat would redraw every beat.
  const bar = usePlayer((s) => targetCue(chords, s.at, s.lead)?.bar);
  const phase = usePlayer((s) => targetCue(chords, s.at, s.lead)?.phase);
  const followed = usePlayer((s) => (s.follow ? s.at?.bar : undefined));
  return useMemo(() => {
    const sounding = followed === undefined ? undefined : chords[followed]?.notes;
    return {
      target: bar === undefined || !phase ? undefined : { notes: chords[bar].targets, phase, frets },
      sounding: sounding && { notes: sounding, frets },
    };
  }, [chords, bar, phase, followed, frets]);
}
