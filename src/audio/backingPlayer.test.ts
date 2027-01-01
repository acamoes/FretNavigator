import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Beat } from '../music-theory';
import { DEFAULT_VOLUMES, PLAIN_PATTERN } from './backing';
import { playBacking, Song } from './backingPlayer';

/** A speaker that only takes notes of what it is asked to play, on a clock moved by hand. */
const rig = vi.hoisted(() => ({ now: 0, played: [] as { what: string; at: number }[] }));
vi.mock('./guitarPlayer', () => ({
  openBacking: () => ({
    now: () => rig.now,
    heard: () => rig.now,
    // The bars below are one note each, on the low E: how high it is tells them apart.
    play: (_: string, note: { midi: number; at: number }) => rig.played.push({ what: `bar ${note.midi - 40}`, at: note.at }),
    click: (at: number, strong: boolean) => rig.played.push({ what: strong ? 'CLICK' : 'click', at }),
    drum: (drum: string, _force: number, at: number) => rig.played.push({ what: drum, at }),
    dampAt: () => {},
    setVolumes: () => {},
    close: () => {},
  }),
}));

const X = null;
const bar = (n: number) => [40 + n, X, X, X, X, X];
const song = (patch: Partial<Song> = {}): Song => ({
  bars: [0, 1, 2, 3].map(bar),
  loop: null,
  pattern: PLAIN_PATTERN,
  bpm: () => 60,
  swing: false,
  drums: false,
  metronome: 'off',
  volumes: DEFAULT_VOLUMES,
  guitar: 'steel',
  ...patch,
});

let frames: (() => void)[] = [];
/** Let the clock run for some seconds. */
function run(seconds: number) {
  for (let t = 0; t < seconds * 40; t++) {
    rig.now += 0.025;
    vi.advanceTimersByTime(25);
    frames.splice(0).forEach((frame) => frame());
  }
}

describe('playing the backing track', () => {
  let current: Song;
  let beats: Beat[];
  const start = (from = 0) => playBacking(() => current, (b) => beats.push(b), from);
  const last = () => beats[beats.length - 1];
  /** The bars heard, one per bar line. */
  const bars = () => beats.filter((b) => b.beat === 0).map((b) => b.bar);

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('requestAnimationFrame', (f: () => void) => frames.push(f));
    vi.stubGlobal('cancelAnimationFrame', () => (frames = []));
    Object.assign(rig, { now: 0, played: [] });
    frames = [];
    current = song();
    beats = [];
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('counts one bar in and loops', () => {
    start();
    run(4 * 6);
    expect(bars()).toEqual([-1, 0, 1, 2, 3, 0]);
    expect(rig.played.filter((p) => /click/i.test(p.what)).map((p) => p.what)).toEqual(['CLICK', 'click', 'click', 'click']);
    expect(beats.map((b) => b.opening).slice(0, 12)).toEqual([...Array(8).fill(true), ...Array(4).fill(false)]);
    expect(beats.filter((b) => b.beat === 0).map((b) => b.round)).toEqual([0, 0, 0, 0, 0, 1]);
  });

  it('repeats only the chosen bars, running into them from before', () => {
    current = song({ loop: { from: 2, to: 3 } });
    start(1);
    run(4 * 7);
    expect(bars()).toEqual([-1, 1, 2, 3, 2, 3, 2]);
    expect(last().round).toBe(2);
  });

  it('skips the bars without notes, in the loop or not', () => {
    current = song({ bars: [null, bar(1), null, bar(3)] });
    const playing = start(1);
    run(4 * 4);
    expect(bars()).toEqual([-1, 1, 3, 1]);
    expect(last().round).toBe(1);
    playing.stop();
    beats = [];
    current = song({ bars: [bar(0), null, bar(2), bar(3)], loop: { from: 1, to: 2 } });
    start(0);
    run(4 * 4);
    expect(bars()).toEqual([-1, 0, 2, 2]);
  });

  it('jumps when the bar ends, showing it as the next one at once', () => {
    const playing = start();
    run(4 + 1.5); // the second beat of the first bar
    expect(last()).toMatchObject({ bar: 0, beat: 1, next: 1 });
    playing.jump(3);
    expect(last()).toMatchObject({ bar: 0, beat: 1, next: 3 });
    run(4 * 2);
    expect(bars()).toEqual([-1, 0, 3, 0]);
    expect(beats.find((b) => b.bar === 3)!.opening).toBe(true);
  });

  it('can change its mind during the count-in', () => {
    const playing = start(1);
    run(1.5);
    playing.jump(2);
    run(4);
    expect(bars()).toEqual([-1, 2]);
  });

  it('speeds up from the first strum of a round', () => {
    current = song({ bars: [bar(0)], bpm: (round) => (round === 0 ? 60 : 120) });
    start();
    run(4 + 4 + 2);
    const at = rig.played.map((p) => p.at);
    const gaps = at.slice(5).map((t, i) => Math.round((t - at[i + 4]) * 1000) / 1000); // after the count-in
    expect(gaps.slice(0, 6)).toEqual([1, 1, 1, 1, 0.5, 0.5]);
  });

  it('swings the eighths between the beats, drums included', () => {
    current = song({ bars: [bar(0)], swing: true, drums: true });
    start();
    run(6);
    const hats = rig.played.filter((p) => p.what === 'hat').map((p) => p.at);
    expect(hats[1] - hats[0]).toBeCloseTo(2 / 3);
    expect(hats[2] - hats[1]).toBeCloseTo(1 / 3);
  });

  it('survives bars taken away while it plays', () => {
    start(3);
    run(4 + 1);
    current = song({ bars: [bar(0), bar(1), null, null] });
    run(8);
    expect(last().bar).toBeLessThan(2);
    current = song({ bars: [null, null, null, null] });
    run(4);
  });
});
