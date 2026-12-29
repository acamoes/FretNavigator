/**
 * Interval definitions relative to a root, plus the app's one interval color
 * convention (used by the interval brush and the interval legend).
 *
 * Every interval takes the color of its degree, so altered notes (b3, b7…)
 * look like the degree they alter. On its own, the tritone counts as b5 and the
 * augmented 5th as b6 — the more common spellings; a key can say otherwise
 * (see degrees.ts).
 *
 *   semitones  label  degree  color
 *   0          R      root    red
 *   1, 2       b2, 2  2nd     camel brown (lighter than the default pin brown)
 *   3, 4       b3, 3  3rd     green
 *   5          4      4th     teal
 *   6, 7       b5, 5  5th     blue
 *   8, 9       b6, 6  6th     orange
 *   10, 11     b7, 7  7th     purple
 */

import { mod12 } from './notes';

export interface IntervalInfo {
  /** Semitones from root, 0..11. */
  semitones: number;
  /** Short label used in interval mode. */
  label: string;
  /** Longer human name. */
  name: string;
  /** Category used for grouping / legend. */
  category: 'root' | 'third' | 'fifth' | 'seventh' | 'tension';
  /** Fill color for this interval (its degree's color). */
  color: string;
  /** Darker outline that goes with `color`. */
  stroke: string;
}

// The earthy shades of the app's note palette (colorPresets), one per degree.
const ROOT = { color: '#b23a2e', stroke: '#5f1a13' }; // terracotta
const SECOND = { color: '#a3876a', stroke: '#4d3b29' }; // camel
const THIRD = { color: '#7e9b67', stroke: '#3a4c2c' }; // sage
const FOURTH = { color: '#4fa093', stroke: '#1c463f' }; // teal
const FIFTH = { color: '#4c7a99', stroke: '#1e3546' }; // dusty blue
const SIXTH = { color: '#c77a3e', stroke: '#6b3c16' }; // burnt orange
const SEVENTH = { color: '#8a6aa0', stroke: '#3c2b49' }; // violet

/** Root to 7th: the color of each degree, altered or not. */
export const DEGREE_COLORS = [ROOT, SECOND, THIRD, FOURTH, FIFTH, SIXTH, SEVENTH];

export const INTERVALS: IntervalInfo[] = [
  { semitones: 0, label: 'R', name: 'Root', category: 'root', ...ROOT },
  { semitones: 1, label: 'b2', name: 'Minor 2nd', category: 'tension', ...SECOND },
  { semitones: 2, label: '2', name: 'Major 2nd', category: 'tension', ...SECOND },
  { semitones: 3, label: 'b3', name: 'Minor 3rd', category: 'third', ...THIRD },
  { semitones: 4, label: '3', name: 'Major 3rd', category: 'third', ...THIRD },
  { semitones: 5, label: '4', name: 'Perfect 4th', category: 'tension', ...FOURTH },
  { semitones: 6, label: 'b5', name: 'Tritone', category: 'tension', ...FIFTH },
  { semitones: 7, label: '5', name: 'Perfect 5th', category: 'fifth', ...FIFTH },
  { semitones: 8, label: 'b6', name: 'Minor 6th', category: 'tension', ...SIXTH },
  { semitones: 9, label: '6', name: 'Major 6th', category: 'tension', ...SIXTH },
  { semitones: 10, label: 'b7', name: 'Minor 7th', category: 'seventh', ...SEVENTH },
  { semitones: 11, label: '7', name: 'Major 7th', category: 'seventh', ...SEVENTH },
];

/** Interval info for the distance from `root` to `pc` (both pitch classes). */
export function intervalFrom(root: number, pc: number): IntervalInfo {
  return INTERVALS[mod12(pc - root)];
}

/** Short interval label (e.g. "b3") from root to pc. */
export function intervalLabel(root: number, pc: number): string {
  return intervalFrom(root, pc).label;
}

/** Color for the interval from root to pc. */
export function intervalColor(root: number, pc: number): string {
  return intervalFrom(root, pc).color;
}
