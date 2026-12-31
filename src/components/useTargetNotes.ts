import { useMemo } from 'react';
import { BarChord, progressionChords, targetCue } from '../music-theory';
import { usePlayer } from '../store/usePlayer';
import { Board } from '../types';
import { TargetView } from './fretboardLayout';

/** The board's progression in its key; empty when it has none, or its key builds no chords. */
export function useProgressionChords(board: Board | undefined): BarChord[] {
  const progression = board?.progression;
  const keyId = board?.keyId;
  return useMemo(() => progressionChords(progression, keyId), [progression, keyId]);
}

/** The target notes to show on the board's fretboards right now, if any. */
export function useTargetNotes(board: Board): TargetView | undefined {
  const chords = useProgressionChords(board);
  const frets = usePlayer((s) => s.frets);
  // Plain values, not the cue itself: a new object per beat would redraw every beat.
  const bar = usePlayer((s) => targetCue(chords, s.at)?.bar);
  const phase = usePlayer((s) => targetCue(chords, s.at)?.phase);
  return useMemo(
    () => (bar === undefined || !phase ? undefined : { notes: chords[bar].targets, phase, frets }),
    [chords, bar, phase, frets],
  );
}
