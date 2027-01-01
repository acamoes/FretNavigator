import { describe, expect, it } from 'vitest';
import { MAX_BARS } from '../music-theory';
import type { Progression } from '../types';
import { cloneBoard, createBoard, normalizeProgression } from './factories';
import { deserializeBoards, serializeBoard } from './ioBoard';
import { addBar, moveBar, patchBar, removeBar } from './progression';

const degrees = (p: Progression) => p.bars.map((b) => b.degree);

describe('editing a progression', () => {
  it('starts with the first bar and may repeat a chord', () => {
    const p = [1, 1, 4, 5].reduce<Progression | undefined>(addBar, undefined)!;
    expect(degrees(p)).toEqual([1, 1, 4, 5]);
    expect(p.target).toBe('third');
  });

  it('keeps how it is played when a bar is added', () => {
    expect(addBar({ bars: [], target: 'root', swing: true, drums: true }, 2)).toEqual({
      bars: [{ degree: 2 }],
      target: 'root',
      swing: true,
      drums: true,
    });
  });

  it('stops at the longest length', () => {
    let p: Progression | undefined;
    for (let i = 0; i < MAX_BARS + 3; i++) p = addBar(p, 1);
    expect(p!.bars).toHaveLength(MAX_BARS);
  });

  it('moves, changes and removes one bar, leaving the original alone', () => {
    const p: Progression = { target: 'fifth', bars: [{ degree: 1 }, { degree: 4 }, { degree: 5 }] };
    expect(degrees(moveBar(p, 2, -1))).toEqual([1, 5, 4]);
    expect(moveBar(p, 0, -1)).toBe(p);
    expect(patchBar(p, 1, { seventh: true }).bars[1]).toEqual({ degree: 4, seventh: true });
    expect(degrees(removeBar(p, 0))).toEqual([4, 5]);
    expect(degrees(p)).toEqual([1, 4, 5]);
  });
});

describe('saving a progression', () => {
  const progression: Progression = {
    target: 'guide',
    bars: [{ degree: 1 }, { degree: 5, seventh: true, target: 'root' }, { degree: 7, outside: { root: 10, type: 'maj' } }],
    swing: true,
    drums: true,
  };

  it('survives export and import', () => {
    const [read] = deserializeBoards(serializeBoard(createBoard({ keyId: '0:major', progression })));
    expect(cloneBoard(read).progression).toEqual(progression);
  });

  it('copies deep, so a duplicated board has its own', () => {
    const board = createBoard({ progression });
    const copy = cloneBoard(board);
    expect(copy.progression).toEqual(progression);
    expect(copy.progression!.bars[0]).not.toBe(progression.bars[0]);
  });

  it('leaves boards without one as they were', () => {
    expect(normalizeProgression(undefined)).toBeUndefined();
    expect(cloneBoard(createBoard()).progression).toBeUndefined();
  });

  it('drops junk', () => {
    expect(normalizeProgression({ bars: 'x' })).toBeUndefined();
    expect(
      normalizeProgression({
        target: 'nope',
        bars: [{ degree: 0 }, null, { degree: 2, target: 'bad', seventh: 'yes' }, { degree: 8 }, { degree: 1.5 }],
      }),
    ).toEqual({ target: 'third', bars: [{ degree: 2 }] });
    const outside = [{ root: 12, type: 'maj' }, { root: 1, type: 'nope' }, { root: 1.5, type: '7' }, 'x', null];
    expect(normalizeProgression({ bars: outside.map((o) => ({ degree: 1, outside: o })), swing: 'yes', drums: 1 })).toEqual({
      target: 'third',
      bars: outside.map(() => ({ degree: 1 })),
    });
    expect(normalizeProgression({ bars: Array(40).fill({ degree: 1 }) })!.bars).toHaveLength(MAX_BARS);
  });
});
