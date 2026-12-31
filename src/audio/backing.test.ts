import { describe, expect, it } from 'vitest';
import { patternToPlay, PLAIN_PATTERN, playedBpm, strokes } from './backing';

const OPEN_C = [null, 3, 2, 0, 1, 0];
const strings = (hit: Parameters<typeof strokes>[1]) => strokes(OPEN_C, hit).map((s) => s.stringIndex);

describe('strumming the backing track', () => {
  it('meets the strings in the hand’s order and leaves muted ones out', () => {
    expect(strings({ hit: 'down' })).toEqual([1, 2, 3, 4, 5]);
    expect(strings({ hit: 'up' })).toEqual([5, 4, 3, 2]);
    expect(strings({ hit: 'bass' })).toEqual([1]);
    expect(strings({ hit: null })).toEqual([]);
  });

  it('spreads a strum in time, and accents it by force', () => {
    const [first, second] = strokes(OPEN_C, { hit: 'down' });
    expect(first.delay).toBe(0);
    expect(second.delay).toBeGreaterThan(0);
    expect(strokes(OPEN_C, { hit: 'down', accent: true })[0].force).toBeGreaterThan(first.force);
  });

  it('marks a muted strum on every string', () => {
    expect(strokes(OPEN_C, { hit: 'mute' }).every((s) => s.muted)).toBe(true);
  });

  it('falls back to a plain pattern while the song’s is missing or blank', () => {
    const blank = { slots: Array.from({ length: 8 }, () => ({ hit: null })) };
    expect(patternToPlay(undefined)).toBe(PLAIN_PATTERN);
    expect(patternToPlay(blank)).toBe(PLAIN_PATTERN);
    const own = { slots: [{ hit: 'down' as const }, ...blank.slots.slice(1)] };
    expect(patternToPlay(own)).toBe(own);
  });

  it('plays at a fraction of the song’s tempo, 80 without one, never stalling', () => {
    expect(playedBpm(120, 0.5)).toBe(60);
    expect(playedBpm(undefined, 1)).toBe(80);
    expect(playedBpm(1, 1)).toBe(20);
    expect(playedBpm(Number.NaN, 1)).toBe(80);
  });
});
