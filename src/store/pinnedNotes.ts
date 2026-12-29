import { NoteStyle, SelectedNote } from '../types';

/**
 * Click a position with the brush. Colors are told apart by their fill:
 * - unpinned: pin it in the brush color;
 * - the note already has the color: take that color off (the last one unpins
 *   the note), or, if only the outline differs, update that color's outline;
 * - another color: add it as the note's second color. A note holds two at most,
 *   so on a two-color note it replaces the second.
 */
export function paintNote(
  notes: SelectedNote[],
  stringIndex: number,
  fret: number,
  brush: NoteStyle,
): SelectedNote[] {
  const isTarget = (n: SelectedNote) => n.stringIndex === stringIndex && n.fret === fret;
  const note = notes.find(isTarget);
  const style = { ...brush };
  if (!note) return [...notes, { stringIndex, fret, style }];

  const colors = note.style2 ? [note.style, note.style2] : [note.style];
  const hit = colors.findIndex((c) => c.fill === brush.fill);
  let next: NoteStyle[];
  if (hit < 0) next = [colors[0], style];
  else if (sameStyle(colors[hit], brush)) next = colors.filter((_, i) => i !== hit);
  else next = colors.map((c, i) => (i === hit ? style : c));

  if (next.length === 0) return notes.filter((n) => !isTarget(n));
  // Replaced in place: the first pinned note doubles as the interval root.
  const painted: SelectedNote = { stringIndex, fret, style: next[0] };
  if (next[1]) painted.style2 = next[1];
  return notes.map((n) => (isTarget(n) ? painted : n));
}

/** Unpin a position whatever its colors; unpinned positions are left alone. */
export function eraseNote(notes: SelectedNote[], stringIndex: number, fret: number): SelectedNote[] {
  return notes.filter((n) => !(n.stringIndex === stringIndex && n.fret === fret));
}

function sameStyle(a: NoteStyle, b: NoteStyle): boolean {
  return a.fill === b.fill && a.stroke === b.stroke && a.strokeStyle === b.strokeStyle;
}
