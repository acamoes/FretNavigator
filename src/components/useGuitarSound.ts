import { useEffect, useState } from 'react';
import { dampAll, holdAudioDevice, loadGuitar } from '../audio/guitarPlayer';
import { GuitarId } from '../audio/guitars';

export type SoundStatus = 'loading' | 'ready' | 'error';

/** Has the guitar loaded and the audio device on while `on`; silences it after. */
export function useGuitarSound(on: boolean, guitar: GuitarId): { status: SoundStatus; retry: () => void } {
  const [status, setStatus] = useState<SoundStatus>('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => (on ? holdAudioDevice() : undefined), [on]);

  useEffect(() => {
    if (!on) return;
    let current = true;
    setStatus('loading');
    loadGuitar(guitar).then(
      () => current && setStatus('ready'),
      () => current && setStatus('error'),
    );
    return () => {
      current = false;
      dampAll();
    };
  }, [on, guitar, attempt]);

  return { status, retry: () => setAttempt((n) => n + 1) };
}
