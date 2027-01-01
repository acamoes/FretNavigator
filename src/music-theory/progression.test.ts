import { describe, expect, it } from 'vitest';
import type { Progression, ProgressionBar, TargetId } from '../types';
import {
  barAfter,
  chordShape,
  chordToneRoles,
  keySummary,
  Lead,
  loopedBars,
  progressionChords,
  rootsInKey,
  SCALE_TYPES,
  SHAPED_CHORD_TYPES,
  targetCue,
  TARGETS,
} from './index';

const C_MAJOR = '0:major';
const song = (degrees: (number | ProgressionBar)[], target: TargetId = 'third'): Progression => ({
  target,
  bars: degrees.map((d) => (typeof d === 'number' ? { degree: d } : d)),
});
const names = (p: Progression, key = C_MAJOR) => progressionChords(p, key).map((c) => c.name);
const targets = (p: Progression, key = C_MAJOR) =>
  progressionChords(p, key).map((c) => c.targets.map((t) => `${t.label}=${t.note}`).join(' '));

describe('the chords of a progression', () => {
  it('are degrees of the key, so they follow it', () => {
    const p = song([1, 1, 4, 5]);
    expect(names(p)).toEqual(['C', 'C', 'F', 'G']);
    expect(names(p, '7:major')).toEqual(['G', 'G', 'C', 'D']);
    expect(names(p, '9:minor')).toEqual(['Am', 'Am', 'Dm', 'Em']);
    expect(names(p, '3:major')).toEqual(['Eb', 'Eb', 'Ab', 'Bb']);
  });

  it('can mix triads and sevenths', () => {
    expect(names(song([1, 4, { degree: 5, seventh: true }]))).toEqual(['C', 'F', 'G7']);
  });

  it('come with their notes from the root up, spelled in the key', () => {
    const notes = (p: Progression, key: string) =>
      progressionChords(p, key).map((c) => c.notes.map((n) => `${n.label}=${n.note}`).join(' '));
    expect(notes(song([1, 6, { degree: 7, seventh: true }]), '9:minor')).toEqual([
      'R=A b3=C 5=E',
      'R=F 3=A 5=C',
      'R=G 3=B 5=D b7=F',
    ]);
    expect(notes(song([1, 4]), '3:major')).toEqual(['R=Eb 3=G 5=Bb', 'R=Ab 3=C 5=Eb']);
  });

  it('are none without a key, or in one that builds no chords', () => {
    expect(progressionChords(song([1, 4]), undefined)).toEqual([]);
    expect(progressionChords(song([1, 4]), '0:blues')).toEqual([]);
    expect(progressionChords(song([1, 4]), 'junk')).toEqual([]);
    expect(progressionChords(undefined, C_MAJOR)).toEqual([]);
  });

  it('can all be played: every degree of every key has a fingering, as triad and seventh', () => {
    for (const scale of SCALE_TYPES) {
      for (let root = 0; root < 12; root++) {
        for (const chord of keySummary(`${root}:${scale.id}`)!.chords) {
          expect(chordShape(chord.triadId), chord.triadName).not.toBeNull();
          expect(chordShape(chord.seventhId), chord.seventhName).not.toBeNull();
        }
      }
    }
  });
});

