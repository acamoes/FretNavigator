import { describe, expect, it } from 'vitest';
import {
  clickOn,
  drumHits,
  Metronome,
  patternToPlay,
  PLAIN_PATTERN,
  playedBpm,
  practiceSpeed,
  slotSeconds,
  strokes,
} from './backing';

const OPEN_C = [null, 48, 52, 55, 60, 64];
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

describe('the speed practised at', () => {
  it('climbs every so many rounds, as far as the song’s tempo', () => {
    const climb = (rounds: number) => practiceSpeed(0.8, { step: 0.05, every: 2 }, rounds);
    expect([0, 1, 2, 3, 4, 8, 50].map(climb)).toEqual([0.8, 0.8, 0.85, 0.85, 0.9, 1, 1]);
  });

  it('stays as chosen without that, or at full speed', () => {
    expect(practiceSpeed(0.5, null, 9)).toBe(0.5);
    expect(practiceSpeed(1, { step: 0.1, every: 1 }, 9)).toBe(1);
  });
});

describe('the beat', () => {
  it('is even eighths, or long-short swung, in the same time', () => {
    expect(slotSeconds(60, 0, false)).toBeCloseTo(0.5);
    expect(slotSeconds(60, 1, false)).toBeCloseTo(0.5);
    expect(slotSeconds(60, 0, true)).toBeCloseTo(2 / 3);
    expect(slotSeconds(60, 2, true) + slotSeconds(60, 3, true)).toBeCloseTo(1);
  });

  it('is clicked as asked, and always during the count-in', () => {
    const clicks = (m: Metronome, countIn = false) => [0, 1, 2, 3].map((b) => clickOn(m, countIn, b));
    expect(clicks('beats')).toEqual(['strong', 'weak', 'weak', 'weak']);
    expect(clicks('backbeat')).toEqual([null, 'weak', null, 'weak']);
    expect(clicks('off')).toEqual([null, null, null, null]);
    for (const m of ['off', 'backbeat'] as const) expect(clicks(m, true)).toEqual(clicks('beats'));
  });

  it('has the kick on 1 and 3 and the snare on 2 and 4', () => {
    const slots = (drum: string) => [0, 1, 2, 3, 4, 5, 6, 7].filter((s) => drumHits(s).some((h) => h.drum === drum));
    expect(slots('kick')).toEqual([0, 4]);
    expect(slots('snare')).toEqual([2, 6]);
    expect(slots('hat')).toHaveLength(8);
  });
});
