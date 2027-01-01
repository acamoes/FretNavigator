import { describe, expect, it } from 'vitest';
import { BARS, MAX_NOTES } from '../music-theory';
import type { Fretboard, FretPosition, Progression } from '../types';
import { cloneBoard, cloneFretboard, createBoard, createFretboard, normalizeProgression, normalizeSections } from './factories';
import { deserializeBoards, serializeBoard } from './ioBoard';
import { clearBar, createProgression, moveBar, nextEmptyBar, patchBar, toggleNote } from './progression';

const at = (stringIndex: number, fret: number): FretPosition => ({ stringIndex, fret });
const C = [at(1, 3), at(2, 2), at(3, 0)];

describe('choosing the notes of a bar', () => {
  it('puts a note in and takes it out, lowest string first', () => {
    const notes = [at(3, 0), at(1, 3), at(2, 2)].reduce<FretPosition[]>(toggleNote, []);
    expect(notes).toEqual(C);
    expect(toggleNote(notes, at(2, 2))).toEqual([at(1, 3), at(3, 0)]);
  });

  it('keeps one per string: another on it takes its place', () => {
    expect(toggleNote(C, at(1, 5))).toEqual([at(1, 5), at(2, 2), at(3, 0)]);
  });

  it('takes no more than it has room for, but still lets one be moved or taken out', () => {
    const full = [...C, at(4, 1)];
    expect(full).toHaveLength(MAX_NOTES);
    expect(toggleNote(full, at(5, 0))).toBe(full);
    expect(toggleNote(full, at(4, 3))).toEqual([...C, at(4, 3)]);
    expect(toggleNote(full, at(4, 1))).toEqual(C);
  });

  it('saves only where the notes are', () => {
    const heard = C.map((n) => ({ ...n, midi: 60, note: 'C' }));
    expect(toggleNote(heard, at(4, 1))).toEqual([...C, at(4, 1)]);
    expect(toggleNote(heard, at(3, 0))).toEqual(C.slice(0, 2));
  });
});

describe('editing a progression', () => {
  const p = patchBar(patchBar(undefined, 0, { notes: C }), 2, { notes: [at(0, 1)], target: 'root' });
  const filled = (x: Progression) => x.bars.map((b) => b.notes.length);

  it('starts with the first change, with every bar there', () => {
    expect(createProgression()).toEqual({ target: 'third', bars: Array(BARS).fill({ notes: [] }) });
    expect(filled(p)).toEqual([3, 0, 1, 0]);
  });

  it('moves and clears one bar, leaving the original alone', () => {
    expect(filled(moveBar(p, 2, -1))).toEqual([3, 1, 0, 0]);
    expect(moveBar(p, 2, -1).bars[1].target).toBe('root');
    expect(moveBar(p, 0, -1)).toBe(p);
    expect(moveBar(p, BARS - 1, 1)).toBe(p);
    expect(clearBar(p, 2).bars[2]).toEqual({ notes: [] });
    expect(filled(p)).toEqual([3, 0, 1, 0]);
  });

  it('finds the next bar without notes, going round', () => {
    expect(nextEmptyBar(p, 0)).toBe(1);
    expect(nextEmptyBar(p, 2)).toBe(3);
    const last = patchBar(patchBar(p, 3, { notes: C }), 1, { notes: [] });
    expect(nextEmptyBar(last, 2)).toBe(1);
    expect(nextEmptyBar(patchBar(last, 1, { notes: C }), 2)).toBeNull();
  });
});

describe('saving a progression', () => {
  const progression: Progression = {
    target: 'guide',
    bars: [{ notes: C, chordId: '9:m7' }, { notes: [] }, { notes: [at(0, 1)], target: 'root' }, { notes: [] }],
    swing: true,
    drums: true,
  };
  const withOne = createFretboard({ progression });
  const first = (board: { sections: unknown[] }) => board.sections[0] as Fretboard;

  it('survives export and import, and a reload', () => {
    const [read] = deserializeBoards(serializeBoard(createBoard({ sections: [withOne] })));
    expect(first(cloneBoard(read)).progression).toEqual(progression);
    expect((normalizeSections({ sections: [withOne] })[0] as Fretboard).progression).toEqual(progression);
  });

  it('copies deep, so a duplicated fretboard has its own', () => {
    const copy = cloneFretboard(withOne);
    expect(copy.progression).toEqual(progression);
    expect(copy.progression!.bars[0].notes[0]).not.toBe(progression.bars[0].notes[0]);
  });

  it('leaves fretboards without one as they were', () => {
    expect(normalizeProgression(undefined)).toBeUndefined();
    expect(cloneFretboard(createFretboard()).progression).toBeUndefined();
  });

  it('drops the one that used to be the song’s', () => {
    const old = { ...createBoard(), progression: { target: 'third', bars: [{ degree: 1 }] } };
    expect(cloneBoard(old)).not.toHaveProperty('progression');
  });

  it('drops junk, and always has every bar', () => {
    expect(normalizeProgression({ bars: 'x' })).toBeUndefined();
    const empty = Array(BARS).fill({ notes: [] });
    expect(normalizeProgression({ bars: [], target: 'nope', swing: 'yes', drums: 1 })).toEqual({ target: 'third', bars: empty });
    expect(normalizeProgression({ bars: [{ degree: 1 }, null, 'x', { notes: 'x', chordId: 'x', target: 1 }] })!.bars).toEqual(empty);
    expect(normalizeProgression({ bars: Array(9).fill({ notes: [] }) })!.bars).toHaveLength(BARS);
    const notes = [at(3, 0), at(1, 3), at(1, 5), at(9, 0), at(2, -1), at(2, 1.5), at(2, 99), null, { fret: 1 }];
    expect(normalizeProgression({ bars: [{ notes }] })!.bars[0].notes).toEqual([at(1, 3), at(3, 0)]);
    const many = [0, 1, 2, 3, 4, 5].map((s) => at(s, 0));
    expect(normalizeProgression({ bars: [{ notes: many }] })!.bars[0].notes).toHaveLength(MAX_NOTES);
  });
});
