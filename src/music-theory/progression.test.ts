import { describe, expect, it } from 'vitest';
import type { FretPosition, Progression, ProgressionBar, TargetId } from '../types';
import {
  barAfter,
  BarChord,
  BarRange,
  chordToneRoles,
  CHORD_TYPES,
  filledBars,
  Lead,
  loopedBars,
  Neck,
  progressionChords,
  rootsInKey,
  SCALE_TYPES,
  targetCue,
  TARGETS,
} from './index';

const C_MAJOR = '0:major';
// Frets from the low string up; x = not played.
const C = 'x320xx';
const F = 'xx321x';
const G = '320xxx';
const G7 = '3x343x';
const AM = 'x0221x';
const E = '0221xx';

const at = (shape: string): FretPosition[] =>
  [...shape].flatMap((fret, stringIndex) => (fret === 'x' ? [] : [{ stringIndex, fret: Number(fret) }]));
type Shape = string | (Partial<ProgressionBar> & { shape: string });
const progression = (shapes: Shape[], target: TargetId = 'third'): Progression => ({
  target,
  bars: shapes.map((s) => {
    const { shape, ...rest } = typeof s === 'string' ? { shape: s } : s;
    return { notes: at(shape), ...rest };
  }),
});
const neck = (shapes: Shape[], target?: TargetId, patch: Partial<Neck> = {}): Neck => ({
  tuningId: 'standard',
  numFrets: 15,
  capo: 0,
  preferFlats: false,
  keyId: null,
  progression: progression(shapes, target),
  ...patch,
});
const read = (n: Neck, key?: string, loop?: BarRange | null) => progressionChords(n, key, loop) as BarChord[];
const names = (n: Neck, key?: string) => progressionChords(n, key).map((c) => c?.name ?? null);
const targets = (n: Neck, key?: string) => read(n, key).map((c) => c.targets.map((t) => `${t.label}=${t.note}`).join(' '));
const notes = (n: Neck, key?: string) =>
  read(n, key).map((c) => c.notes.map((t) => `${t.degree?.label ?? '?'}=${t.note}`).join(' '));

