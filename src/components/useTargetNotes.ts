import { useMemo } from 'react';
import { BarChord, progressionChords, targetCue } from '../music-theory';
import { usePlayer } from '../store/usePlayer';
import { Fretboard } from '../types';
import type { BuildOptions } from './fretboardLayout';

/** The bars of a fretboard's progression; what comes before each depends on which ones loop. */
export function useProgressionChords(fretboard: Fretboard, songKeyId: string | undefined): (BarChord | null)[] {
  const loop = usePlayer((s) => (s.fretboardId === fretboard.id ? s.loop : null));
  return useMemo(() => progressionChords(fretboard, songKeyId, loop), [fretboard, songKeyId, loop]);
}

/** What the backing track shows on a fretboard right now: nothing unless it is the one playing. */
export function useTargetNotes(
  fretboardId: string,
  chords: (BarChord | null)[],
): Pick<BuildOptions, 'target' | 'sounding'> {
  const playing = usePlayer((s) => s.fretboardId === fretboardId && s.at !== null);
  const frets = usePlayer((s) => s.frets);
  // Plain values, not the cue itself: a new object per beat would redraw every beat.
  const bar = usePlayer((s) => (playing ? targetCue(chords, s.at, s.lead)?.bar : undefined));
  const phase = usePlayer((s) => (playing ? targetCue(chords, s.at, s.lead)?.phase : undefined));
  const followed = usePlayer((s) => (playing && s.follow ? s.at?.bar : undefined));
  return useMemo(() => {
    const landing = bar === undefined ? undefined : chords[bar];
    const sounding = followed === undefined ? undefined : chords[followed];
    return {
      target: landing && phase ? { notes: landing.targets, phase, frets } : undefined,
      sounding: sounding ? { notes: sounding.tones, frets } : undefined,
    };
  }, [chords, bar, phase, followed, frets]);
}
