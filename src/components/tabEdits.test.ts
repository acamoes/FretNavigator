import { describe, expect, it } from 'vitest';
import { toggleTie } from './tabEdits';
import { TabColumn } from '../types';

const HIGH_E = 5;
/** A column with only the high E string fretted. */
const col = (fret: number | null, extra: Partial<TabColumn> = {}): TabColumn => ({
  frets: [null, null, null, null, null, fret],
  ...extra,
});

describe('toggleTie', () => {
  it('ties to the next column and moves the cursor onto it', () => {
    const { columns, moveTo } = toggleTie([col(5), col(null)], 0, HIGH_E, 'slides', 6);
    expect(columns[0].slides).toEqual([HIGH_E]);
    expect(columns).toHaveLength(2);
    expect(moveTo).toBe(1);
  });

  // The bug this guards: on the last column (where you are while writing) the
  // slide used to do nothing at all.
  it('appends an empty column when tying from the last one', () => {
    const { columns, moveTo } = toggleTie([col(3), col(5)], 1, HIGH_E, 'slides', 6);
    expect(columns).toHaveLength(3);
    expect(columns[1].slides).toEqual([HIGH_E]);
    expect(columns[2].frets).toEqual([null, null, null, null, null, null]);
    expect(moveTo).toBe(2);
  });

  it('clears an existing tie and stays put', () => {
    const { columns, moveTo } = toggleTie([col(5, { slides: [HIGH_E] }), col(7)], 0, HIGH_E, 'slides', 6);
    expect(columns[0].slides).toBeUndefined();
    expect(columns).toHaveLength(2);
    expect(moveTo).toBeNull();
  });

  it('lets a string tie one way only: a slide replaces a slur and back', () => {
    const slid = toggleTie([col(5, { slurs: [HIGH_E, 2] }), col(7)], 0, HIGH_E, 'slides', 6).columns;
    expect(slid[0]).toMatchObject({ slides: [HIGH_E], slurs: [2] });

    const slurred = toggleTie(slid, 0, HIGH_E, 'slurs', 6).columns;
    expect(slurred[0]).toMatchObject({ slurs: [2, HIGH_E], slides: undefined });
  });

  it('does not touch the input columns', () => {
    const input = [col(5), col(7)];
    toggleTie(input, 0, HIGH_E, 'slides', 6);
    expect(input[0].slides).toBeUndefined();
  });
});
