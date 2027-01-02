import { describe, it, expect } from 'vitest';
import { buildFretboardModel, effectiveRootNote, noteNamer, pickTextColor, strumPath } from './fretboardLayout';
import { createFretboard } from '../store/factories';
import { CHORD_PALETTE, DEFAULT_NOTE_STYLE } from '../store/colorPresets';
import { chordDisplayName, DEGREE_COLORS, progressionChords, TUNINGS } from '../music-theory';

describe('chord voicing (keep) + refine', () => {
  it('shows every position of a chord with no keep filter', () => {
    const fb = createFretboard({ chords: [{ id: '0:maj' }] }); // C major = C E G
    const chordCells = buildFretboardModel(fb).cells.filter((c) => c.highlight.layer === 'chord');
    expect(chordCells.length).toBeGreaterThan(3);
  });

  it('narrows a chord to only its kept positions', () => {
    const fb = createFretboard({ chords: [{ id: '0:maj' }] });
    const all = buildFretboardModel(fb).cells.filter((c) => c.highlight.layer === 'chord');
    const pick = all[0];

    const narrowed = createFretboard({
      chords: [{ id: '0:maj', keep: [{ stringIndex: pick.stringIndex, fret: pick.fret }] }],
    });
    const chordCells = buildFretboardModel(narrowed).cells.filter((c) => c.highlight.layer === 'chord');

    expect(chordCells).toHaveLength(1);
    expect(chordCells[0].stringIndex).toBe(pick.stringIndex);
    expect(chordCells[0].fret).toBe(pick.fret);
  });

  it('marks kept vs candidate notes while refining', () => {
    const fb = createFretboard({ chords: [{ id: '0:maj' }] });
    const pick = buildFretboardModel(fb).cells.find((c) => c.highlight.layer === 'chord')!;

    const model = buildFretboardModel(fb, {
      refine: { chordIndex: 0, keepKeys: new Set([`${pick.stringIndex}:${pick.fret}`]) },
    });
    const kept = model.cells.filter((c) => c.highlight.keepState === 'kept');
    const candidate = model.cells.filter((c) => c.highlight.keepState === 'candidate');

    expect(kept).toHaveLength(1);
    expect(candidate.length).toBeGreaterThan(0);
  });
});

// Both show on the same neck, so a chord's color must never read as a degree.
describe('chord colors', () => {
  it('are light with dark text, where the degrees are dark with white text', () => {
    const text = (colors: string[]) => [...new Set(colors.map(pickTextColor))];
    expect(text(DEGREE_COLORS.map((d) => d.color))).toEqual(['#ffffff']);
    expect(text(CHORD_PALETTE)).toEqual(['#12151c']);
    expect(new Set(CHORD_PALETTE).size).toBe(8);
  });

  it('are not what writes a note while choosing which to keep', () => {
    const fb = { ...createFretboard(), chords: CHORD_PALETTE.map(() => ({ id: '0:maj' })) };
    CHORD_PALETTE.forEach((color, chordIndex) => {
      const { cells } = buildFretboardModel(fb, { refine: { chordIndex, keepKeys: new Set() } });
      const { fill, stroke, textColor } = cells.find((c) => c.pc === 0)!.highlight;
      expect(pickTextColor(fill)).toBe('#12151c');
      expect([stroke, textColor]).not.toContain(color);
    });
  });
});

