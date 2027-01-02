/**
 * Pure layout + highlight computation for a fretboard, shared by the
 * interactive component and the read-only report view.
 */

import { Fretboard, NoteStyle } from '../types';
import {
  ALL_PITCH_CLASSES,
  BarNote,
  chordToneRoles,
  Degree,
  degreesFrom,
  getScaleType,
  getTuning,
  hasFlats,
  keyPitchClasses,
  namerFrom,
  noteName,
  NoteNamer,
  noteNamesIn,
  parseChordId,
  pitchAt,
  PitchClass,
  progressionChords,
  readInFlats,
  scalePitchClasses,
  soundingFret,
  spellChord,
} from '../music-theory';
import { chordColor } from '../store/colorPresets';

export const GEOM = {
  marginLeft: 72, // room for open-string notes, with a target's ring, beside the string labels
  marginRight: 24,
  marginTop: 34, // room for fret numbers
  marginBottom: 20,
  stringGap: 34,
  fretWidth: 52,
  noteRadius: 13,
};

/** A neutral warm background color for notes that belong to the selected key. */
export const KEY_HIGHLIGHT_FILL = '#eaeae9';
export const KEY_HIGHLIGHT_STROKE = '#53413c';

export interface CellHighlight {
  /** 'manual' | 'chord' | 'key' | 'interval' | null (plain note map). */
  layer: 'manual' | 'chord' | 'key' | 'interval' | null;
  fill: string;
  stroke: string;
  strokeDasharray?: string;
  /** Text color chosen for contrast against fill. */
  textColor: string;
  bold: boolean;
  /** For the chord layer: one color per chord containing this note (pie wedges if >1). */
  segments?: string[];
  /** For the manual layer: a two-color note's halves, [left, right]. */
  halves?: { fill: string; stroke: string; strokeDasharray?: string }[];
  /** Halo behind the label, when no one text color contrasts with both halves. */
  textHalo?: string;
  /** For the chord layer: this note is the root of at least one of its chords. */
  chordRoot?: boolean;
  /** During "select notes to keep": 'kept' = selected, 'candidate' = will be removed. */
  keepState?: 'kept' | 'candidate';
}

/** Options controlling how the model is built (transient view state). */
export interface BuildOptions {
  /** Index into `chords` to isolate (dim the rest); null shows the whole progression. */
  focusedChordIndex?: number | null;
  /**
   * "Select notes to keep" mode for one chord: shows all of that chord's
   * positions, marking the draft-selected ones as kept and the rest as candidates.
   */
  refine?: { chordIndex: number; keepKeys: Set<string> };
  /**
   * Interval peek: a pitch class to read the whole board from. Replaces every
   * other highlight with the key's notes as degrees from it, in their colors.
   */
  peekRoot?: number | null;
  /** The song's key: what notes are spelled and intervals read in when the fretboard has no key. */
  songKeyId?: string;
  /** Target notes of the backing track, to show over everything else for now. */
  target?: TargetView;
  /** The notes of the chord the backing track is on, over everything but the targets. */
  sounding?: NotesView;
  /** The same notes with just a ring around them, leaving what they show as it is. */
  outlined?: NotesView;
  /** The notes of the bar being edited, where they were chosen; over everything else. */
  chosen?: BarNote[];
}

/** Notes to show between two frets, both included; null = on the whole neck. */
export interface NotesView {
  notes: Degree[];
  frets: { from: number; to: number } | null;
}

/** The notes to land on in a chord, and whether it is about to sound or just did. */
export interface TargetView extends NotesView {
  phase: 'coming' | 'landed';
}

/**
 * A note of the backing track on a position, drawn on top of whatever the position
 * shows: a target, just part of the chord sounding, or one chosen for a bar.
 */
export interface CellTarget {
  phase: 'coming' | 'landed' | 'sounding' | 'chosen';
  /** Its degree in the chord ("b3") or, while there is no chord, its name. */
  label: string;
  /** Its name, under the degree. */
  note?: string;
  fill: string;
  stroke: string;
  textColor: string;
}

export interface Cell {
  stringIndex: number;
  fret: number;
  pc: number;
  /** Primary label: note name (notes mode) or interval (intervals mode). */
  label: string;
  /** Secondary small label: note name, shown under the interval in intervals mode. */
  subLabel?: string;
  x: number;
  y: number;
  /** True when this fret is behind the capo (unplayed). */
  behindCapo: boolean;
  highlight: CellHighlight;
  target?: CellTarget;
  /** Color of a ring around the note, which changes nothing else. Never with a `target`. */
  outline?: string;
}

