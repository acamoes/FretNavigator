import { useEffect, useRef, useState } from 'react';
import { playBacking, Playing, Song } from '../audio/backingPlayer';
import { holdAudioDevice, loadGuitar, wakeAudio } from '../audio/guitarPlayer';
import { usePlayer } from '../store/usePlayer';

export type BackingStatus = 'stopped' | 'loading' | 'playing' | 'error';

interface BackingTrack {
  status: BackingStatus;
  /** Play from a bar. While it plays, go there when the bar sounding ends. */
  playFrom: (bar: number) => void;
  stop: () => void;
}

/**
 * Plays the song until stopped or unmounted, and tells `usePlayer` where it is.
 * Changes to the song are heard as it plays.
 */
export function useBackingTrack(song: Song): BackingTrack {
  const [status, setStatus] = useState<BackingStatus>('stopped');
  const on = status === 'loading' || status === 'playing';
  const latest = useRef(song);
  latest.current = song;
  /** The guitar playing: a newly chosen one takes over once it has loaded. */
  const loaded = useRef(song.guitar);
  const start = useRef(0);
  const playing = useRef<Playing | null>(null);

  useEffect(() => {
    if (!on) return;
    const release = holdAudioDevice();
    let current = true;
    loaded.current = latest.current.guitar;
    loadGuitar(loaded.current).then(
      () => {
        if (!current) return;
        playing.current = playBacking(
          () => ({ ...latest.current, guitar: loaded.current }),
          (at) => usePlayer.setState({ at }),
          start.current,
        );
        setStatus('playing');
      },
      () => current && setStatus('error'),
    );
    return () => {
      current = false;
      playing.current?.stop();
      playing.current = null;
      release();
      usePlayer.setState({ at: null, speedFrom: 0 });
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
    playFrom: (bar) => {
      start.current = bar;
      if (playing.current) {
        playing.current.jump(bar);
      } else {
        wakeAudio(); // must happen inside the click
        setStatus('loading');
      }
    },
    stop: () => setStatus('stopped'),
  };
}
