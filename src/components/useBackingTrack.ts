import { useEffect, useRef, useState } from 'react';
import { playBacking, Song } from '../audio/backingPlayer';
import { holdAudioDevice, loadGuitar, wakeAudio } from '../audio/guitarPlayer';
import { usePlayer } from '../store/usePlayer';

export type BackingStatus = 'stopped' | 'loading' | 'playing' | 'error';

/**
 * Plays the song until stopped or unmounted, and tells `usePlayer` where it is.
 * Changes to the song are heard as it plays.
 */
export function useBackingTrack(song: Song): { status: BackingStatus; start: () => void; stop: () => void } {
  const [status, setStatus] = useState<BackingStatus>('stopped');
  const on = status === 'loading' || status === 'playing';
  const latest = useRef(song);
  latest.current = song;
  /** The guitar playing: a newly chosen one takes over once it has loaded. */
  const loaded = useRef(song.guitar);

  useEffect(() => {
    if (!on) return;
    const release = holdAudioDevice();
    let current = true;
    let silence: (() => void) | undefined;
    loaded.current = latest.current.guitar;
    loadGuitar(loaded.current).then(
      () => {
        if (!current) return;
        silence = playBacking(
          () => ({ ...latest.current, guitar: loaded.current }),
          (at) => usePlayer.setState({ at }),
        );
        setStatus('playing');
      },
      () => current && setStatus('error'),
    );
    return () => {
      current = false;
      silence?.();
      release();
      usePlayer.setState({ at: null });
    };
  }, [on]);

  useEffect(() => {
    if (!on) return;
    let current = true;
    loadGuitar(song.guitar).then(
      () => {
        if (current) loaded.current = song.guitar;
      },
      () => {}, // keep playing the one already loaded
    );
    return () => {
      current = false;
    };
  }, [on, song.guitar]);

  return {
    status,
    start: () => {
      wakeAudio(); // must happen inside the click
      setStatus('loading');
    },
    stop: () => setStatus('stopped'),
  };
}
