import { describe, it, expect } from 'vitest';
import {
  ALL_PITCH_CLASSES,
  chordId,
  chordShape,
  chordShapes,
  inferBarre,
  MAX_BASE_FRET,
  SHAPED_CHORD_TYPES,
} from '../music-theory';
import { ChordBox, CustomFingering } from '../types';
import {
  chordBoxIsFilled,
  chordBoxName,
  chordBoxShape,
  customFromShape,
  gridNamer,
  manualEdited,
  positionIndex,
  setStartFret,
  toCatalog,
  toggleFret,
  toggleString,
  toManual,
} from './chordBox';

const X = null;
const fingering = (frets: (number | null)[], baseFret = 1): CustomFingering => ({ frets, baseFret });

describe('manual chord edits', () => {
  it('toggleFret places a dot, moves it, and lifts it back to open', () => {
    let c = customFromShape(null); // all open at the nut
    c = toggleFret(c, 1, 3);
    expect(c.frets).toEqual([0, 3, 0, 0, 0, 0]);
    c = toggleFret(c, 1, 2); // one dot per string: it moves
    expect(c.frets).toEqual([0, 2, 0, 0, 0, 0]);
    c = toggleFret(c, 1, 2); // same cell again: lifted
    expect(c.frets).toEqual([0, 0, 0, 0, 0, 0]);
  });

  it('toggleString cycles open → muted → open, and mutes a fretted string', () => {
    let c = fingering([0, 3, 2, 0, 1, 0]);
    c = toggleString(c, 0);
    expect(c.frets[0]).toBeNull();
    c = toggleString(c, 0);
    expect(c.frets[0]).toBe(0);
    c = toggleString(c, 1);
    expect(c.frets[1]).toBeNull();
  });

  it('edits never touch the original fingering', () => {
    const c = fingering([0, 0, 0, 0, 0, 0]);
    toggleFret(c, 2, 2);
    toggleString(c, 0);
    setStartFret(c, 5);
    expect(c).toEqual(fingering([0, 0, 0, 0, 0, 0]));
  });

  it('setStartFret carries the fretted notes along and leaves open/muted strings', () => {
    const f = fingering([1, 3, 3, 2, 1, 1]); // F barre
    const a = setStartFret(f, 5); // same shape at the 5th: A
    expect(a).toEqual(fingering([5, 7, 7, 6, 5, 5], 5));

    const c = setStartFret(fingering([X, 3, 2, 0, 1, 0]), 3);
    expect(c.frets).toEqual([X, 5, 4, 0, 3, 0]);
  });

  it('setStartFret clamps to the neck', () => {
    expect(setStartFret(fingering([0, 0, 0, 0, 0, 0]), 0).baseFret).toBe(1);
    expect(setStartFret(fingering([0, 0, 0, 0, 0, 0]), 99).baseFret).toBe(MAX_BASE_FRET);
    expect(setStartFret(fingering([0, 0, 0, 0, 0, 0], 4), NaN).baseFret).toBe(1);
  });

  it('customFromShape copies a catalog shape, or starts all open at the nut', () => {
    const bm = chordShape(chordId(11, 'min'))!;
    const c = customFromShape(bm);
    expect(c).toEqual(fingering([X, 2, 4, 4, 3, 2], 2));
    c.frets[0] = 7;
    expect(bm.frets[0]).toBeNull(); // a copy, not the catalog's array

    expect(customFromShape(undefined)).toEqual(fingering([0, 0, 0, 0, 0, 0], 1));
  });
});

describe('the ✎ toggle', () => {
  it('toManual keeps the catalog chord and seeds the drawing and name from it', () => {
    const box: ChordBox = { id: '11:min', shape: 0 }; // Bm, barre at the 2nd
    const manual = toManual(box);
    expect(manual.id).toBe('11:min');
    expect(manual.shape).toBe(0);
    expect(manual.custom).toEqual(fingering([X, 2, 4, 4, 3, 2], 2));
    expect(manual.name).toBe('Bm');
    expect(chordBoxShape(manual)).toEqual(chordBoxShape(box)); // looks the same, barre included
  });

  it('toCatalog brings the catalog chord back, so the round trip is lossless', () => {
    const box: ChordBox = { id: '0:maj', shape: 1 };
    const back = toCatalog(toManual(box));
    expect(chordBoxShape(back)).toEqual(chordBoxShape(box));
    expect(chordBoxName(back)).toBe('C');
    expect(back.custom).toBeUndefined();
    expect(back.name).toBeUndefined();
  });

  it('an empty box goes manual as an all-open grid with no name', () => {
    const manual = toManual({ id: '' });
    expect(manual.custom).toEqual(fingering([0, 0, 0, 0, 0, 0], 1));
    expect(manual.name).toBeUndefined();
    expect(manualEdited(manual)).toBe(false);
  });

  it('is called as the song calls its notes', () => {
    const inF = gridNamer([], '5:major');
    expect(chordBoxName({ id: '10:maj' }, inF)).toBe('Bb');
    expect(toManual({ id: '10:min' }, inF).name).toBe('Bbm');
    expect(chordBoxName({ ...toManual({ id: '10:maj' }, inF), name: 'mine' }, inF)).toBe('mine');
  });

  it('is called, without a key, as it reads better among the others of its grid', () => {
    const called = (...ids: string[]) => {
      const boxes = ids.map((id) => ({ id }));
      return boxes.map((b) => chordBoxName(b, gridNamer(boxes, undefined))).join(' ');
    };
    expect(called('5:min', '10:min', '0:7')).toBe('Fm Bbm C7');
    expect(called('6:maj', '11:maj', '1:maj')).toBe('F# B C#');
    expect(called('', '4:min')).toBe(' Em'); // an empty box says nothing
  });

  it('manualEdited takes the chord for untouched though the key, and its name, changed since', () => {
    const before = toManual({ id: '10:maj' }); // "A#", before the song had a key
    expect(manualEdited(before, gridNamer([], '5:major'))).toBe(false);
    const inF = toManual({ id: '10:maj' }, gridNamer([], '5:major'));
    expect(manualEdited(inF)).toBe(false);
    const inFSharp = gridNamer([], '6:major');
    expect(manualEdited(toManual({ id: '5:dim' }, inFSharp), inFSharp)).toBe(false); // E#dim
    expect(manualEdited({ ...inF, name: 'B' }, gridNamer([], '5:major'))).toBe(true);
  });

  it('manualEdited is false until the drawing or the name changes', () => {
    const manual = toManual({ id: '5:maj' }); // F
    expect(manualEdited(manual)).toBe(false);
    expect(manualEdited({ ...manual, name: ' F ' })).toBe(false); // whitespace only
    expect(manualEdited({ ...manual, custom: toggleFret(manual.custom!, 5, 3) })).toBe(true);
    expect(manualEdited({ ...manual, custom: toggleString(manual.custom!, 0) })).toBe(true);
    expect(manualEdited({ ...manual, custom: setStartFret(manual.custom!, 3) })).toBe(true);
    expect(manualEdited({ ...manual, name: 'Fmaj' })).toBe(true);
    expect(manualEdited({ id: '5:maj' })).toBe(false); // not manual at all
  });
});