describe('the chords of a progression', () => {
  it('are what the notes of each bar make; a bar without notes has none', () => {
    expect(names(neck([C, '', F, G7]))).toEqual(['C', null, 'F', 'G7']);
    expect(names(neck([]))).toEqual([]);
    expect(progressionChords(neck([], undefined, { progression: undefined }))).toEqual([null, null, null, null]);
  });

  it('do not change with the key, only how they are spelled', () => {
    const bar = neck(['x133xx']); // A# F A#
    const full = neck(['x1333x']); // A# F A# D
    expect(names(bar)).toEqual(['?']);
    expect(names(full)).toEqual(['A#']);
    expect(names({ ...full, preferFlats: true })).toEqual(['Bb']);
    expect(names(full, '5:major')).toEqual(['Bb']);
    expect(names(full, C_MAJOR)).toEqual(['Bb']);
    expect(names({ ...full, keyId: '6:major' }, '5:major')).toEqual(['A#']); // the fretboard's own key first
    expect(names({ ...full, keyId: '7:minor-pentatonic' })).toEqual(['Bb']); // five notes are enough to spell
  });

  it('have a numeral in the key that spells them, and none without a key or a chord', () => {
    const numerals = (n: Neck, key?: string) => progressionChords(n, key).map((c) => c?.numeral ?? null);
    expect(numerals(neck([C, F, '', G7]), C_MAJOR)).toEqual(['I', 'IV', null, 'V']);
    expect(numerals(neck([C, F, '', G7]), '5:major')).toEqual(['V', 'I', null, 'II']);
    expect(numerals(neck([C, F, G]))).toEqual([null, null, null]);
    expect(numerals(neck(['x3xxxx', C]), C_MAJOR)).toEqual([null, 'I']);
    // The fretboard's key before the song's, but one of seven notes before a pentatonic
    expect(numerals(neck([AM, C], undefined, { keyId: '9:minor' }), C_MAJOR)).toEqual(['i', 'III']);
    expect(numerals(neck([AM, C], undefined, { keyId: '9:minor-pentatonic' }), C_MAJOR)).toEqual(['vi', 'I']);
    expect(numerals(neck([AM, C], undefined, { keyId: '9:minor-pentatonic' }))).toEqual(['i', 'III']);
  });

  it('come with the notes chosen, from the lowest up, and what each is in the chord', () => {
    expect(notes(neck([C, G7]))).toEqual(['R=C 3=E 5=G', 'R=G b7=F 3=B 5=D']);
    expect(read(neck([C]))[0].notes.map((n) => n.midi)).toEqual([48, 52, 55]);
  });

  it('follow the tuning and the capo, which the positions stay in', () => {
    expect(names(neck([C], 'third', { tuningId: 'd-standard' }))).toEqual(['A#']);
    // An open string sounds at the capo: D F# and, from the open G string, A.
    expect(names(neck(['x540xx'], 'third', { capo: 2 }))).toEqual(['D']);
    expect(names(neck(['x540xx']))).toEqual(['Gmaj7']); // D F# G, without its 3rd
  });

  it('leave out the notes the neck does not have for now', () => {
    const high = neck([{ shape: C, notes: [...at(C), { stringIndex: 4, fret: 15 }] }]); // and a D
    expect(names(high)).toEqual(['Cadd9']);
    expect(names({ ...high, numFrets: 12 })).toEqual(['C']);
    expect(names(neck([C], 'third', { capo: 5 }))).toEqual(['?']); // only the open string sounds
  });

  it('can be chosen by hand among those the notes can be', () => {
    const sixth = 'x322x3'; // C E A G
    expect(names(neck([sixth]))).toEqual(['C6']);
    const chosen = neck([{ shape: sixth, chordId: '9:m7' }]);
    expect(names(chosen)).toEqual(['Am7']);
    expect(read(chosen)[0].options.map((o) => o.name)).toEqual(['C6', 'Am7']);
    // A choice the notes no longer allow gives way to what they say.
    expect(names(neck([{ shape: F, chordId: '9:m7' }]))).toEqual(['F']);
  });

  it('are unknown when the notes do not say, and then there is nothing to land on', () => {
    const fifth = neck(['355xxx', C]); // G D G
    expect(names(fifth)).toEqual(['?', 'C']);
    expect(read(fifth)[0]).toMatchObject({ chordId: null, tones: [], targets: [] });
    expect(notes(fifth)[0]).toBe('?=G ?=D ?=G');
    const chosen = neck([{ shape: '355xxx', chordId: '7:min' }]);
    expect(names(chosen)).toEqual(['Gm']);
    expect(targets(chosen)).toEqual(['b3=Bb']); // there, though not among the notes chosen
  });

  it('can be chosen for notes no chord has, which keep their distance from its root', () => {
    const hendrix = neck([{ shape: '0x678x', chordId: '4:7' }]); // E G# D G
    expect(names(hendrix)).toEqual(['E7']);
    expect(notes(hendrix)).toEqual(['R=E 3=G# b7=D b3=G']);
  });
});

