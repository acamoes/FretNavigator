import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { DEFAULT_GUITAR, GuitarId, isGuitarId } from '../audio/guitars';

interface AudioSettings {
  /** The guitar heard in audio mode, on every fretboard. */
  guitar: GuitarId;
  setGuitar: (guitar: GuitarId) => void;
}

/** A preference of this browser, not part of any board: kept apart from `useStore`. */
export const useAudioSettings = create<AudioSettings>()(
  persist((set) => ({ guitar: DEFAULT_GUITAR, setGuitar: (guitar) => set({ guitar }) }), {
    name: 'fretnavigator-audio',
    merge: (saved, current) => {
      const guitar = (saved as Partial<AudioSettings> | undefined)?.guitar;
      return isGuitarId(guitar) ? { ...current, guitar } : current;
    },
  }),
);
