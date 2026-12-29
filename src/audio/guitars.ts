/**
 * The recorded guitars, and which recording plays which note. Pure: loading and
 * playing them is guitarPlayer.ts. Origin and licence: samples/CREDITS.md.
 */

export type GuitarId = 'steel' | 'nylon' | 'electric';

export interface Guitar {
  id: GuitarId;
  name: string;
  /** Recorded notes, low to high: [MIDI note, cents the recording is off by]. */
  samples: [midi: number, cents: number][];
}

export const GUITARS: Guitar[] = [
  {
    id: 'steel',
    name: 'Steel-string acoustic',
    samples: [
      [40, -9.7], [43, -5.9], [46, -6.6], [49, -8.5], [52, -8.9], [55, -6], [58, -10.5], [61, -10.2], [64, -12],
      [68, -11], [71, -11.5], [74, -12.9], [77, -11.3], [80, -12.5], [83, -16.1],
    ],
  },
  {
    id: 'nylon',
    name: 'Nylon-string classical',
    samples: [
      [35, 2.5], [37, -2.2], [39, 1.5], [40, 0.8], [41, 8.6], [43, 10], [45, 3], [47, 7.2], [48, 2.5],
      [50, 5.2], [52, 4.3], [54, 2.2], [56, 6.9], [58, 11.8], [60, 8.4], [62, 7.7], [64, 0.1], [66, 3.1],
      [67, 3.2], [69, 3.7], [71, 14.9], [73, 9.4], [75, 4.2], [77, -0.6], [79, -0.9], [81, 9.2], [83, 2.8],
    ],
  },
  {
    id: 'electric',
    name: 'Clean electric',
    samples: [
      [36, -6], [41, 0.7], [45, 5.5], [48, -0.2], [52, 5.6], [55, -0.9], [59, 1.7], [64, -0.6], [67, 0.4],
      [71, 1.7], [74, 4.5], [80, -0.7], [85, -0.3],
    ],
  },
];

export const DEFAULT_GUITAR: GuitarId = 'steel';

export function isGuitarId(value: unknown): value is GuitarId {
  return GUITARS.some((g) => g.id === value);
}

/** The recording nearest to a note, and the playback rate that turns it into that note. */
export function sampleFor(id: GuitarId, midi: number): { midi: number; rate: number } {
  const { samples } = GUITARS.find((g) => g.id === id)!;
  const [near, cents] = samples.reduce((a, b) => (Math.abs(b[0] - midi) < Math.abs(a[0] - midi) ? b : a));
  return { midi: near, rate: 2 ** ((midi - near - cents / 100) / 12) };
}
