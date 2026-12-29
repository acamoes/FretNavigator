import { describe, expect, it } from 'vitest';
import { NoteStyle, SelectedNote } from '../types';
import { buildFretboardModel } from '../components/fretboardLayout';
import { cloneFretboard, createFretboard, normalizeSections } from './factories';
import { eraseNote, paintNote } from './pinnedNotes';

const style = (fill: string, stroke = '#000000'): NoteStyle => ({ fill, stroke, strokeStyle: 'solid' });
const RED = style('#b23a2e');
const BLUE = style('#4c7a99');
const OCHRE = style('#d2a24c');

/** Click the same position once per brush. */
const click = (...brushes: NoteStyle[]) =>
  brushes.reduce<SelectedNote[]>((notes, b) => paintNote(notes, 2, 5, b), []);
const colors = (notes: SelectedNote[]) => notes.map((n) => [n.style.fill, n.style2?.fill]);

describe('painting a pinned note', () => {
  it('adds a second color', () => {
    expect(colors(click(RED, BLUE))).toEqual([[RED.fill, BLUE.fill]]);
  });

  it('takes a color off when clicked with it again', () => {
    expect(click(RED, RED)).toEqual([]);
    expect(colors(click(RED, BLUE, BLUE))).toEqual([[RED.fill, undefined]]);
    expect(colors(click(RED, BLUE, RED))).toEqual([[BLUE.fill, undefined]]);
    expect(click(RED, BLUE, RED, BLUE)).toEqual([]);
  });

  it('replaces the second color with a third', () => {
    expect(colors(click(RED, BLUE, OCHRE))).toEqual([[RED.fill, OCHRE.fill]]);
  });

  it('updates the outline when only that differs', () => {
    const outlined = style(RED.fill, '#ffffff');
    expect(click(RED, outlined)).toEqual([{ stringIndex: 2, fret: 5, style: outlined }]);
  });

  it('keeps other notes and the order (the first pinned note is the interval root)', () => {
    const notes = paintNote(click(RED), 0, 3, RED);
    expect(paintNote(notes, 2, 5, BLUE).map((n) => n.fret)).toEqual([5, 3]);
  });
});

describe('erasing a pinned note', () => {
  it('takes both colors off at once and leaves other notes alone', () => {
    const notes = paintNote(click(RED, BLUE), 0, 3, OCHRE);
    expect(eraseNote(notes, 2, 5)).toEqual([{ stringIndex: 0, fret: 3, style: OCHRE }]);
    expect(eraseNote(notes, 2, 3)).toEqual(notes); // not pinned
  });
});

describe('two-color notes', () => {
  const fb = createFretboard({ selectedNotes: click(RED, BLUE) });

  it('are split in the model; one-color notes are not', () => {
    const at = (notes: SelectedNote[]) =>
      buildFretboardModel({ ...fb, selectedNotes: notes }).cells.find((c) => c.stringIndex === 2 && c.fret === 5)!
        .highlight;
    expect(at(click(RED, BLUE)).halves?.map((h) => h.fill)).toEqual([RED.fill, BLUE.fill]);
    expect(at(click(RED)).halves).toBeUndefined();
  });

  it('survive a reload and are deep-copied by a clone', () => {
    const [loaded] = normalizeSections(JSON.parse(JSON.stringify({ sections: [fb] })));
    expect(loaded).toMatchObject({ selectedNotes: fb.selectedNotes });
    const copy = cloneFretboard(fb);
    expect(copy.selectedNotes).toEqual(fb.selectedNotes);
    expect(copy.selectedNotes[0].style2).not.toBe(fb.selectedNotes[0].style2);
  });
});