export interface FretboardModel {
  width: number;
  height: number;
  stringYs: number[]; // y per rendered row (top row = highest string)
  fretXs: number[]; // x of each fret line 0..numFrets
  cells: Cell[];
  stringLabels: string[]; // top-to-bottom
  numFrets: number;
  capo: number;
}

function fretLineX(fret: number): number {
  return GEOM.marginLeft + fret * GEOM.fretWidth;
}

/** X center for a note at a given fret (open notes sit left of the nut). */
function noteX(fret: number): number {
  if (fret === 0) return GEOM.marginLeft - GEOM.fretWidth * 0.5;
  return fretLineX(fret) - GEOM.fretWidth * 0.5;
}

/** A color mixed with white, down to `amount` (0..1) of it. */
function tint(hex: string, amount: number): string {
  const channel = (i: number) => {
    const value = Math.round(255 - (255 - parseInt(hex.slice(i, i + 2), 16)) * amount);
    return value.toString(16).padStart(2, '0');
  };
  return `#${channel(1)}${channel(3)}${channel(5)}`;
}

export function pickTextColor(bg: string): string {
  // Simple luminance check to pick black/white text.
  const hex = bg.replace('#', '');
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.6 ? '#12151c' : '#ffffff';
}

/** The key a fretboard's intervals are read in: its own or, without one, the song's. */
export function intervalKeyId(fb: Fretboard, songKeyId: string | undefined): string | null {
  return fb.keyId ?? songKeyId ?? null;
}

/**
 * What a fretboard calls its notes; always one name per note. First comes its key (F major
 * has a Bb, not an A#) or, without one in Intervals mode, the major scale it counts. Then
 * its chords, in order and bars included, spell the notes they have that are still to be
 * named: E7 brings a G# into C major, and C7 a Bb anywhere. The rest go as they are usually
 * heard in the key or, without one, with flats if the ♭ checkbox, the tuning or the chords
 * say so.
 */
export function noteNamer(fb: Fretboard, songKeyId: string | undefined): NoteNamer {
  const keyId = intervalKeyId(fb, songKeyId);
  const bars = progressionChords(fb, songKeyId).flatMap((bar) => bar?.chordId ?? []);
  const chords = [...fb.chords.map((c) => c.id), ...bars];

  let names = noteNamesIn(keyId);
  let named = keyPitchClasses(keyId);
  if (!names) {
    const flats = fb.preferFlats || hasFlats(fb.tuningId) || readInFlats(chords);
    const plain: NoteNamer = (pc) => noteName(pc, flats);
    const root = fb.displayMode === 'intervals' ? effectiveRootNote(fb) : null;
    names = ALL_PITCH_CLASSES.map(root === null ? plain : namerFrom(root, plain));
    named = root === null ? new Set() : scalePitchClasses(root, getScaleType('major')!);
  }

  const called = names;
  for (const id of chords) {
    for (const { pc, note } of spellChord(id, (root) => called[root])) {
      if (!named.has(pc)) called[pc] = note;
      named.add(pc);
    }
  }
  return (pc) => called[pc];
}

/** The note heard at a position of a fretboard, in its tuning and with its capo. */
export function pitchClassAt(fb: Fretboard, stringIndex: number, fret: number): PitchClass {
  const tuning = getTuning(fb.tuningId) ?? getTuning('standard')!;
  return pitchAt(tuning.strings[stringIndex], soundingFret(fret, fb.capo));
}

/**
 * The root note used for intervals mode. Prefers the explicit Root dropdown;
 * otherwise falls back to the first note the user pinned on the fretboard, so
 * "click a note, then press Intervals" just works.
 */
export function effectiveRootNote(fb: Fretboard): number | null {
  if (fb.rootNote !== null) return fb.rootNote;
  if (fb.selectedNotes.length > 0) {
    const n = fb.selectedNotes[0];
    return pitchClassAt(fb, n.stringIndex, n.fret);
  }
  return null;
}

/**
 * Build the full geometric + highlight model for a fretboard.
 * Layer priority: manual selection > chord > key > interval > plain.
 */
