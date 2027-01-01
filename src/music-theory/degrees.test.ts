import { describe, expect, it } from 'vitest';
import {
  ALL_PITCH_CLASSES,
  DEGREE_COLORS,
  degreesFrom,
  keyId,
  mod12,
  namerFrom,
  noteName,
  NoteNamer,
  parseNote,
  SCALE_TYPES,
} from './index';

const read = (root: string, key: string | null) => {
  const { degrees, ...rest } = degreesFrom(parseNote(root)!, key);
  return { ...rest, labels: degrees.map((d) => d.label).join(' '), notes: degrees.map((d) => d.note).join(' ') };
};
const D_MINOR = keyId(2, 'minor');

describe('degreesFrom', () => {
  it('counts the key\'s own notes from any of them, spelled as the key spells them', () => {
    expect(read('D', D_MINOR)).toEqual({
      keyName: 'D Natural Minor',
      inKey: true,
      quality: 'Minor',
      labels: 'R 2 b3 4 5 b6 b7',
      notes: 'D E F G A Bb C',
    });
    expect(read('F', D_MINOR)).toMatchObject({ quality: 'Major', labels: 'R 2 3 4 5 6 7', notes: 'F G A Bb C D E' });
  });

  it('tells an augmented 4th from a diminished 5th by the key', () => {
    expect(read('Bb', D_MINOR)).toMatchObject({ quality: 'Major', labels: 'R 2 3 #4 5 6 7' });
    expect(read('E', D_MINOR)).toMatchObject({ quality: 'Diminished', labels: 'R b2 b3 4 b5 b6 b7' });
    expect(read('C', keyId(9, 'harmonic-minor'))).toMatchObject({ quality: 'Augmented', labels: 'R 2 3 4 #5 6 7' });
  });

  it('gives every degree of a 7-note key its own color, from every root', () => {
    const colors = DEGREE_COLORS.map((c) => c.color);
    for (const scale of SCALE_TYPES.filter((s) => s.intervals.length === 7)) {
      for (const iv of scale.intervals) {
        const { degrees, quality } = degreesFrom((2 + iv) % 12, keyId(2, scale.id));
        expect(degrees.map((d) => d.color), scale.id).toEqual(colors);
        expect(['Major', 'Minor', 'Diminished', 'Augmented'], scale.id).toContain(quality);
      }
    }
  });

  it('from a note outside the key, shows it and the key\'s notes', () => {
    expect(read('F#', D_MINOR)).toEqual({
      keyName: 'D Natural Minor',
      inKey: false,
      quality: null,
      labels: 'R b2 b3 3 b5 b6 b7 7',
      notes: 'F# G A Bb C D E F',
    });
  });

  it('takes major or minor from the third in scales without triads', () => {
    const A_MINOR_PENTATONIC = keyId(9, 'minor-pentatonic');
    expect(read('A', A_MINOR_PENTATONIC)).toMatchObject({ quality: 'Minor', labels: 'R b3 4 5 b7' });
    expect(read('C', A_MINOR_PENTATONIC)).toMatchObject({ quality: 'Major', labels: 'R 2 3 5 6' });
    expect(read('D', A_MINOR_PENTATONIC)).toMatchObject({ quality: null, labels: 'R 2 4 5 b7' });
    expect(read('A', keyId(9, 'blues'))).toMatchObject({ quality: 'Minor', labels: 'R b3 4 b5 5 b7' });
  });

  it('is the major scale without a key, or with a broken one', () => {
    const major = { keyName: null, inKey: true, quality: null, labels: 'R 2 3 4 5 6 7' };
    expect(read('F', null)).toMatchObject(major);
    expect(read('F', '99:bogus')).toMatchObject(major);
  });

  it('spells that major scale from its root, whichever name the root goes by', () => {
    const flats = (pc: number) => noteName(pc, true);
    const notes = (root: string, nameOf?: NoteNamer) =>
      degreesFrom(parseNote(root)!, null, nameOf).degrees.map((d) => d.note).join(' ');
    expect(notes('F')).toBe('F G A Bb C D E');
    expect(notes('C#')).toBe('C# D# E# F# G# A# B#');
    expect(notes('C#', flats)).toBe('Db Eb F Gb Ab Bb C');
    expect(notes('F#', flats)).toBe('Gb Ab Bb Cb Db Eb F');
    for (const root of ['D#', 'G#', 'A#']) expect(notes(root)).toBe(notes(root, flats)); // no C##
  });

  it('has a right name for all twelve notes around any root', () => {
    const pcOf = (name: string) =>
      mod12([...name.slice(1)].reduce((pc, sign) => pc + (sign === '#' ? 1 : -1), parseNote(name[0])!));
    for (const root of ALL_PITCH_CLASSES) {
      for (const flats of [false, true]) {
        const nameOf = namerFrom(root, (pc) => noteName(pc, flats));
        expect(ALL_PITCH_CLASSES.map((pc) => pcOf(nameOf(pc))), `${root} ${flats}`).toEqual(ALL_PITCH_CLASSES);
        // Sharps or flats, never both.
        expect(/#.*b|b.*#/.test(ALL_PITCH_CLASSES.map(nameOf).join(' ')), `${root} ${flats}`).toBe(false);
      }
    }
  });
});
