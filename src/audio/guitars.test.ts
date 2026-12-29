import { describe, expect, it } from 'vitest';
import { getTuning, openStringMidi, TUNINGS } from '../music-theory';
import { GUITARS, sampleFor } from './guitars';

const FILES = Object.keys(import.meta.glob('./samples/*/*.mp3', { query: '?url' }));

describe('recorded guitars', () => {
  it('have a file for every sample they list, and no others', () => {
    const listed = GUITARS.flatMap((g) => g.samples.map(([midi]) => `./samples/${g.id}/${midi}.mp3`));
    expect([...listed].sort()).toEqual([...FILES].sort());
  });

  it('play every note of every tuning up to fret 24 from a nearby recording', () => {
    const open = TUNINGS.flatMap((t) => t.strings.map((_, i) => openStringMidi(getTuning(t.id)!, i)));
    for (const g of GUITARS) {
      for (let midi = Math.min(...open); midi <= Math.max(...open) + 24; midi++) {
        expect(Math.abs(sampleFor(g.id, midi).midi - midi), `${g.id} ${midi}`).toBeLessThanOrEqual(5);
      }
    }
  });

  it('correct the recording\'s own tuning', () => {
    const [midi, cents] = GUITARS[0].samples[0];
    expect(1200 * Math.log2(sampleFor('steel', midi).rate)).toBeCloseTo(-cents);
    expect(1200 * Math.log2(sampleFor('steel', midi + 1).rate)).toBeCloseTo(100 - cents);
  });
});
