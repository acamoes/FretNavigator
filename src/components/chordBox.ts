/**
 * Pure helpers for a chord box (no React): what a box draws, what it is
 * called, and the edits a manual box takes. Shared by the editor (ChordsCard)
 * and the report so both read a box the same way.
 */

import {
  ChordShape,
  chordDisplayName,
  chordShapes,
  inferBarre,
  MAX_BASE_FRET,
  noteName,
  NoteNamer,
  songNamer,
} from '../music-theory';
import { ChordBox, CustomFingering } from '../types';

/** Chord boxes are drawn for a six-string guitar (see ChordDiagram). */
export const BOX_STRINGS = 6;

/** The chosen position, clamped: a stale index may not exist on this chord. */
export function positionIndex(box: ChordBox, count: number): number {
  return Math.min(box.shape ?? 0, Math.max(0, count - 1));
}

/** What the box draws: its hand-drawn fingering, or the chosen catalog position. */
export function chordBoxShape(box: ChordBox): ChordShape | null {
  if (box.custom) {
    const { frets, baseFret } = box.custom;
    return { frets: [...frets], baseFret, barre: inferBarre(frets) };
  }
  if (!box.id) return null;
  const shapes = chordShapes(box.id);
  return shapes[positionIndex(box, shapes.length)] ?? null;
}

/** What a grid calls its chords: as the song's key does or, without one, as they read better together. */
export function gridNamer(boxes: ChordBox[], songKeyId: string | undefined): NoteNamer {
  return songNamer(
    songKeyId,
    boxes.filter((b) => !b.custom).map((b) => b.id),
  );
}

/**
 * The name drawn above the box: free text for a manual box, else the chord symbol.
 * `nameOf`: what the song calls its notes.
 */
export function chordBoxName(box: ChordBox, nameOf?: NoteNamer): string {
  return box.custom ? (box.name ?? '') : chordDisplayName(box.id, nameOf);
}

/**
 * Whether the box holds something worth printing. An empty box, or a manual
 * one nobody has touched (all strings open, no name), is an editing state.
 */
export function chordBoxIsFilled(box: ChordBox): boolean {
  if (box.custom) return Boolean(box.name?.trim()) || box.custom.frets.some((f) => f !== 0);
  return chordBoxShape(box) !== null;
}

/**
 * Switch a box to drawing by hand, seeded with what it shows (shape and name)
 * so a catalog chord is the starting point. `id`/`shape` are kept: `custom`
 * wins while it is set, and they are what `toCatalog` brings back.
 */
export function toManual(box: ChordBox, nameOf?: NoteNamer): ChordBox {
  return { ...box, custom: customFromShape(chordBoxShape(box)), name: chordBoxName(box, nameOf) || undefined };
}

/** Back to the chord picker: the catalog chord the box held before (or empty). */
export function toCatalog(box: ChordBox): ChordBox {
  return { ...box, custom: undefined, name: undefined };
}

/**
 * Whether leaving manual would throw work away: the drawing or the name differ
 * from what entering manual from the catalog chord would give back. The song's key may
 * have changed since, so the chord's name counts as untouched however it is spelled.
 */
export function manualEdited(box: ChordBox, nameOf?: NoteNamer): boolean {
  if (!box.custom) return false;
  const catalog = toCatalog(box);
  const seed = toManual(catalog);
  const spellings = [nameOf, (pc: number) => noteName(pc), (pc: number) => noteName(pc, true)];
  return (
    box.custom.baseFret !== seed.custom!.baseFret ||
    box.custom.frets.some((f, si) => f !== seed.custom!.frets[si]) ||
    !spellings.some((spelling) => chordBoxName(catalog, spelling) === (box.name ?? '').trim())
  );
}

/** A manual fingering seeded from a shape (to tweak it), or all open at the nut. */
export function customFromShape(shape?: ChordShape | null): CustomFingering {
  return {
    frets: Array.from({ length: BOX_STRINGS }, (_, si) => (shape ? (shape.frets[si] ?? null) : 0)),
    baseFret: shape?.baseFret ?? 1,
  };
}

function withFret(custom: CustomFingering, si: number, value: number | null): CustomFingering {
  return { ...custom, frets: custom.frets.map((f, k) => (k === si ? value : f)) };
}

/** Click on a cell: put the string's one dot there, or lift it (the string rings open). */
export function toggleFret(custom: CustomFingering, si: number, fret: number): CustomFingering {
  return withFret(custom, si, custom.frets[si] === fret ? 0 : fret);
}

/** Click above the nut: open → muted, muted → open, and a fretted string is muted. */
export function toggleString(custom: CustomFingering, si: number): CustomFingering {
  return withFret(custom, si, custom.frets[si] === 0 ? null : custom.frets[si] === null ? 0 : null);
}

/**
 * Move the window to start at `fret`, carrying the fretted notes with it so the
 * shape keeps its form. Open and muted strings are not on the window: unchanged.
 */
export function setStartFret(custom: CustomFingering, fret: number): CustomFingering {
  const baseFret = Number.isFinite(fret) ? Math.min(MAX_BASE_FRET, Math.max(1, Math.round(fret))) : 1;
  const delta = baseFret - custom.baseFret;
  return {
    baseFret,
    frets: custom.frets.map((f) => (f === null || f === 0 ? f : f + delta)),
  };
}