describe('target notes', () => {
  it('are degrees of their own chord, not of the key', () => {
    expect(targets(song([1, 4, 5], 'fifth'))).toEqual(['5=G', '5=C', '5=D']);
    expect(targets(song([1, 4, 5], 'root'))).toEqual(['R=C', 'R=F', 'R=G']);
    expect(targets(song([1, 2], 'third'))).toEqual(['3=E', 'b3=F']);
  });

  it('take the 7th from the key even when the chord is played as a triad', () => {
    expect(targets(song([1, 5], 'seventh'))).toEqual(['7=B', 'b7=F']);
    expect(targets(song([5], 'guide'))).toEqual(['3=B b7=F']);
  });

  it('name the 9th, flat where the key makes it so', () => {
    expect(targets(song([1, 3], 'ninth'))).toEqual(['9=D', 'b9=F']);
  });

  it('can be only the notes the chord before did not have, the last bar coming before the first', () => {
    expect(targets(song([1, 6], 'new'))).toEqual(['5=G', 'R=A']);
    expect(targets(song([5, { degree: 5, seventh: true }], 'new'))).toEqual(['', 'b7=F']);
  });

  it('can be one bar’s own', () => {
    expect(targets(song([1, { degree: 4, target: 'root' }, 5]))).toEqual(['3=E', 'R=F', '3=B']);
  });

  it('exist for every option on every degree of every seven-note key', () => {
    for (const scale of SCALE_TYPES.filter((s) => s.intervals.length === 7)) {
      for (const { id } of TARGETS) {
        for (const chord of progressionChords(song([1, 2, 3, 4, 5, 6, 7], id), `0:${scale.id}`)) {
          expect(chord.targets.length, `${scale.id} ${chord.name} ${id}`).toBeGreaterThan(0);
        }
      }
    }
  });
});

