import { describe, it, expect } from 'vitest';
import { ChordsSection, TabSection } from '../types';
import {
  cloneBoard,
  cloneSection,
  cloneTabSection,
  createBoard,
  createChordsSection,
  createStrummingPattern,
  createTabSection,
  normalizeSections,
} from './factories';

describe('strumming factories', () => {
  it('createStrummingPattern makes one bar of 8 empty slots', () => {
    const p = createStrummingPattern();
    expect(p.slots).toHaveLength(8);
    expect(p.slots.every((s) => s.hit === null)).toBe(true);
  });

  it('cloneBoard deep-copies the strumming pattern', () => {
    const board = createBoard({ strumming: createStrummingPattern() });
    const clone = cloneBoard(board);

    clone.strumming!.slots[0].hit = 'down';

    expect(clone.strumming).not.toBe(board.strumming);
    expect(board.strumming!.slots[0].hit).toBeNull(); // original untouched
  });
});

describe('sections', () => {
  it('new boards hold fretboard-kind sections', () => {
    const board = createBoard();
    expect(board.sections.length).toBeGreaterThan(0);
    expect(board.sections.every((s) => s.kind === 'fretboard')).toBe(true);
  });

  it('normalizeSections upgrades legacy `fretboards` (string chords -> ChordEntry[])', () => {
    const legacy = { fretboards: [{ id: 'fb1', label: 'Old', chords: ['0:maj'] }] };
    const sections = normalizeSections(legacy);

    expect(sections).toHaveLength(1);
    expect(sections[0].kind).toBe('fretboard');
    const fb = sections[0] as Extract<(typeof sections)[number], { kind: 'fretboard' }>;
    expect(fb.chords).toEqual([{ id: '0:maj' }]);
  });

  it('cloneBoard deep-copies sections with fresh ids', () => {
    const board = createBoard();
    const clone = cloneBoard(board);

    expect(clone.sections[0].id).not.toBe(board.sections[0].id);
    (clone.sections[0] as { label: string }).label = 'changed';
    expect(board.sections[0].label).not.toBe('changed');
  });

  it('createTabSection makes empty columns sized to the tuning', () => {
    const tab = createTabSection('standard'); // 6 strings
    expect(tab.kind).toBe('tab');
    expect(tab.columns.length).toBeGreaterThan(0);
    expect(tab.columns.every((c) => c.frets.length === 6 && c.frets.every((f) => f === null))).toBe(true);
  });

  // normalizeTabColumns rebuilds every column field by field, so anything it
  // doesn't know about is silently dropped on rehydration and on import.
  it('normalizeSections keeps tab annotations and slurs', () => {
    const raw = {
      sections: [
        {
          kind: 'tab',
          id: 't1',
          label: 'Solo',
          tuningId: 'standard',
          columns: [{ frets: [null, null, null, null, null, 9], annotation: 'A#m7', slurs: [5] }],
        },
      ],
    };
    const tab = normalizeSections(raw)[0] as TabSection;

    expect(tab.columns[0].annotation).toBe('A#m7');
    expect(tab.columns[0].slurs).toEqual([5]);
  });

  it('normalizeSections cleans junk annotations and slurs', () => {
    const raw = {
      sections: [
        {
          kind: 'tab',
          id: 't1',
          label: 'Solo',
          tuningId: 'standard',
          columns: [
            { frets: [], annotation: '   ', slurs: ['x', -1, 2, 2, 1.5] },
            { frets: [], annotation: 42, slurs: [] },
          ],
        },
      ],
    };
    const tab = normalizeSections(raw)[0] as TabSection;

    expect(tab.columns[0].annotation).toBeUndefined(); // whitespace-only
    expect(tab.columns[0].slurs).toEqual([2]); // deduped, non-integers dropped
    expect(tab.columns[1].annotation).toBeUndefined(); // not a string
    expect(tab.columns[1].slurs).toBeUndefined(); // empty -> absent
  });

  it('normalizeSections keeps muted notes ("x") and empties other junk cells', () => {
    const raw = {
      sections: [
        {
          kind: 'tab',
          id: 't1',
          label: 'Riff',
          tuningId: 'standard',
          columns: [{ frets: ['x', 0, 'X', 'foo', undefined, 12] }],
        },
      ],
    };
    const tab = normalizeSections(raw)[0] as TabSection;

    expect(tab.columns[0].frets).toEqual(['x', 0, null, null, null, 12]);
  });

  it('cloneTabSection keeps muted notes', () => {
    const tab = createTabSection('standard');
    tab.columns[0] = { frets: ['x', 'x', null, null, null, null] };
    expect(cloneTabSection(tab).columns[0].frets).toEqual(['x', 'x', null, null, null, null]);
  });

  it('normalizeSections keeps palm mute and drops anything but true', () => {
    const raw = {
      sections: [
        {
          kind: 'tab',
          id: 't1',
          label: 'Riff',
          tuningId: 'standard',
          columns: [
            { frets: [0, null, null, null, null, null], palmMute: true },
            { frets: [], palmMute: 'yes' },
            { frets: [] },
          ],
        },
      ],
    };
    const tab = normalizeSections(raw)[0] as TabSection;

    expect(tab.columns.map((c) => c.palmMute)).toEqual([true, undefined, undefined]);
  });

  it('normalizeSections keeps slides, cleans junk, and lets a slur win a clash', () => {
    const raw = {
      sections: [
        {
          kind: 'tab',
          id: 't1',
          label: 'Solo',
          tuningId: 'standard',
          columns: [
            { frets: [null, null, null, null, 5, null], slides: [4] },
            { frets: [], slides: ['x', -1, 3, 3, 2.5] },
            { frets: [], slurs: [1], slides: [1, 2] }, // a string ties one way only
            { frets: [], slides: [] },
          ],
        },
      ],
    };
    const tab = normalizeSections(raw)[0] as TabSection;

    expect(tab.columns.map((c) => c.slides)).toEqual([[4], [3], [2], undefined]);
    expect(tab.columns[2].slurs).toEqual([1]);
  });

  it('cloneTabSection copies slides without sharing the array', () => {
    const tab = createTabSection('standard');
    tab.columns[0] = { ...tab.columns[0], slides: [2] };
    const clone = cloneTabSection(tab);
    clone.columns[0].slides!.push(4);
    expect(tab.columns[0].slides).toEqual([2]);
  });

  it('cloneTabSection keeps palm mute', () => {
    const tab = createTabSection('standard');
    tab.columns[1] = { ...tab.columns[1], palmMute: true };
    expect(cloneTabSection(tab).columns[1].palmMute).toBe(true);
  });

  // normalizeSection's fallback turns any unrecognised kind into a fretboard,
  // and merge() runs it on every rehydration — so an unhandled kind is not an
  // error, it is silent data loss on the next reload.
  it('a chords section survives normalization as a chords section', () => {
    const raw = {
      sections: [
        {
          kind: 'chords',
          id: 'c1',
          label: 'Verse',
          boxes: [{ id: '0:maj', shape: 2 }, { id: '' }],
        },
      ],
    };
    const section = normalizeSections(raw)[0] as ChordsSection;

    expect(section.kind).toBe('chords');
    expect(section.label).toBe('Verse');
    expect(section.boxes[0]).toEqual({ id: '0:maj', shape: 2 });
    expect(section.boxes[1]).toEqual({ id: '', shape: undefined });
  });

  it('cleans junk inside chord boxes', () => {
    const raw = {
      sections: [
        { kind: 'chords', id: 'c1', label: 'V', boxes: [{ id: 42, shape: -1 }, { id: '9:min', shape: 1.5 }, null] },
      ],
    };
    const section = normalizeSections(raw)[0] as ChordsSection;

    expect(section.boxes[0]).toEqual({ id: '', shape: undefined }); // non-string id, negative index
    expect(section.boxes[1]).toEqual({ id: '9:min', shape: undefined }); // non-integer index
    expect(section.boxes[2]).toEqual({ id: '', shape: undefined });
  });

  // Same trap one level down: normalizeChordBoxes rebuilds every box on every
  // reload, so a manual box's fields must be carried over explicitly.
  it('a manual chord box survives normalization', () => {
    const raw = {
      sections: [
        {
          kind: 'chords',
          id: 'c1',
          label: 'Verse',
          boxes: [{ id: '', custom: { frets: [null, 3, 2, 0, 3, 0], baseFret: 1 }, name: 'Cadd9' }],
        },
      ],
    };
    const box = (normalizeSections(raw)[0] as ChordsSection).boxes[0];

    expect(box.custom).toEqual({ frets: [null, 3, 2, 0, 3, 0], baseFret: 1 });
    expect(box.name).toBe('Cadd9');
  });

  it('cleans junk inside a manual fingering', () => {
    const raw = {
      sections: [
        {
          kind: 'chords',
          id: 'c1',
          label: 'V',
          boxes: [
            // fret 9 is outside the 5–8 window; 'x', -1 and 5.5 are not frets; one string missing
            { id: '', custom: { frets: [5, 9, 'x', -1, 5.5], baseFret: 5 }, name: 42 },
            { id: '', custom: { frets: [0, 0, 0, 0, 0, 0], baseFret: 0 } }, // bad window start
            { id: '0:maj', custom: 'nope', name: 'C' }, // no fingering → not manual, name dropped
          ],
        },
      ],
    };
    const [a, b, c] = (normalizeSections(raw)[0] as ChordsSection).boxes;

    expect(a.custom).toEqual({ frets: [5, null, null, null, null, null], baseFret: 5 });
    expect(a.name).toBeUndefined();
    expect(b.custom!.baseFret).toBe(1);
    expect(c.custom).toBeUndefined();
    expect(c.name).toBeUndefined();
    expect(c.id).toBe('0:maj');
  });

  it('cloneSection does not share a manual fingering', () => {
    const section = createChordsSection();
    section.boxes[0] = { id: '', custom: { frets: [0, 2, 2, 0, 0, 0], baseFret: 1 }, name: 'Em' };
    const copy = cloneSection(section) as ChordsSection;

    expect(copy.boxes[0]).toEqual(section.boxes[0]);
    copy.boxes[0].custom!.frets[0] = null;
    expect(section.boxes[0].custom!.frets[0]).toBe(0);
  });

  it('cloneSection keeps a chords section a chords section', () => {
    const section = createChordsSection();
    section.boxes[0] = { id: '0:maj7', shape: 1 };
    const copy = cloneSection(section) as ChordsSection;

    expect(copy.kind).toBe('chords');
    expect(copy.id).not.toBe(section.id);
    expect(copy.boxes[0]).toEqual({ id: '0:maj7', shape: 1 });

    copy.boxes[0].id = '9:min';
    expect(section.boxes[0].id).toBe('0:maj7'); // boxes are not shared
  });

  it('cloneTabSection copies annotations and does not share the slurs array', () => {
    const tab = createTabSection('standard');
    tab.columns[0] = { ...tab.columns[0], annotation: 'C', slurs: [0] };
    const clone = cloneTabSection(tab);

    expect(clone.columns[0].annotation).toBe('C');
    clone.columns[0].slurs!.push(3);
    expect(tab.columns[0].slurs).toEqual([0]); // original untouched
  });
});
