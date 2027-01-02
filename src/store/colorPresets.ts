import { NoteStyle } from '../types';
import { degreesFrom, INTERVALS, intervalFrom } from '../music-theory';

export interface ColorPreset {
  name: string;
  fill: string;
  stroke: string;
}

/** Preset fill/outline swatches offered in the note style picker (warm-forward). */
export const COLOR_PRESETS: ColorPreset[] = [
  { name: 'Brown', fill: '#53413c', stroke: '#2f231f' },
  { name: 'Terracotta', fill: '#b23a2e', stroke: '#5f1a13' },
  { name: 'Burnt Orange', fill: '#c77a3e', stroke: '#6b3c16' },
  { name: 'Ochre', fill: '#d2a24c', stroke: '#725209' },
  { name: 'Sage', fill: '#7e9b67', stroke: '#3a4c2c' },
  { name: 'Teal', fill: '#4fa093', stroke: '#1c463f' },
  { name: 'Dusty Blue', fill: '#4c7a99', stroke: '#1e3546' },
  { name: 'Violet', fill: '#8a6aa0', stroke: '#3c2b49' },
  { name: 'Plum', fill: '#a85a8e', stroke: '#4c2340' },
  { name: 'Ink', fill: '#1b1b1b', stroke: '#000000' },
];

export interface OutlinePreset {
  name: string;
  stroke: string;
}

/**
 * Outline-only swatches. These override just the contour of the current
 * brush, leaving the fill color untouched — pick a fill, then a contour.
 */
export const OUTLINE_PRESETS: OutlinePreset[] = [
  { name: 'White', stroke: '#ffffff' },
  { name: 'Ink', stroke: '#1b1b1b' },
  { name: 'Brown', stroke: '#53413c' },
  { name: 'Terracotta', stroke: '#b23a2e' },
  { name: 'Ochre', stroke: '#d2a24c' },
  { name: 'Sage', stroke: '#7e9b67' },
  { name: 'Dusty Blue', stroke: '#4c7a99' },
  { name: 'Plum', stroke: '#a85a8e' },
];

/**
 * Colors assigned by position to the chords of a fretboard. Cycles if there are more
 * chords than colors. All light, with dark text on them: the earthy ones with white text
 * are the degrees' (`intervals.ts`), which show on the same neck. The first four are
 * told apart by color-blind eyes too, from each other and from the degrees.
 */
export const CHORD_PALETTE: string[] = [
  '#e8b543', // gold
  '#87a0f0', // periwinkle
  '#eda4cc', // pink
  '#94e7b1', // mint
  '#6fd3f2', // sky
  '#fba582', // coral
  '#cf8ad4', // orchid
  '#c0c3a6', // stone
];

export function chordColor(index: number): string {
  return CHORD_PALETTE[((index % CHORD_PALETTE.length) + CHORD_PALETTE.length) % CHORD_PALETTE.length];
}

export const DEFAULT_NOTE_STYLE: NoteStyle = {
  fill: COLOR_PRESETS[0].fill,
  stroke: COLOR_PRESETS[0].stroke,
  strokeStyle: 'solid',
};

/**
 * What the interval brush paints at pitch class `pc` when the root is `root`:
 * the interval's fill and outline, keeping the brush's dashed/solid choice. The
 * key only decides what degree its own notes are (a tritone can be a #4).
 * Computed once, at the click — the pinned note doesn't follow later root changes.
 */
export function intervalBrushStyle(root: number, pc: number, brush: NoteStyle, keyId: string | null = null): NoteStyle {
  const inKey = degreesFrom(root, keyId).degrees.find((d) => d.pc === pc);
  const { color, stroke } = inKey ?? intervalFrom(root, pc);
  return { fill: color, stroke, strokeStyle: brush.strokeStyle };
}

/** The seven degrees the interval brush's legend shows (semitones from the root). */
export const BRUSH_DEGREES = [0, 2, 4, 5, 7, 9, 11].map((s) => INTERVALS[s]);
