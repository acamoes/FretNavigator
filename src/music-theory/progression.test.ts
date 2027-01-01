import { describe, expect, it } from 'vitest';
import type { Progression, ProgressionBar, TargetId } from '../types';
import { chordShape, keySummary, progressionChords, SCALE_TYPES, targetCue, TARGETS } from './index';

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

describe('when targets show', () => {
  const chords = progressionChords(song([1, 1, 4, 5]), C_MAJOR);
  const cue = (bar: number, beat: number, opening = false, of = chords) => targetCue(of, { bar, beat, opening });

  it('for two beats before the chord, and on its first', () => {
    expect(cue(1, 1)).toBeNull();
    expect(cue(1, 2)).toEqual({ bar: 2, phase: 'coming' });
    expect(cue(1, 3)).toEqual({ bar: 2, phase: 'coming' });
    expect(cue(2, 0)).toEqual({ bar: 2, phase: 'landed' });
    expect(cue(2, 1)).toBeNull();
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
    expect(targetCue([], { bar: 0, beat: 0, opening: true })).toBeNull();
  });
});
