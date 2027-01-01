import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { DEFAULT_VOLUMES, Volumes } from '../audio/backing';
import { DEFAULT_GUITAR, GuitarId, isGuitarId } from '../audio/guitars';

interface AudioSettings {
  /** The guitar heard in audio mode, on every fretboard, and in the backing track. */
  guitar: GuitarId;
  setGuitar: (guitar: GuitarId) => void;
  volumes: Volumes;
  setVolume: (part: keyof Volumes, volume: number) => void;
}

function savedVolumes(raw: unknown): Volumes {
  const saved = (raw ?? {}) as Partial<Record<keyof Volumes, unknown>>;
  const read = (part: keyof Volumes) => {
    const v = saved[part];
    return typeof v === 'number' && v >= 0 && v <= 1 ? v : DEFAULT_VOLUMES[part];
  };
  return { guitar: read('guitar'), metronome: read('metronome'), drums: read('drums') };
}

/** Preferences of this browser, not part of any board: kept apart from `useStore`. */
export const useAudioSettings = create<AudioSettings>()(
  persist(
    (set) => ({
      guitar: DEFAULT_GUITAR,
      setGuitar: (guitar) => set({ guitar }),
      volumes: DEFAULT_VOLUMES,
      setVolume: (part, volume) => set((s) => ({ volumes: { ...s.volumes, [part]: volume } })),
    }),
    {
      name: 'fretnavigator-audio',
      merge: (raw, current) => {
        const saved = (raw ?? {}) as { guitar?: unknown; volumes?: unknown };
        return {
          ...current,
          guitar: isGuitarId(saved.guitar) ? saved.guitar : current.guitar,
          volumes: savedVolumes(saved.volumes),
        };
      },
    },
  ),
);