describe('chords from outside the key', () => {
  const out = (root: number, type: string): ProgressionBar => ({ degree: 1, outside: { root, type } });
  const notes = (p: Progression, key: string) =>
    progressionChords(p, key).map((c) => c.notes.map((n) => `${n.label}=${n.note}`).join(' '));

  it('are spelled from the key, and move with it', () => {
    // Am G F E, and C Bb F.
    const andalusian = song([1, 7, 6, out(7, 'maj')]);
    expect(names(andalusian, '9:minor')).toEqual(['Am', 'G', 'F', 'E']);
    expect(names(andalusian, '2:minor')).toEqual(['Dm', 'C', 'Bb', 'A']);
    expect(notes(andalusian, '9:minor')[3]).toBe('R=E 3=G# 5=B');
    const rock = song([1, out(10, 'maj'), 4]);
    expect(names(rock)).toEqual(['C', 'Bb', 'F']);
    expect(names(rock, '4:major')).toEqual(['E', 'D', 'A']);
    expect(notes(rock, C_MAJOR)[1]).toBe('R=Bb 3=D 5=F');
  });

  it('make a blues of three dominant 7ths', () => {
    const blues = song([out(0, '7'), out(5, '7'), out(7, '7')], 'guide');
    expect(names(blues, '9:major')).toEqual(['A7', 'D7', 'E7']);
    expect(targets(blues, '9:major')).toEqual(['3=C# b7=G', '3=F# b7=C', '3=G# b7=D']);
  });

  it('stand on the degree their root belongs to', () => {
    const at = (key: string, root: number) => progressionChords(song([out(root, 'maj')]), key)[0].degree;
    expect(at(C_MAJOR, 10)).toBe(7);
    expect(at('9:minor', 7)).toBe(5);
    expect(at('9:minor', 10)).toBe(7);
  });

  it('take from the key the targets they do not have themselves', () => {
    // E over A minor: its 7th is the key's D, its 9th the key's F.
    expect(targets(song([out(7, 'maj')], 'seventh'), '9:minor')).toEqual(['b7=D']);
    expect(targets(song([out(7, 'maj')], 'ninth'), '9:minor')).toEqual(['b9=F']);
    expect(targets(song([5, out(7, 'maj')], 'new'), '9:minor')).toEqual(['b3=G', '3=G#']);
  });

  it('land on the suspended note where a sus chord has no 3rd', () => {
    expect(targets(song([out(7, 'sus4'), out(7, 'sus2')]))).toEqual(['4=C', '2=A']);
  });

  it('can be any root and type in any key: playable, every note named once, every target there', () => {
    // All of them in one long progression, each bar with its own target.
    const roots = Array.from({ length: 12 }, (_, root) => root);
    const all = song(
      roots.flatMap((root) =>
        SHAPED_CHORD_TYPES.flatMap((type) => TARGETS.map(({ id }) => ({ ...out(root, type), target: id }))),
      ),
    );
    const sorted = (pcs: Iterable<number>) => [...pcs].sort((a, b) => a - b).join();
    const wrong: string[] = [];
    for (const scale of SCALE_TYPES.filter((s) => s.intervals.length === 7)) {
      for (const tonic of roots) {
        const chords = progressionChords(all, `${tonic}:${scale.id}`);
        expect(chords).toHaveLength(all.bars.length);
        for (const c of chords) {
          const fine =
            c.name.startsWith(c.notes[0].note) &&
            sorted(c.notes.map((n) => n.pc)) === sorted(chordToneRoles(c.chordId).keys()) &&
            (c.targetId === 'new' || c.targets.length > 0) &&
            c.targets.every((t) => /^(R|[b#]{0,2}[1-9])$/.test(t.label));
          if (!fine) wrong.push(`${tonic}:${scale.id} ${c.name} ${c.targetId}`);
        }
      }
    }
    expect(wrong).toEqual([]);
    for (const { outside } of all.bars) expect(chordShape(`${outside!.root}:${outside!.type}`)).not.toBeNull();
  });

  it('offer all twelve roots, the key’s own by their names', () => {
    expect(rootsInKey(C_MAJOR).map((r) => r.name).join(' ')).toBe('C Db D Eb E F F# G Ab A Bb B');
    expect(rootsInKey('9:minor').map((r) => r.name).join(' ')).toBe('A Bb B C C# D D# E F F# G G#');
    expect(rootsInKey('1:major').find((r) => r.root === 3)!.name).toBe('E'); // not Fb
    expect(rootsInKey('0:blues')).toEqual([]);
  });
});

describe('looping some of the bars', () => {
  it('goes from the last of them back to the first, and to the next bar otherwise', () => {
    const loop = { from: 2, to: 3 };
    expect([0, 1, 2, 3, 4, 5].map((bar) => barAfter(bar, 6, loop))).toEqual([1, 2, 3, 2, 5, 0]);
  });

  it('keeps to the bars there are', () => {
    expect(loopedBars(null, 4)).toEqual({ from: 0, to: 3 });
    expect(loopedBars({ from: 1, to: 9 }, 4)).toEqual({ from: 1, to: 3 });
    expect(loopedBars({ from: 6, to: 9 }, 4)).toEqual({ from: 0, to: 3 });
  });

  it('makes the last bar of the loop the one before its first', () => {
    const p = song([1, 4, 5, 1], 'new');
    const looped = (loop: { from: number; to: number } | null) =>
      progressionChords(p, C_MAJOR, loop).map((c) => c.targets.map((t) => t.note).join(' '));
    expect(looped(null)[1]).toBe('F A'); // after C
    expect(looped({ from: 1, to: 2 })[1]).toBe('F A C'); // after G
    expect(progressionChords(p, C_MAJOR, { from: 1, to: 1 })[1].changes).toBe(false);
  });
});

describe('when targets show', () => {
  const chords = progressionChords(song([1, 1, 4, 5]), C_MAJOR);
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
    const same = progressionChords(song([1, 4, 1]), C_MAJOR);
    expect(cue(-1, 3, true, same)).toEqual({ bar: 0, phase: 'coming' });
    expect(cue(0, 0, true, same)).toEqual({ bar: 0, phase: 'landed' });
    expect(cue(2, 3, false, same)).toBeNull();
    expect(cue(0, 0, false, same)).toBeNull();
  });

  it('for the same chord when it becomes a seventh, or its target changes', () => {
    const p = progressionChords(song([5, { degree: 5, seventh: true }, { degree: 5, seventh: true, target: 'root' }]), C_MAJOR);
    expect(p.map((c) => c.changes)).toEqual([true, true, true]);
  });

  it('never when stopped', () => {
    expect(targetCue(chords, null)).toBeNull();
    expect(targetCue([], { bar: 0, beat: 0, opening: true, next: 0, round: 0 })).toBeNull();
  });
});
