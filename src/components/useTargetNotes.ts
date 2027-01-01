import { useMemo } from 'react';
import { BarChord, progressionChords, targetCue } from '../music-theory';
import { usePlayer } from '../store/usePlayer';
import { Fretboard } from '../types';
import { type BuildOptions, noteNamer } from './fretboardLayout';

/** The bars of a fretboard's progression; what comes before each depends on which ones loop. */
export function useProgressionChords(fretboard: Fretboard, songKeyId: string | undefined): (BarChord | null)[] {
  const loop = usePlayer((s) => (s.fretboardId === fretboard.id ? s.loop : null));
  return useMemo(
    () => progressionChords(fretboard, songKeyId, loop, noteNamer(fretboard, songKeyId)),
    [fretboard, songKeyId, loop],
  );
}

/** What the backing track shows on a fretboard right now: nothing unless it is the one playing. */
export function useTargetNotes(
  fretboardId: string,
  chords: (BarChord | null)[],
): Pick<BuildOptions, 'target' | 'sounding' | 'outlined'> {
  const playing = usePlayer((s) => s.fretboardId === fretboardId && s.at !== null);
  const frets = usePlayer((s) => s.frets);
  // Plain values, not the cue itself: a new object per beat would redraw every beat.
  const bar = usePlayer((s) => (playing ? targetCue(chords, s.at, s.lead)?.bar : undefined));
  const phase = usePlayer((s) => (playing ? targetCue(chords, s.at, s.lead)?.phase : undefined));
  const follow = usePlayer((s) => s.follow);
  const highlight = usePlayer((s) => s.highlight);
  const heard = usePlayer((s) => (playing && (s.follow || s.highlight) ? s.at?.bar : undefined));
  return useMemo(() => {
    const landing = bar === undefined ? undefined : chords[bar];
    const chord = heard === undefined ? undefined : chords[heard];
    const sounding = chord ? { notes: chord.tones, frets } : undefined;
    return {
      target: landing && phase ? { notes: landing.targets, phase, frets } : undefined,
      sounding: follow ? sounding : undefined,
      outlined: highlight ? sounding : undefined,
    };
  }, [chords, bar, phase, heard, follow, highlight, frets]);
}