export function buildFretboardModel(fb: Fretboard, opts: BuildOptions = {}): FretboardModel {
  const tuning = getTuning(fb.tuningId) ?? getTuning('standard')!;
  const numStrings = tuning.strings.length;

  const keySet = keyPitchClasses(fb.keyId);
  const nameOf = noteNamer(fb, opts.songKeyId);
  const peekRoot = opts.peekRoot ?? null;
  const intervalRoot = peekRoot ?? (fb.displayMode === 'intervals' ? effectiveRootNote(fb) : null);
  const degrees =
    intervalRoot === null
      ? null
      : new Map(
          degreesFrom(intervalRoot, intervalKeyId(fb, opts.songKeyId), nameOf).degrees.map((d) => [d.pc, d]),
        );
  // The interval peek takes the place of all other color, the backing track's included.
  const { target, sounding, outlined, chosen } = peekRoot === null ? opts : {};
  const selectedMap = new Map<string, Fretboard['selectedNotes'][number]>();
  for (const n of fb.selectedNotes) selectedMap.set(`${n.stringIndex}:${n.fret}`, n);

  // Parse the chord progression: each chord keeps its palette color (by position),
  // root, and optional "keep" voicing filter, so colors stay stable when isolated.
  const chordEntries = fb.chords ?? [];
  const parsedChords = chordEntries.map((entry, idx) => ({
    pcs: new Set(chordToneRoles(entry.id).keys()),
    rootPc: parseChordId(entry.id)?.root ?? -1,
    color: chordColor(idx),
    keepSet: entry.keep && entry.keep.length > 0 ? new Set(entry.keep.map((p) => `${p.stringIndex}:${p.fret}`)) : null,
  }));

  let focus = opts.focusedChordIndex ?? null;
  if (focus !== null && (focus < 0 || focus >= parsedChords.length)) focus = null;

  const refine =
    opts.refine && opts.refine.chordIndex >= 0 && opts.refine.chordIndex < parsedChords.length ? opts.refine : null;

  // While refining a chord, isolate it and drop key/interval highlights.
  const activeChords = refine ? [] : focus !== null ? [parsedChords[focus]] : parsedChords;
  const activeKeySet = refine ? new Set<number>() : keySet;

  const fretXs: number[] = [];
  for (let f = 0; f <= fb.numFrets; f++) fretXs.push(fretLineX(f));

  // Render highest string at top: reverse string order for Y.
  const stringYs: number[] = [];
  for (let row = 0; row < numStrings; row++) {
    stringYs.push(GEOM.marginTop + row * GEOM.stringGap);
  }

  const cells: Cell[] = [];
  for (let si = 0; si < numStrings; si++) {
    // Row 0 = highest string = last tuning index.
    const row = numStrings - 1 - si;
    const y = stringYs[row];
    for (let fret = 0; fret <= fb.numFrets; fret++) {
      const pc = pitchClassAt(fb, si, fret);
      const behindCapo = fb.capo > 0 && fret > 0 && fret < fb.capo;

      let label: string;
      let subLabel: string | undefined;
      let intervalRole: 'root' | 'scale' | null = null;
      const degree = degrees?.get(pc);
      if (degrees) {
        // Degree in the key (or the major scale) as the primary label, note name
        // small underneath. Notes outside it are left blank.
        if (degree) {
          label = degree.label;
          subLabel = degree.note;
          intervalRole = pc === intervalRoot ? 'root' : 'scale';
        } else {
          label = '';
        }
      } else {
        label = nameOf(pc);
      }

      // Which chords contain this position (for overlay + pie), respecting each
      // chord's "keep" voicing; or, while refining, kept vs candidate marking.
      const posKey = `${si}:${fret}`;
      let chordHit: { colors: string[]; isRoot: boolean; keepState?: 'kept' | 'candidate' } | null = null;
      if (refine) {
        const c = parsedChords[refine.chordIndex];
        if (c.pcs.has(pc)) {
          chordHit = {
            colors: [c.color],
            isRoot: c.rootPc === pc,
            keepState: refine.keepKeys.has(posKey) ? 'kept' : 'candidate',
          };
        }
      } else if (activeChords.length > 0) {
        const colors: string[] = [];
        let isRoot = false;
        for (const c of activeChords) {
          if (c.pcs.has(pc) && (!c.keepSet || c.keepSet.has(posKey))) {
            colors.push(c.color);
            if (c.rootPc === pc) isRoot = true;
          }
        }
        if (colors.length > 0) chordHit = { colors, isRoot };
      }

      const highlight =
        peekRoot !== null
          ? peekHighlight(degree)
          : computeHighlight(si, fret, pc, activeKeySet, chordHit, selectedMap, refine ? null : intervalRole);

      const over = behindCapo
        ? undefined
        : (cellChosen(chosen, si, fret) ?? cellTarget(target, pc, fret) ?? cellSounding(sounding, pc, fret));

      cells.push({
        stringIndex: si,
        fret,
        pc,
        label,
        subLabel,
        x: noteX(fret),
        y,
        behindCapo,
        highlight,
        target: over,
        outline: behindCapo || over ? undefined : degreeIn(outlined, pc, fret)?.color,
      });
    }
  }

  const width = fretLineX(fb.numFrets) + GEOM.marginRight;
  const height = GEOM.marginTop + (numStrings - 1) * GEOM.stringGap + GEOM.marginBottom;

  // Labels top-to-bottom (highest string first).
  const stringLabels = [...tuning.labels].reverse();

  return { width, height, stringYs, fretXs, cells, stringLabels, numFrets: fb.numFrets, capo: fb.capo };
}

