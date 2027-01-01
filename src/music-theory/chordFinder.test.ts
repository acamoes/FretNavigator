import { describe, expect, it } from 'vitest';
import { chordDisplayName, CHORD_TYPES, chordToneRoles, parseNote, readChord, USUAL_TYPES } from './index';

const read = (notes: string) => {
  const { likeliest, options } = readChord(notes.split(' ').map((n) => parseNote(n)!));
  return { likeliest: likeliest && chordDisplayName(likeliest), options: options.map((id) => chordDisplayName(id)) };
};

describe('naming a chord from its notes', () => {
  it('is certain when only one chord has exactly those notes, whatever their order', () => {
    for (const notes of ['C E G', 'E G C', 'G C E C']) expect(read(notes)).toEqual({ likeliest: 'C', options: ['C'] });
    expect(read('G B D F')).toEqual({ likeliest: 'G7', options: ['G7'] });
    expect(read('A C E F')).toEqual({ likeliest: 'Fmaj7', options: ['Fmaj7'] });
  });

  it('goes by the lowest note when several do', () => {
    expect(read('C E G A')).toEqual({ likeliest: 'C6', options: ['C6', 'Am7'] });
    expect(read('A C E G')).toEqual({ likeliest: 'Am7', options: ['Am7', 'C6'] });
    expect(read('B D F A')).toEqual({ likeliest: 'Bm7b5', options: ['Bm7b5', 'Dm6'] });
    expect(read('C F G')).toEqual({ likeliest: 'Csus4', options: ['Csus4', 'Fsus2'] });
    expect(read('D# F# A C').options).toEqual(['D#dim7', 'Cdim7', 'F#dim7', 'Adim7']);
  });

  it('goes by the more usual chord when the lowest note is the root of none', () => {
    expect(read('E G A C').likeliest).toBe('Am7');
    expect(read('F A B D').likeliest).toBe('Bm7b5');
  });

  it('takes an incomplete chord for the one missing least', () => {
    expect(read('C E A#')).toEqual({ likeliest: 'C7', options: ['C7', 'C9'] });
    expect(read('C E B').likeliest).toBe('Cmaj7');
    expect(read('C D# A#').likeliest).toBe('Cm7');
    expect(read('C E A# D')).toEqual({ likeliest: 'C9', options: ['C9'] });
  });

  it('does not guess from one or two notes, but says what they are part of', () => {
    expect(readChord([])).toEqual({ likeliest: null, options: [] });
    const fifth = read('C G C');
    expect(fifth.likeliest).toBeNull();
    expect(fifth.options.slice(0, 2)).toEqual(['C', 'Cm']);
    expect(fifth.options).toContain('Am7');
    expect(read('C').options).toContain('F');
  });

  it('offers every chord on one of the notes when none has them all', () => {
    const hendrix = read('E G# D G'); // E7#9, which the app doesn't know
    expect(hendrix.likeliest).toBeNull();
    expect(hendrix.options.slice(0, 3)).toEqual(['E', 'Em', 'E7']);
    expect(hendrix.options).toHaveLength(4 * CHORD_TYPES.length);
  });

  it('knows how usual every chord type is', () => {
    expect([...USUAL_TYPES].sort()).toEqual(CHORD_TYPES.map((t) => t.id).sort());
  });

  it('finds every chord there is from its own notes, root lowest', () => {
    for (let root = 0; root < 12; root++) {
      for (const { id: type } of CHORD_TYPES) {
        const id = `${root}:${type}`;
        const notes = [...chordToneRoles(id).keys()];
        if (notes.length <= 4) expect(readChord(notes).likeliest).toBe(id);
      }
    }
  });
});
