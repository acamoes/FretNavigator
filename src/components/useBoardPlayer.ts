import { useEffect, useMemo } from 'react';
import { patternToPlay, playedBpm } from '../audio/backing';
import { filledBars, loopedBars, progressionChords } from '../music-theory';
import { useAudioSettings } from '../store/useAudioSettings';
import { speedOn, usePlayer } from '../store/usePlayer';
import { Board, Fretboard } from '../types';
import { BackingStatus, useBackingTrack } from './useBackingTrack';
import { useSpaceKey } from './useSpaceKey';
import { useWakeLock } from './useWakeLock';

export interface BoardPlayer {
  /** How the fretboard played last is doing. */
  status: BackingStatus;
  /**
   * Play a fretboard's progression: from a bar, or else from the one being edited or the
   * first that loops. If it is playing already, go to that bar when the one sounding ends.
   */
  play: (fretboard: Fretboard, bar?: number) => void;
  stop: () => void;
}

/** The board's one player, whichever fretboard it is playing: starting one stops the other. */
export function useBoardPlayer(board: Board | undefined): BoardPlayer {
  const fretboardId = usePlayer((s) => s.fretboardId);
  const loop = usePlayer((s) => s.loop);
  const metronome = usePlayer((s) => s.metronome);
  const { guitar, volumes } = useAudioSettings();

  const fretboards = (board?.sections ?? []).filter((s): s is Fretboard => s.kind === 'fretboard');
  const current = fretboards.find((fb) => fb.id === fretboardId);
  const bars = useMemo(
    () =>
      current
        ? progressionChords(current).map((chord) => {
            if (!chord) return null;
            const pitches: (number | null)[] = Array(6).fill(null);
            for (const { stringIndex, midi } of chord.notes) pitches[stringIndex] = midi;
            return pitches;
          })
        : [],
    [current],
  );

  const track = useBackingTrack(
    {
      bars,
      loop,
      pattern: patternToPlay(board?.strumming),
      bpm: (round) => playedBpm(board?.bpm, speedOn(usePlayer.getState(), round)),
      swing: current?.progression?.swing === true,
      drums: current?.progression?.drums === true,
      metronome,
      volumes,
      guitar,
    },
    fretboardId,
  );
  const { status, stop } = track;
  const on = status === 'loading' || status === 'playing';

  // Nothing left to play: the fretboard was deleted, or its notes are off the neck.
  const silent = filledBars(bars).length === 0;
  useEffect(() => {
    if (on && silent) stop();
  });

  const play = (fretboard: Fretboard, bar?: number) => {
    const player = usePlayer.getState();
    const same = fretboard.id === fretboardId;
    const filled = filledBars(progressionChords(fretboard));
    const edited = player.editing?.fretboardId === fretboard.id ? player.editing.bar : undefined;
    const from = [bar, edited].find((b) => b !== undefined && filled.includes(b));
    const start = from ?? loopedBars(filled, same ? player.loop : null)[0];
    if (start === undefined) return;
    if (same) {
      usePlayer.setState({ editing: null });
      track.playFrom(start);
    } else {
      // The bars that loop were the other fretboard's.
      usePlayer.setState({ editing: null, fretboardId: fretboard.id, loop: null });
      track.playNext(start);
    }
  };

  const plays = (fb: Fretboard | undefined) => !!fb && filledBars(progressionChords(fb)).length > 0;
  const spaceKey = () => {
    if (on) return stop();
    const { editing } = usePlayer.getState();
    const edited = fretboards.find((fb) => fb.id === editing?.fretboardId);
    play([edited, current].find(plays) ?? fretboards.find(plays)!);
  };
  useSpaceKey(fretboards.some(plays) ? spaceKey : null);
  useWakeLock(on);

  // All of it is about this board's fretboards: another starts afresh.
  useEffect(() => () => usePlayer.setState({ fretboardId: null, editing: null, loop: null }), [board?.id]);

  return { status, play, stop };
}