describe('target notes', () => {
  it('are degrees of their own chord, not of the key', () => {
    expect(targets(neck([C, F, G], 'fifth'), C_MAJOR)).toEqual(['5=G', '5=C', '5=D']);
    expect(targets(neck([C, F, G], 'root'), C_MAJOR)).toEqual(['R=C', 'R=F', 'R=G']);
    expect(targets(neck([C, AM]), C_MAJOR)).toEqual(['3=E', 'b3=C']);
  });

  it('take from the key the 7th and the 9th the chord does not have', () => {
    expect(targets(neck([C, G], 'seventh'), C_MAJOR)).toEqual(['7=B', 'b7=F']);
    expect(targets(neck([G], 'guide'), C_MAJOR)).toEqual(['3=B b7=F']);
    expect(targets(neck([C], 'ninth'), C_MAJOR)).toEqual(['9=D']);
    // E over A minor: its 7th is the key's D, its 9th the key's F.
    expect(targets(neck([E], 'seventh'), '9:minor')).toEqual(['b7=D']);
    expect(targets(neck([E], 'ninth'), '9:minor')).toEqual(['b9=F']);
  });

  it('take them from the chord’s own major or minor scale without a key of seven notes', () => {
    for (const key of [undefined, 'junk', '0:blues']) {
      expect(targets(neck([C, AM], 'seventh'), key)).toEqual(['7=B', 'b7=G']);
      expect(targets(neck([C, AM], 'ninth'), key)).toEqual(['9=D', '9=B']);
    }
    // The fretboard's pentatonic doesn't hide the song's key.
    expect(targets(neck([G], 'seventh', { keyId: '0:major-pentatonic' }), C_MAJOR)).toEqual(['b7=F']);
  });

  it('call the 9th so in a chord that has it, and do not take it for the 3rd', () => {
    const add9 = neck([{ shape: C, notes: [...at(C), { stringIndex: 4, fret: 3 }] }]);
    expect(names(add9)).toEqual(['Cadd9']);
    expect(targets(add9)).toEqual(['3=E']);
    expect(notes(add9)).toEqual(['R=C 3=E 5=G 9=D']);
  });

  it('land on the suspended note where a sus chord has no 3rd', () => {
    expect(targets(neck(['x330xx', 'x300xx']))).toEqual(['4=F', '2=D']);
  });

  it('can be only the notes the chord before did not have, the last bar coming before the first', () => {
    expect(targets(neck([C, AM], 'new'))).toEqual(['5=G', 'R=A']);
    expect(targets(neck([G, G7], 'new'))).toEqual(['', 'b7=F']);
  });

  it('after notes without a chord, are those not among them', () => {
    expect(targets(neck(['355xxx', G], 'new'))[1]).toBe('3=B');
  });

  it('can be one bar’s own', () => {
    expect(targets(neck([C, { shape: F, target: 'root' }, G]), C_MAJOR)).toEqual(['3=E', 'R=F', '3=B']);
  });

  it('are there for any chord in any key, or none, with every note named once', () => {
    const OPEN = [4, 9, 2, 7, 11];
    const roots = Array.from({ length: 12 }, (_, root) => root);
    const keys = [null, ...SCALE_TYPES.filter((s) => s.intervals.length === 7).flatMap((s) => roots.map((r) => `${r}:${s.id}`))];
    const bars = roots.flatMap((root) =>
      CHORD_TYPES.flatMap((type) =>
        TARGETS.map(({ id }) => ({
          // Its own notes, without the 5th if it has five: a bar takes four.
          notes: type.intervals
            .filter((i) => type.intervals.length < 5 || i !== 7)
            .map((i, stringIndex) => ({ stringIndex, fret: (root + i - OPEN[stringIndex] + 24) % 12 })),
          chordId: `${root}:${type.id}`,
          target: id,
        })),
      ),
    );
    const sorted = (pcs: Iterable<number>) => [...pcs].sort((a, b) => a - b).join();
    const wrong: string[] = [];
    for (const keyId of keys) {
      const chords = read({ ...neck([]), keyId, progression: { bars, target: 'third' } });
      expect(chords).toHaveLength(bars.length);
      chords.forEach((c, i) => {
        const fine =
          c.chordId === bars[i].chordId &&
          c.name.startsWith(c.tones[0].note) &&
          sorted(c.tones.map((n) => n.pc)) === sorted(chordToneRoles(c.chordId).keys()) &&
          (c.targetId === 'new' || c.targets.length > 0) &&
          c.targets.every((t) => /^(R|[b#]{0,2}[1-9])$/.test(t.label) && t.note);
        if (!fine) wrong.push(`${keyId} ${c.name} ${c.targetId}`);
      });
    }
    expect(wrong).toEqual([]);
  });
});

describe('the names of a key’s twelve notes', () => {
  it('are its own, and what the others are usually heard as', () => {
    expect(rootsInKey(C_MAJOR).map((r) => r.name).join(' ')).toBe('C Db D Eb E F F# G Ab A Bb B');
    expect(rootsInKey('9:minor').map((r) => r.name).join(' ')).toBe('A Bb B C C# D D# E F F# G G#');
    expect(rootsInKey('1:major').find((r) => r.root === 3)!.name).toBe('E'); // not Fb
    expect(rootsInKey('0:blues')).toEqual([]);
  });
});

describe('looping some of the bars', () => {
  it('goes from the last of them back to the first, and to the next with notes otherwise', () => {
    const after = (filled: number[], looped: number[]) => filled.map((bar) => barAfter(bar, filled, looped));
    expect(after([0, 1, 2, 3], [1, 2])).toEqual([1, 2, 1, 0]);
    expect(after([0, 2, 3], [0, 2, 3])).toEqual([2, 3, 0]);
  });

  it('keeps to the bars with notes, or to all of them if the stretch has none', () => {
    expect(filledBars([{}, null, {}, null])).toEqual([0, 2]);
    expect(loopedBars([0, 2, 3], null)).toEqual([0, 2, 3]);
    expect(loopedBars([0, 2, 3], { from: 1, to: 2 })).toEqual([2]);
    expect(loopedBars([0, 2], { from: 3, to: 3 })).toEqual([0, 2]);
    expect(loopedBars([], null)).toEqual([]);
  });

  it('makes the last bar of the loop the one before its first', () => {
    const p = neck([C, F, G, C], 'new');
    const looped = (loop: BarRange | null) => read(p, C_MAJOR, loop)[1].targets.map((t) => t.note).join(' ');
    expect(looped(null)).toBe('F A'); // after C
    expect(looped({ from: 1, to: 2 })).toBe('F A C'); // after G
    expect(read(p, C_MAJOR, { from: 1, to: 1 })[1].changes).toBe(false);
  });

  it('looks past the bars without notes for the one before', () => {
    expect(read(neck([C, '', C, F])).map((c) => c?.changes)).toEqual([true, undefined, false, true]);
  });
});

describe('when targets show', () => {
  const chords = progressionChords(neck([C, C, F, G]), C_MAJOR);
  const cue = (bar: number, beat: number, opening = false, of = chords, next = (bar + 1) % of.length, lead?: Lead) =>
    targetCue(of, { bar, beat, opening, next, round: 0 }, lead);

  it('for two beats before the chord, and on its first', () => {
    expect(cue(1, 1)).toBeNull();
    expect(cue(1, 2)).toEqual({ bar: 2, phase: 'coming' });
    expect(cue(1, 3)).toEqual({ bar: 2, phase: 'coming' });
    expect(cue(2, 0)).toEqual({ bar: 2, phase: 'landed' });
    expect(cue(2, 1)).toBeNull();
  });

  it('sooner or later than that, if asked', () => {
    const coming = (lead: Lead) => [0, 1, 2, 3].map((beat) => cue(1, beat, false, chords, 2, lead)?.phase);
    expect(coming(1)).toEqual([undefined, undefined, undefined, 'coming']);
    expect(coming(2)).toEqual([undefined, undefined, 'coming', 'coming']);
    expect(coming(3)).toEqual([undefined, 'coming', 'coming', 'coming']);
  });

  it('for the bar jumped to, whichever it is', () => {
    expect(cue(3, 2, false, chords, 1)).toEqual({ bar: 1, phase: 'coming' });
    expect(cue(0, 3, false, chords, 1)).toBeNull(); // C to C
    expect(cue(1, 0, true)).toEqual({ bar: 1, phase: 'landed' });
  });

  it('not when the next bar repeats this one', () => {
    expect(cue(0, 2)).toBeNull();
    expect(cue(1, 0)).toBeNull();
  });

  it('going round from the last bar to the first', () => {
    expect(cue(3, 2)).toEqual({ bar: 0, phase: 'coming' });
    expect(cue(0, 0)).toEqual({ bar: 0, phase: 'landed' });
  });

  it('during the count-in, for the first chord', () => {
    expect(cue(-1, 0, true)).toBeNull();
    expect(cue(-1, 2, true)).toEqual({ bar: 0, phase: 'coming' });
  });

  it('for the first chord after the count-in even if the loop ends on it too', () => {
    const same = progressionChords(neck([C, F, C]), C_MAJOR);
    expect(cue(-1, 3, true, same)).toEqual({ bar: 0, phase: 'coming' });
    expect(cue(0, 0, true, same)).toEqual({ bar: 0, phase: 'landed' });
    expect(cue(2, 3, false, same)).toBeNull();
    expect(cue(0, 0, false, same)).toBeNull();
  });

  it('for the same chord when it becomes a seventh, or its target changes', () => {
    expect(read(neck([G, G7, { shape: G7, target: 'root' }])).map((c) => c.changes)).toEqual([true, true, true]);
  });

  it('never for notes without a chord, nor when stopped', () => {
    const unknown = progressionChords(neck([C, '355xxx']));
    expect(cue(0, 3, false, unknown)).toBeNull();
    expect(cue(1, 3, false, unknown)).toEqual({ bar: 0, phase: 'coming' });
    expect(targetCue(chords, null)).toBeNull();
    expect(targetCue([], { bar: 0, beat: 0, opening: true, next: 0, round: 0 })).toBeNull();
  });
});