describe('interval peek (hold a note)', () => {
  const fb = createFretboard({
    chords: [{ id: '0:maj' }],
    keyId: '0:major',
    rootNote: 0,
    selectedNotes: [{ stringIndex: 0, fret: 2, style: DEFAULT_NOTE_STYLE }], // F#, not in C major
  });
  const A = 9;
  const { cells } = buildFretboardModel(fb, { peekRoot: A });

  it('shows only the key\'s notes, as degrees from the held note in their colors', () => {
    const lit = cells.filter((c) => c.highlight.layer !== null);
    expect(new Set(lit.map((c) => c.label))).toEqual(new Set(['R', '2', 'b3', '4', '5', 'b6', 'b7']));
    for (const c of lit) {
      const number = c.label === 'R' ? 1 : Number(c.label.slice(-1));
      expect(c.highlight.fill).toBe(DEGREE_COLORS[number - 1].color);
    }
  });

  it('hides pinned, chord and key colors, on every other note', () => {
    for (const c of cells.filter((c) => c.label === '')) expect(c.highlight.layer).toBeNull();
    expect(cells.find((c) => c.stringIndex === 0 && c.fret === 2)!.highlight.layer).toBeNull();
  });

  it('works from pitch class 0 and is off without a held note', () => {
    expect(buildFretboardModel(fb, { peekRoot: 0 }).cells.find((c) => c.pc === 0)!.label).toBe('R');
    expect(buildFretboardModel(fb, { peekRoot: null })).toEqual(buildFretboardModel(fb));
  });
});

describe('capo', () => {
  it('open strings show the note heard at the capo; fretted notes do not move', () => {
    const { cells } = buildFretboardModel(createFretboard({ capo: 2 }));
    const label = (fret: number) => cells.find((c) => c.stringIndex === 0 && c.fret === fret)!.label;
    expect(label(0)).toBe('F#');
    expect(label(2)).toBe('F#');
    expect(label(3)).toBe('G');
  });

  it('an open pinned note is the root at the capo', () => {
    const selectedNotes = [{ stringIndex: 0, fret: 0, style: DEFAULT_NOTE_STYLE }];
    expect(effectiveRootNote(createFretboard({ capo: 2, selectedNotes }))).toBe(6);
  });
});