describe('reading a chord box', () => {
  it('a manual box draws its own fingering and name, with the barre inferred', () => {
    const box: ChordBox = { id: '', custom: fingering([1, 3, 3, 2, 1, 1]), name: 'F' };
    expect(chordBoxShape(box)).toEqual({ frets: [1, 3, 3, 2, 1, 1], baseFret: 1, barre: { fret: 1, from: 0, to: 5 } });
    expect(chordBoxName(box)).toBe('F');
  });

  it('custom wins over a leftover chord id', () => {
    const box: ChordBox = { id: '0:maj', custom: fingering([X, X, 0, 2, 3, 2]) };
    expect(chordBoxShape(box)!.frets).toEqual([X, X, 0, 2, 3, 2]);
    expect(chordBoxName(box)).toBe('');
  });

  it('a catalog box draws its chosen position, clamped', () => {
    const shapes = chordShapes('0:maj');
    expect(chordBoxShape({ id: '0:maj', shape: 1 })).toEqual(shapes[1]);
    expect(chordBoxShape({ id: '0:maj', shape: 99 })).toEqual(shapes[shapes.length - 1]);
    expect(positionIndex({ id: '0:maj', shape: 99 }, shapes.length)).toBe(shapes.length - 1);
    expect(chordBoxName({ id: '0:maj' })).toBe('C');
    expect(chordBoxShape({ id: '' })).toBeNull();
  });

  it('only filled boxes print: an untouched manual box is an editing state', () => {
    expect(chordBoxIsFilled({ id: '' })).toBe(false);
    expect(chordBoxIsFilled({ id: '9:min' })).toBe(true);
    expect(chordBoxIsFilled({ id: '', custom: customFromShape(null) })).toBe(false);
    expect(chordBoxIsFilled({ id: '', custom: customFromShape(null), name: '  ' })).toBe(false);
    expect(chordBoxIsFilled({ id: '', custom: customFromShape(null), name: 'Em11' })).toBe(true);
    expect(chordBoxIsFilled({ id: '', custom: fingering([X, 0, 0, 0, 0, 0]) })).toBe(true);
    expect(chordBoxIsFilled({ id: '', custom: fingering([0, 0, 2, 0, 0, 0]) })).toBe(true);
  });
});

describe('inferBarre', () => {
  it('finds full barres', () => {
    expect(inferBarre([1, 3, 3, 2, 1, 1])).toEqual({ fret: 1, from: 0, to: 5 }); // F
    expect(inferBarre([X, 2, 4, 4, 3, 2])).toEqual({ fret: 2, from: 1, to: 5 }); // Bm
    expect(inferBarre([5, 7, 5, 5, 5, 5])).toEqual({ fret: 5, from: 0, to: 5 }); // Am7, E shape
  });

  it('leaves open chords and short spans as dots', () => {
    expect(inferBarre([X, 0, 2, 2, 2, 0])).toBeUndefined(); // A
    expect(inferBarre([X, X, 0, 2, 3, 2])).toBeUndefined(); // D
    expect(inferBarre([X, X, 0, 2, 1, 1])).toBeUndefined(); // Dm7
    expect(inferBarre([2, X, 0, 2, 3, 2])).toBeUndefined(); // D/F#: muted + open in between
    expect(inferBarre([X, 3, 2, 0, 1, 0])).toBeUndefined(); // C
    expect(inferBarre([0, 0, 0, 0, 0, 0])).toBeUndefined();
    expect(inferBarre([X, X, X, X, X, X])).toBeUndefined();
  });

  // Switching a catalog box to Manual must not change how it looks.
  it('agrees with every barre in the shape catalog', () => {
    for (const type of SHAPED_CHORD_TYPES) {
      for (const root of ALL_PITCH_CLASSES) {
        for (const shape of chordShapes(chordId(root, type))) {
          const b = shape.barre;
          // A one-string "barre" draws the same as a dot.
          const expected = b && b.to > b.from ? b : undefined;
          expect(inferBarre(shape.frets), `${chordId(root, type)} ${shape.frets.join(' ')}`).toEqual(expected);
        }
      }
    }
  });
});