interface Point {
  x: number;
  y: number;
}

/**
 * The note under a point, for playing: each string's lane and each fret are one
 * target, so a strum between two dots still plays. Undefined near the line
 * between two targets (so a wobble there doesn't trigger both) and behind the
 * capo; null off the neck.
 */
function noteAt(model: FretboardModel, { x, y }: Point): Cell | null | undefined {
  const row = Math.round((y - GEOM.marginTop) / GEOM.stringGap);
  const fret = Math.max(0, Math.floor((x - GEOM.marginLeft) / GEOM.fretWidth) + 1);
  const rows = model.stringYs.length;
  if (row < 0 || row >= rows || fret > model.numFrets || x < GEOM.marginLeft - GEOM.fretWidth) return null;
  const cell = model.cells[(rows - 1 - row) * (model.numFrets + 1) + fret];
  const near = Math.abs(y - cell.y) <= GEOM.stringGap * 0.42 && Math.abs(x - cell.x) <= GEOM.fretWidth * 0.42;
  return near && !cell.behindCapo ? cell : undefined;
}

/**
 * Notes played by moving from one point to another, in order, with how far along
 * the way (0..1) each one is. `last` is the note the pointer was already on: it
 * isn't played again until the pointer has been on another one or off the neck.
 */
export function strumPath(
  model: FretboardModel,
  from: Point,
  to: Point,
  last: Cell | null,
): { hits: { cell: Cell; at: number }[]; last: Cell | null } {
  const hits: { cell: Cell; at: number }[] = [];
  const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 4));
  for (let i = 1; i <= steps; i++) {
    const at = i / steps;
    const cell = noteAt(model, { x: from.x + (to.x - from.x) * at, y: from.y + (to.y - from.y) * at });
    if (cell && cell !== last) hits.push({ cell, at });
    if (cell !== undefined) last = cell;
  }
  return { hits, last };
}

/** Plain note-map cell (low-key). */
const PLAIN: CellHighlight = {
  layer: null,
  fill: 'transparent',
  stroke: 'transparent',
  textColor: 'var(--fb-faint-text)',
  bold: false,
};

function peekHighlight(degree: Degree | undefined): CellHighlight {
  if (!degree) return PLAIN;
  const { color, stroke } = degree;
  return { layer: 'interval', fill: color, stroke, textColor: pickTextColor(color), bold: true };
}

function degreeIn(view: NotesView | undefined, pc: PitchClass, fret: number): Degree | undefined {
  if (!view || (view.frets && (fret < view.frets.from || fret > view.frets.to))) return undefined;
  return view.notes.find((d) => d.pc === pc);
}

/** In its degree's color, like the interval brush; brown while the bar has no chord. */
function cellChosen(chosen: BarNote[] | undefined, stringIndex: number, fret: number): CellTarget | undefined {
  const bar = chosen?.find((n) => n.stringIndex === stringIndex && n.fret === fret);
  if (!bar) return undefined;
  if (!bar.degree) return { phase: 'chosen', label: bar.note, fill: '#53413c', stroke: '#2f231f', textColor: '#ffffff' };
  const { label, note, color, stroke } = bar.degree;
  return { phase: 'chosen', label, note, fill: color, stroke, textColor: pickTextColor(color) };
}

