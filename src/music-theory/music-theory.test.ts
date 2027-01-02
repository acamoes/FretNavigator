import { describe, it, expect } from 'vitest';
import {
  ALL_PITCH_CLASSES,
  chordToneRoles,
  chordDisplayName,
  chordNumeral,
  intervalLabel,
  keyPitchClasses,
  mod12,
  noteName,
  noteNamesIn,
  parseNote,
  openStringMidi,
  pitchAt,
  soundingFret,
  scalePitchClasses,
  getScaleType,
  chordId,
  keyId,
  parseKeyId,
  parseChordId,
  getTuning,
  keySummary,
  SCALE_TYPES,
  tonicName,
  TUNINGS,
} from './index';

describe('notes', () => {
  it('mod12 wraps into 0..11', () => {
    expect(mod12(0)).toBe(0);
    expect(mod12(12)).toBe(0);
    expect(mod12(-1)).toBe(11);
    expect(mod12(25)).toBe(1);
  });

  it('names pitch classes with sharps and flats', () => {
    expect(noteName(0)).toBe('C');
    expect(noteName(1)).toBe('C#');
    expect(noteName(1, true)).toBe('Db');
    expect(noteName(10, true)).toBe('Bb');
  });

  it('parses note names round-trip', () => {
    expect(parseNote('C')).toBe(0);
    expect(parseNote('F#')).toBe(6);
    expect(parseNote('Bb')).toBe(10);
    expect(parseNote('H')).toBeNull();
  });
});

describe('intervals', () => {
  it('labels intervals relative to a root', () => {
    // Root A (9)
    expect(intervalLabel(9, 9)).toBe('R');
    expect(intervalLabel(9, 0)).toBe('b3'); // A -> C is a minor 3rd
    expect(intervalLabel(9, 4)).toBe('5'); // A -> E is a perfect 5th
    expect(intervalLabel(9, 7)).toBe('b7'); // A -> G is a minor 7th
  });
});

describe('scales / keys', () => {
  it('C major has natural notes only', () => {
    const pcs = scalePitchClasses(0, getScaleType('major')!);
    expect([...pcs].sort((a, b) => a - b)).toEqual([0, 2, 4, 5, 7, 9, 11]);
  });

  it('A minor equals C major note set', () => {
    const aMinor = keyPitchClasses(keyId(9, 'minor'));
    const cMajor = keyPitchClasses(keyId(0, 'major'));
    expect([...aMinor].sort((a, b) => a - b)).toEqual([...cMajor].sort((a, b) => a - b));
  });

  it('minor pentatonic has 5 notes', () => {
    expect(keyPitchClasses(keyId(9, 'minor-pentatonic')).size).toBe(5);
  });

  it('round-trips key ids', () => {
    const parsed = parseKeyId(keyId(2, 'mixolydian'));
    expect(parsed?.root).toBe(2);
    expect(parsed?.scale.id).toBe('mixolydian');
  });
});

describe('chords', () => {
  it('Cmaj7 tones map to correct interval roles', () => {
    const roles = chordToneRoles(chordId(0, 'maj7'));
    expect(roles.get(0)).toBe(0); // C = root
    expect(roles.get(4)).toBe(4); // E = major 3rd
    expect(roles.get(7)).toBe(7); // G = 5th
    expect(roles.get(11)).toBe(11); // B = major 7th
    expect(roles.size).toBe(4);
  });

  it('D7 contains F# and C', () => {
    const roles = chordToneRoles(chordId(2, '7'));
    // D F# A C
    expect([...roles.keys()].sort((a, b) => a - b)).toEqual([0, 2, 6, 9]);
  });

  it('round-trips chord ids', () => {
    const parsed = parseChordId(chordId(11, 'min'));
    expect(parsed?.root).toBe(11);
    expect(parsed?.type.id).toBe('min');
  });

  it('formats chord display names', () => {
    expect(chordDisplayName(chordId(0, 'maj7'))).toBe('Cmaj7');
    expect(chordDisplayName(chordId(9, 'min'))).toBe('Am');
    expect(chordDisplayName(chordId(2, '7'))).toBe('D7');
    expect(chordDisplayName(chordId(10, 'maj'), (pc) => noteName(pc, true))).toBe('Bb');
  });
});