describe('strumming', () => {
  const model = buildFretboardModel(createFretboard());
  const at = (stringIndex: number, fret: number, dx = 0) => {
    const c = model.cells.find((k) => k.stringIndex === stringIndex && k.fret === fret)!;
    return { x: c.x + dx, y: c.y };
  };
  const strings = (hits: { cell: { stringIndex: number } }[]) => hits.map((h) => h.cell.stringIndex);

  it('plays every string crossed, in order, however far the pointer jumps', () => {
    const { hits, last } = strumPath(model, at(0, 3), at(5, 3), null);
    expect(strings(hits)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(hits.every((h) => h.cell.fret === 3)).toBe(true);
    expect(hits.map((h) => h.at)).toEqual([...hits.map((h) => h.at)].sort((a, b) => a - b));
    expect(last?.stringIndex).toBe(5);
  });

  it('plays in the gap between two dots of a string', () => {
    expect(strings(strumPath(model, at(1, 3, 18), at(3, 3, 18), null).hits)).toEqual([1, 2, 3]);
  });

  it('does not replay the note it is on until it leaves for another or off the neck', () => {
    const first = strumPath(model, at(5, 3), at(5, 3), null);
    expect(strumPath(model, at(5, 3), at(5, 3, 5), first.last).hits).toEqual([]);
    const above = { x: at(5, 3).x, y: 0 };
    const off = strumPath(model, at(5, 3), above, first.last);
    expect(off.last).toBeNull();
    expect(strings(strumPath(model, above, at(4, 3), off.last).hits)).toEqual([5, 4]);
  });

  it('does not play behind the capo', () => {
    const capo = buildFretboardModel(createFretboard({ capo: 4 }));
    expect(strumPath(capo, at(0, 2), at(5, 2), null).hits).toEqual([]);
    expect(strumPath(capo, at(0, 0), at(5, 0), null).hits).toHaveLength(6);
  });
});

describe('what a fretboard calls its notes', () => {
  const ALL = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  const names = (fb: Parameters<typeof createFretboard>[0], songKeyId?: string) =>
    ALL.map(noteNamer(createFretboard(fb), songKeyId)).join(' ');
  const label = (fb: Parameters<typeof createFretboard>[0], pc: number, songKeyId?: string) =>
    buildFretboardModel(createFretboard(fb), { songKeyId }).cells.find((c) => c.pc === pc)!;

  it('is what the key calls them: its own or, without one, the song\'s', () => {
    expect(label({ keyId: '5:major' }, 10).label).toBe('Bb');
    expect(label({}, 10, '5:major').label).toBe('Bb');
    expect(label({ keyId: '11:major' }, 10, '5:major').label).toBe('A#');
    expect(label({ keyId: '0:minor-pentatonic' }, 3).label).toBe('Eb');
  });

  it('is the same in Intervals mode, under the degree', () => {
    const fb = { displayMode: 'intervals' as const, rootNote: 5, keyId: '5:major' };
    expect(label(fb, 10)).toMatchObject({ label: '4', subLabel: 'Bb' });
  });

  it('follows the ♭ checkbox only without a key, or with a broken one', () => {
    expect(names({})).toBe('C C# D D# E F F# G G# A A# B');
    expect(names({ preferFlats: true })).toBe('C Db D Eb E F Gb G Ab A Bb B');
    expect(names({ keyId: '99:bogus' })).toBe(names({}));
    expect(names({ keyId: '4:major', preferFlats: true })).toBe(names({ keyId: '4:major' }));
  });

  it('is the same on an open string as in the tuning, without a key', () => {
    for (const { id, labels } of TUNINGS) {
      const { cells } = buildFretboardModel(createFretboard({ tuningId: id }));
      expect(cells.filter((c) => c.fret === 0).map((c) => c.label), id).toEqual(labels);
    }
    expect(names({ tuningId: 'half-step-down', keyId: '4:major' })).toContain('D#'); // a key still decides
  });

  it('is what the major scale of the root calls them in Intervals mode, without a key', () => {
    const fromF = { displayMode: 'intervals' as const, rootNote: 5 };
    expect(label(fromF, 10)).toMatchObject({ label: '4', subLabel: 'Bb' });
    expect(names({ ...fromF, rootNote: 10 })).toBe('C Db D Eb E F Gb G Ab A Bb B');
    expect(names({ ...fromF, rootNote: 9 })).toBe(names({})); // A major has sharps
    expect(names({ ...fromF, displayMode: 'notes' })).toBe(names({}));
    // While a note is held, from that note, whatever the mode.
    const held = buildFretboardModel(createFretboard(), { peekRoot: 5 }).cells.find((c) => c.pc === 10)!;
    expect(held).toMatchObject({ label: '4', subLabel: 'Bb' });
    // And the bars under it agree.
    const notes = [1, 3, 3, 3].map((fret, i) => ({ stringIndex: i + 1, fret })); // x1333x
    const fb = createFretboard({ ...fromF, progression: { target: 'third', bars: [{ notes }] } });
    expect(progressionChords(fb, null, null, noteNamer(fb, undefined))[0]!.name).toBe('Bb');
  });

  it('comes from the chords without a key, each spelled from its root', () => {
    const chords = (...ids: string[]) => ({ chords: ids.map((id) => ({ id })) });
    const called = (...ids: string[]) => {
      const nameOf = noteNamer(createFretboard(chords(...ids)), undefined);
      return ids.map((id) => chordDisplayName(id, nameOf)).join(' ');
    };
    expect(names(chords('0:7'))).toBe('C Db D Eb E F Gb G Ab A Bb B'); // C7 has a Bb
    expect(names(chords('4:7'))).toBe('C C# D D# E F F# G G# A A# B'); // E7 a G#
    expect(names(chords('0:7', '4:7'))).toMatch(/G# A Bb/); // and both, both
    expect(called('10:maj')).toBe('Bb'); // A# would have a C##
    expect(called('5:min', '10:min', '0:7')).toBe('Fm Bbm C7');
    expect(called('1:min', '9:maj', '4:maj')).toBe('C#m A E');
    expect(called('6:maj', '11:maj', '1:maj')).toBe('F# B C#'); // not Gb B Db, with F# and Gb
    // The ♭ checkbox is for choosing flats where sharps read as well.
    expect(called('6:maj')).toBe('F#');
    expect(chordDisplayName('6:maj', noteNamer(createFretboard({ ...chords('6:maj'), preferFlats: true }), undefined))).toBe(
      'Gb',
    );
    // In Intervals mode, what the scale of the root doesn't have.
    expect(names({ ...chords('9:7'), displayMode: 'intervals', rootNote: 5 })).toBe('C C# D Eb E F Gb G Ab A Bb B');
  });

  it('is in the bars what it is on the neck, without a key either', () => {
    const notes = [3, 2, 3, 1].map((fret, i) => ({ stringIndex: i + 1, fret })); // x3231x: C7
    const fb = createFretboard({ progression: { target: 'seventh', bars: [{ notes }] } });
    const [bar] = progressionChords(fb, null, null, noteNamer(fb, undefined));
    expect(bar).toMatchObject({ name: 'C7', targets: [{ label: 'b7', note: 'Bb' }] });
    expect(bar!.notes.map((n) => n.note).join(' ')).toBe('C E Bb C');
    expect(label(fb, 10).label).toBe('Bb');
  });

  it('spells a note outside the key as the chord that has it does', () => {
    const inC = { keyId: '0:major' };
    expect(names(inC)).toBe('C Db D Eb E F F# G Ab A Bb B');
    expect(names({ ...inC, chords: [{ id: '4:7' }] })).toBe('C Db D Eb E F F# G G# A Bb B'); // E7
    expect(names({ ...inC, chords: [{ id: '5:min' }, { id: '4:7' }] })).toContain('Ab'); // Fm came first
    // What the key calls its own notes doesn't change: the G# of A major, though Fm has an Ab.
    expect(names({ keyId: '9:major', chords: [{ id: '5:min' }] })).toContain('G#');
  });

  it('agrees with the bars of the backing track', () => {
    const notes = [0, 2, 2, 1].map((fret, stringIndex) => ({ stringIndex, fret })); // E B E G#
    const progression = { target: 'third' as const, bars: [{ notes }] };
    expect(names({ keyId: '0:major', progression })).toContain('G#');
  });
});

describe('the key intervals are read in', () => {
  const labels = (fb: Parameters<typeof createFretboard>[0], songKeyId?: string) => {
    const { cells } = buildFretboardModel(createFretboard({ displayMode: 'intervals', rootNote: 2, ...fb }), {
      songKeyId,
    });
    return [...new Set(cells.map((c) => c.label))].filter(Boolean).sort();
  };
  const MINOR = ['2', '4', '5', 'R', 'b3', 'b6', 'b7'];
  const MAJOR = ['2', '3', '4', '5', '6', '7', 'R'];

  it('Intervals mode follows the fretboard\'s key, then the song\'s, then the major scale', () => {
    expect(labels({ keyId: '2:minor' })).toEqual(MINOR);
    expect(labels({ keyId: null }, '2:minor')).toEqual(MINOR);
    expect(labels({ keyId: '2:major' }, '2:minor')).toEqual(MAJOR);
    expect(labels({ keyId: null })).toEqual(MAJOR);
  });
});

describe('target notes on the fretboard', () => {
  // The 3rd of F: A, green like every 3rd.
  const third = { pc: 9, label: '3', note: 'A', ...DEGREE_COLORS[2] };
  const view = { notes: [third], phase: 'coming' as const, frets: null };
  const shown = (cells: ReturnType<typeof buildFretboardModel>['cells']) => cells.filter((c) => c.target);

  it('show wherever the note is, without touching what is under them', () => {
    const fb = createFretboard({
      chords: [{ id: '0:maj' }],
      keyId: '0:major',
      selectedNotes: [{ stringIndex: 1, fret: 0, style: DEFAULT_NOTE_STYLE }], // an open A
    });
    const plain = buildFretboardModel(fb);
    const model = buildFretboardModel(fb, { target: view });
    expect(shown(plain.cells)).toEqual([]);
    expect(shown(model.cells).map((c) => c.pc)).toEqual(plain.cells.filter((c) => c.pc === 9).map(() => 9));
    expect(model.cells.map((c) => c.highlight)).toEqual(plain.cells.map((c) => c.highlight));
  });

  it('are an open ring before the chord, filled in as it arrives', () => {
    const at = (phase: 'coming' | 'landed') =>
      shown(buildFretboardModel(createFretboard(), { target: { ...view, phase } }).cells)[0].target!;
    expect(at('coming')).toMatchObject({ label: '3', note: 'A', stroke: DEGREE_COLORS[2].color });
    expect(at('coming').fill).not.toBe(DEGREE_COLORS[2].color);
    expect(at('landed').fill).toBe(DEGREE_COLORS[2].color);
  });

  it('keep to the chosen frets', () => {
    const { cells } = buildFretboardModel(createFretboard(), { target: { ...view, frets: { from: 5, to: 9 } } });
    const frets = shown(cells).map((c) => c.fret);
    expect(frets.length).toBeGreaterThan(0);
    expect(frets.every((f) => f >= 5 && f <= 9)).toBe(true);
  });

  it('stand out among the notes of the chord sounding', () => {
    const root = { pc: 0, label: 'R', note: 'C', ...DEGREE_COLORS[0] };
    const sounding = { notes: [root, { ...third, label: '6' }], frets: { from: 0, to: 5 } };
    const { cells } = buildFretboardModel(createFretboard(), { target: view, sounding });
    const at = (pc: number) => shown(cells).filter((c) => c.pc === pc);
    expect(at(9).every((c) => c.target!.phase === 'coming' && c.target!.label === '3')).toBe(true);
    expect(at(0).length).toBeGreaterThan(0);
    expect(at(0).every((c) => c.target!.phase === 'sounding' && c.fret <= 5)).toBe(true);
    expect(at(0)[0].target!.fill).toMatch(/^#[0-9a-f]{6}$/);
    expect(at(0)[0].target!.fill).not.toBe(DEGREE_COLORS[0].color);
  });

  it('can be just ringed while their chord sounds, with everything else as it was', () => {
    const fb = createFretboard({ selectedNotes: [{ stringIndex: 1, fret: 0, style: DEFAULT_NOTE_STYLE }] });
    const plain = buildFretboardModel(fb);
    const outlined = { notes: [third], frets: { from: 0, to: 5 } };
    const { cells } = buildFretboardModel(fb, { outlined });
    const ringed = cells.filter((c) => c.outline);
    expect(ringed.length).toBeGreaterThan(0);
    expect(ringed.every((c) => c.pc === 9 && c.fret <= 5 && c.outline === DEGREE_COLORS[2].color)).toBe(true);
    expect(cells.map(({ outline: _, ...c }) => c)).toEqual(plain.cells.map(({ outline: _, ...c }) => c));
    // What is drawn over the note has a ring of its own.
    const over = buildFretboardModel(fb, { outlined, target: view }).cells;
    expect(over.some((c) => c.outline)).toBe(false);
    expect(buildFretboardModel(fb, { outlined, peekRoot: 0 }).cells.some((c) => c.outline)).toBe(false);
  });

  it('give way to the notes chosen for the bar being edited, which are only where they were put', () => {
    const at = { stringIndex: 1, fret: 0, midi: 45, pc: 9, note: 'A' };
    const chosen = (note: object) =>
      shown(buildFretboardModel(createFretboard(), { chosen: [{ ...at, ...note }] }).cells).map((c) => ({
        ...c.target!,
        on: [c.stringIndex, c.fret],
      }));
    expect(chosen({ degree: third })).toEqual([
      expect.objectContaining({ on: [1, 0], phase: 'chosen', label: '3', note: 'A', fill: DEGREE_COLORS[2].color }),
    ]);
    // Without a chord there is no degree: just its name.
    const [unknown] = chosen({});
    expect(unknown).toMatchObject({ label: 'A' });
    expect(unknown.note).toBeUndefined();
  });

  it('do not show behind the capo, nor during an interval peek', () => {
    const both = { target: view, sounding: { notes: [third], frets: null } };
    const capo = buildFretboardModel(createFretboard({ capo: 4 }), both);
    expect(shown(capo.cells).some((c) => c.behindCapo)).toBe(false);
    expect(shown(buildFretboardModel(createFretboard(), { ...both, peekRoot: 0 }).cells)).toEqual([]);
  });
});