/** Before the chord arrives, an open ring in its degree's color; as it does, filled in. */
function cellTarget(target: TargetView | undefined, pc: PitchClass, fret: number): CellTarget | undefined {
  const degree = degreeIn(target, pc, fret);
  if (!target || !degree) return undefined;
  const { phase } = target;
  const { label, note, color, stroke } = degree;
  return phase === 'coming'
    ? { phase, label, note, fill: '#ffffff', stroke: color, textColor: stroke }
    : { phase, label, note, fill: color, stroke, textColor: pickTextColor(color) };
}

/** A pale wash of its degree's color, so a target still stands out among them. */
function cellSounding(sounding: NotesView | undefined, pc: PitchClass, fret: number): CellTarget | undefined {
  const degree = degreeIn(sounding, pc, fret);
  if (!degree) return undefined;
  const { label, note, color, stroke } = degree;
  return { phase: 'sounding', label, note, fill: tint(color, 0.28), stroke: color, textColor: stroke };
}

function computeHighlight(
  stringIndex: number,
  fret: number,
  pc: number,
  keySet: Set<number>,
  chordHit: { colors: string[]; isRoot: boolean; keepState?: 'kept' | 'candidate' } | null,
  selectedMap: Map<string, Fretboard['selectedNotes'][number]>,
  intervalRole: 'root' | 'scale' | null,
): CellHighlight {
  // 1. Manual selection wins.
  const sel = selectedMap.get(`${stringIndex}:${fret}`);
  if (sel) {
    const paint = (s: NoteStyle) => ({
      fill: s.fill,
      stroke: s.stroke,
      strokeDasharray: s.strokeStyle === 'dashed' ? '4 3' : undefined,
    });
    const textColor = pickTextColor(sel.style.fill);
    const base: CellHighlight = { layer: 'manual', ...paint(sel.style), textColor, bold: true };
    if (!sel.style2) return base;
    const halves = [paint(sel.style), paint(sel.style2)];
    // One light half, one dark: dark text on a white halo reads on both.
    return pickTextColor(sel.style2.fill) === textColor
      ? { ...base, halves }
      : { ...base, halves, textColor: '#12151c', textHalo: '#ffffff' };
  }

  // 2. Chord progression tone (one color per chord; pie split when shared).
  if (chordHit) {
    // In refine mode, a "candidate" (unselected) note renders pale and dashed. Its outline
    // and text are brown: the chord colors are too light to read on the neck.
    if (chordHit.keepState === 'candidate') {
      return {
        layer: 'chord',
        keepState: 'candidate',
        segments: chordHit.colors,
        chordRoot: false,
        fill: tint(chordHit.colors[0], 0.3),
        stroke: '#53413c',
        strokeDasharray: '3 3',
        textColor: '#53413c',
        bold: false,
      };
    }
    const multi = chordHit.colors.length > 1;
    return {
      layer: 'chord',
      keepState: chordHit.keepState,
      segments: chordHit.colors,
      chordRoot: chordHit.isRoot,
      fill: chordHit.colors[0],
      stroke: chordHit.isRoot ? '#1b1b1b' : '#00000040',
      textColor: multi ? '#1b1b1b' : pickTextColor(chordHit.colors[0]),
      bold: true,
    };
  }

  // 3. Key membership (neutral background).
  if (keySet.has(pc)) {
    return {
      layer: 'key',
      fill: KEY_HIGHLIGHT_FILL,
      stroke: KEY_HIGHLIGHT_STROKE,
      textColor: '#1b1b1b',
      bold: false,
    };
  }

  // 4. Interval mode: the root and the key's other degrees get a readable chip.
  if (intervalRole === 'root') {
    return { layer: 'interval', fill: '#53413c', stroke: '#2f231f', textColor: '#ffffff', bold: true };
  }
  if (intervalRole === 'scale') {
    return { layer: 'interval', fill: '#ffffff', stroke: '#53413c', textColor: '#1b1b1b', bold: false };
  }

  // 5. Plain note-map cell (low-key).
  return PLAIN;
}