describe('diatonic harmony', () => {
  it('C major harmonizes into the textbook triads', () => {
    const s = keySummary(keyId(0, 'major'))!;
    expect(s.notes).toEqual(['C', 'D', 'E', 'F', 'G', 'A', 'B']);
    expect(s.chords.map((c) => c.numeral)).toEqual(['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°']);
    expect(s.chords.map((c) => c.triadName)).toEqual(['C', 'Dm', 'Em', 'F', 'G', 'Am', 'Bdim']);
  });

  it('C major sevenths put the dominant on G', () => {
    const s = keySummary(keyId(0, 'major'))!;
    expect(s.chords.map((c) => c.seventhName)).toEqual([
      'Cmaj7',
      'Dm7',
      'Em7',
      'Fmaj7',
      'G7',
      'Am7',
      'Bm7b5',
    ]);
    expect(s.chords[4].seventhNotes).toBe('G B D F');
    expect(s.chords[6].functionName).toBe('Leading tone'); // B is a semitone under C
  });

  it('A minor numerals are relative to the scale, without flats', () => {
    const s = keySummary(keyId(9, 'minor'))!;
    expect(s.notes).toEqual(['A', 'B', 'C', 'D', 'E', 'F', 'G']);
    expect(s.chords.map((c) => c.numeral)).toEqual(['i', 'ii°', 'III', 'iv', 'v', 'VI', 'VII']);
    expect(s.chords[6].functionName).toBe('Subtonic'); // G is a whole tone under A
  });

  it('spells flat keys with flats, never as sharps', () => {
    const s = keySummary(keyId(3, 'major'))!; // Eb major
    expect(s.notes).toEqual(['Eb', 'F', 'G', 'Ab', 'Bb', 'C', 'D']);
    expect(s.tonicName).toBe('Eb');
    expect(s.notes.join('')).not.toContain('#');
  });

  it('breaks the F#/Gb tie towards sharps', () => {
    const s = keySummary(keyId(6, 'major'))!;
    expect(s.notes).toEqual(['F#', 'G#', 'A#', 'B', 'C#', 'D#', 'E#']);
  });

  it('harmonic minor raises the dominant to a major chord', () => {
    const s = keySummary(keyId(9, 'harmonic-minor'))!;
    expect(s.notes).toEqual(['A', 'B', 'C', 'D', 'E', 'F', 'G#']);
    expect(s.chords[4].triadName).toBe('E'); // major V, not Em
    expect(s.chords[4].seventhName).toBe('E7');
    expect(s.chords[6].triadName).toBe('G#dim');
    expect(s.chords[0].seventhName).toBe('AmMaj7'); // needs the mMaj7 type
    expect(s.chords[2].seventhName).toBe('Cmaj7#5');
  });

  it('spells the notes of each triad as the key does', () => {
    const triads = (id: string) => keySummary(id)!.chords.map((c) => c.triadNotes.join(' '));
    expect(triads(keyId(0, 'major'))).toEqual(['C E G', 'D F A', 'E G B', 'F A C', 'G B D', 'A C E', 'B D F']);
    expect(triads(keyId(3, 'major'))[3]).toBe('Ab C Eb');
    // And what its seventh chord adds.
    expect(keySummary(keyId(0, 'major'))!.chords.map((c) => c.seventhNote).join(' ')).toBe('B C D E F G A');
    expect(keySummary(keyId(9, 'harmonic-minor'))!.chords[0].seventhNote).toBe('G#');
  });

  it('measures the steps between the notes of a key', () => {
    const steps = (id: string) => keySummary(id)!.steps;
    expect(steps(keyId(7, 'major'))).toEqual([2, 2, 1, 2, 2, 2]);
    expect(steps(keyId(9, 'minor'))).toEqual([2, 1, 2, 2, 1, 2]);
    expect(steps(keyId(9, 'harmonic-minor'))).toEqual([2, 1, 2, 2, 1, 3]);
  });

  it('has a name for every step its keys take', () => {
    for (const scale of SCALE_TYPES) {
      for (const step of keySummary(keyId(0, scale.id))!.steps) expect([1, 2, 3]).toContain(step);
    }
  });

  it('names the quality of the chord on each degree', () => {
    const qualities = (id: string) => keySummary(id)!.chords.map((c) => c.quality);
    expect(qualities(keyId(2, 'minor'))).toEqual(['Minor', 'Diminished', 'Major', 'Minor', 'Minor', 'Major', 'Major']);
    expect(qualities(keyId(9, 'harmonic-minor'))[2]).toBe('Augmented'); // III+
  });

  it('finds the dominant 7ths by their sound, not by their degree', () => {
    const dominants = (id: string) =>
      keySummary(id)!
        .chords.filter((c) => c.isDominant)
        .map((c) => `${c.numeral} ${c.seventhName}`);
    expect(dominants(keyId(0, 'major'))).toEqual(['V G7']);
    expect(dominants(keyId(2, 'minor'))).toEqual(['VII C7']); // its v is Am7
    expect(dominants(keyId(9, 'harmonic-minor'))).toEqual(['V E7']);
    expect(dominants(keyId(9, 'melodic-minor'))).toEqual(['IV D7', 'V E7']);
  });

  it('pentatonic scales report notes but no diatonic chords', () => {
    const s = keySummary(keyId(0, 'major-pentatonic'))!;
    expect(s.notes).toHaveLength(5);
    expect(s.chords).toEqual([]);
  });

  it('spells pentatonic and blues scales like the scale they come from', () => {
    const notes = (root: number, scale: string) => keySummary(keyId(root, scale))!.notes.join(' ');
    expect(notes(0, 'minor-pentatonic')).toBe('C Eb F G Bb');
    expect(notes(10, 'minor-pentatonic')).toBe('Bb Db Eb F Ab');
    expect(notes(4, 'minor-pentatonic')).toBe('E G A B D');
    expect(notes(10, 'major-pentatonic')).toBe('Bb C D F G');
    expect(notes(4, 'major-pentatonic')).toBe('E F# G# B C#');
    expect(notes(7, 'blues')).toBe('G Bb C Db D F'); // its b5 is a D lowered, not a C#
    expect(notes(9, 'blues')).toBe('A C D Eb E G');
  });

  it('names a tonic as its key does', () => {
    expect([1, 3, 8, 10].map((pc) => tonicName(pc, 'major'))).toEqual(['Db', 'Eb', 'Ab', 'Bb']);
    expect([1, 3, 8, 10].map((pc) => tonicName(pc, 'minor'))).toEqual(['C#', 'D#', 'G#', 'Bb']);
  });

  it('has a right name for all twelve notes in every key', () => {
    const pcOf = (name: string) =>
      [...name.slice(1)].reduce((pc, sign) => pc + (sign === '#' ? 1 : -1), parseNote(name[0])!);
    for (const scale of SCALE_TYPES) {
      for (const root of ALL_PITCH_CLASSES) {
        const names = noteNamesIn(keyId(root, scale.id))!;
        expect(names.map((n) => mod12(pcOf(n))), `${root}:${scale.id}`).toEqual(ALL_PITCH_CLASSES);
        const own = keySummary(keyId(root, scale.id))!.notes;
        expect(own.every((n) => names.includes(n)), `${root}:${scale.id}`).toBe(true);
      }
    }
    expect(noteNamesIn('99:bogus')).toBeNull();
    expect(noteNamesIn(undefined)).toBeNull();
  });

  it('returns null for an unparseable key', () => {
    expect(keySummary('99:bogus')).toBeNull();
    expect(keySummary('')).toBeNull();
  });
});

describe('the numeral of a chord in a key', () => {
  const C_MAJOR = '0:major';
  const A_MINOR = '9:minor';

  it('is the table’s for every chord the key builds, triad or seventh', () => {
    for (const root of ALL_PITCH_CLASSES) {
      for (const scale of SCALE_TYPES) {
        const key = keyId(root, scale.id);
        for (const c of keySummary(key)!.chords) {
          expect([chordNumeral(c.triadId, key), chordNumeral(c.seventhId, key)]).toEqual([c.numeral, c.numeral]);
        }
      }
    }
  });

  it('is cased by the chord itself, not by the one the key has there', () => {
    expect(chordNumeral('4:maj', A_MINOR)).toBe('V'); // E, where the key has Em
    expect(chordNumeral('2:7', C_MAJOR)).toBe('II'); // D7
    expect(chordNumeral('5:min', C_MAJOR)).toBe('iv'); // Fm
    expect(chordNumeral('7:aug', C_MAJOR)).toBe('V+');
    expect(chordNumeral('11:dim7', C_MAJOR)).toBe('vii°');
  });

  it('of a sus chord, which has no 3rd, goes by the key’s', () => {
    expect(chordNumeral('2:sus4', C_MAJOR)).toBe('ii');
    expect(chordNumeral('7:sus4', C_MAJOR)).toBe('V');
    expect(chordNumeral('11:sus4', C_MAJOR)).toBe('vii');
    expect(chordNumeral('10:sus2', C_MAJOR)).toBe('bVII');
  });

  it('lowers or raises a degree for a root outside the key, counted in its scale', () => {
    const roots = (key: string, pcs: number[]) => pcs.map((pc) => chordNumeral(chordId(pc, 'maj'), key));
    expect(roots(C_MAJOR, [1, 3, 6, 8, 10])).toEqual(['bII', 'bIII', '#IV', 'bVI', 'bVII']);
    expect(roots(A_MINOR, [0, 5, 7])).toEqual(['III', 'VI', 'VII']);
    expect(chordNumeral('8:dim', A_MINOR)).toBe('#vii°'); // G#dim
    expect(chordNumeral('11:maj', '1:major')).toBe('bVII'); // B in Db major, though not written Cb
    for (const scale of SCALE_TYPES) {
      const numerals = roots(keyId(0, scale.id), [...ALL_PITCH_CLASSES]);
      expect(new Set(numerals).size).toBe(12);
      numerals.forEach((n) => expect(n).toMatch(/^[b#]?[IV]+$/));
    }
  });

  it('counts pentatonics and blues in the scale they come from', () => {
    expect(['9:7', '2:7', '4:7'].map((c) => chordNumeral(c, '9:blues'))).toEqual(['I', 'IV', 'V']);
    expect(chordNumeral('3:maj', '9:blues')).toBe('bV'); // Eb, the blue note
    expect(chordNumeral('4:min', '7:major-pentatonic')).toBe('vi');
  });

  it('needs a key and a chord', () => {
    expect(chordNumeral('0:maj', undefined)).toBeNull();
    expect(chordNumeral('nope', C_MAJOR)).toBeNull();
  });
});

describe('fretboard', () => {
  it('standard tuning open strings', () => {
    const t = getTuning('standard')!;
    expect(t.strings).toEqual([4, 9, 2, 7, 11, 4]); // E A D G B E
  });

  /** Semitones from each string up to the next, low → high. */
  const steps = (strings: number[]) => strings.slice(1).map((pc, i) => mod12(pc - strings[i]));
  const ofFamily = (family: string) => TUNINGS.filter((t) => t.family === family);

  it('keeps every tuning id that saved boards may reference', () => {
    for (const id of ['standard', 'drop-d', 'dadgad', 'open-g', 'open-d', 'half-step-down']) {
      expect(getTuning(id), id).toBeDefined();
    }
    expect(new Set(TUNINGS.map((t) => t.id)).size).toBe(TUNINGS.length);
  });

  it('includes C# Standard and Drop C#', () => {
    expect(getTuning('c-sharp-standard')!.strings).toEqual([1, 6, 11, 4, 8, 1]); // C# F# B E G# C#
    expect(getTuning('drop-c-sharp')!.strings).toEqual([1, 8, 1, 6, 10, 3]); // C# G# C# F# A# D#
  });

  it('standard tunings are E Standard moved down, named by the lowest string', () => {
    for (const t of ofFamily('standard')) {
      expect(steps(t.strings), t.id).toEqual([5, 5, 5, 4, 5]);
      expect(t.name.startsWith(`${t.labels[0]} Standard`), t.id).toBe(true);
    }
  });

  it('drop tunings lower only the lowest string a whole step, named by its new note', () => {
    for (const t of ofFamily('drop')) {
      expect(steps(t.strings), t.id).toEqual([7, 5, 5, 4, 5]);
      expect(t.name.startsWith(`Drop ${t.labels[0]}`), t.id).toBe(true);
    }
  });

  it('open tunings sound the major chord they are named for', () => {
    for (const t of ofFamily('open')) {
      const root = parseNote(t.name.split(' ')[1])!;
      const triad = [root, mod12(root + 4), mod12(root + 7)].sort((a, b) => a - b);
      expect([...new Set(t.strings)].sort((a, b) => a - b), t.id).toEqual(triad);
    }
  });

  it('pitchAt computes fretted notes', () => {
    // Low E string open (4) + 5 frets = A (9)
    expect(pitchAt(4, 5)).toBe(9);
    // A string (9) + 12 = octave A (9)
    expect(pitchAt(9, 12)).toBe(9);
  });

  it('with a capo, open strings sound at the capo and fretted notes are unchanged', () => {
    expect(soundingFret(0, 2)).toBe(2);
    expect(soundingFret(5, 2)).toBe(5);
    expect(soundingFret(0, 0)).toBe(0);
  });

  it('puts open strings in the right octave', () => {
    const midi = (id: string) => getTuning(id)!.strings.map((_, i) => openStringMidi(getTuning(id)!, i));
    expect(midi('standard')).toEqual([40, 45, 50, 55, 59, 64]); // E2 A2 D3 G3 B3 E4
    expect(midi('drop-d')).toEqual([38, 45, 50, 55, 59, 64]);
    expect(midi('b-standard')).toEqual([35, 40, 45, 50, 54, 59]);
    expect(midi('open-a')).toEqual([40, 45, 52, 57, 61, 64]);
    for (const t of TUNINGS) {
      const notes = midi(t.id);
      expect(notes.map(mod12), t.id).toEqual(t.strings);
      expect([...notes].sort((a, b) => a - b), t.id).toEqual(notes); // low to high
    }
  });
});
