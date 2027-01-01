/** What a fretboard's card does to its progression. Pure. */

import { BARS, DEFAULT_TARGET, MAX_NOTES } from '../music-theory';
import type { FretPosition, Progression, ProgressionBar } from '../types';

export function createProgression(): Progression {
  return { bars: Array.from({ length: BARS }, () => ({ notes: [] })), target: DEFAULT_TARGET };
}

/**
 * Put a note in a bar's, or take it out if it is there. A string plays one note at a
 * time, so another on the same string takes its place. Unchanged once the bar is full.
 */
export function toggleNote(notes: FretPosition[], { stringIndex, fret }: FretPosition): FretPosition[] {
  const others = notes
    .filter((n) => n.stringIndex !== stringIndex)
    .map((n) => ({ stringIndex: n.stringIndex, fret: n.fret })); // nothing else a note may carry is saved
  if (notes.some((n) => n.stringIndex === stringIndex && n.fret === fret)) return others;
  if (others.length >= MAX_NOTES) return notes;
  return [...others, { stringIndex, fret }].sort((a, b) => a.stringIndex - b.stringIndex);
}

/** Change a bar. The first change starts the progression. */
export function patchBar(
  progression: Progression | undefined,
  index: number,
  patch: Partial<ProgressionBar>,
): Progression {
  const p = progression ?? createProgression();
  return { ...p, bars: p.bars.map((b, i) => (i === index ? { ...b, ...patch } : b)) };
}

export function clearBar(progression: Progression, index: number): Progression {
  return { ...progression, bars: progression.bars.map((b, i) => (i === index ? { notes: [] } : b)) };
}

/** Swap a bar with its neighbour; unchanged at either end. */
export function moveBar(progression: Progression, index: number, direction: -1 | 1): Progression {
  const to = index + direction;
  if (to < 0 || to >= progression.bars.length) return progression;
  const bars = [...progression.bars];
  [bars[index], bars[to]] = [bars[to], bars[index]];
  return { ...progression, bars };
}

/** The next bar without notes, going round from the last to the first; null = all have some. */
export function nextEmptyBar({ bars }: Progression, index: number): number | null {
  for (let i = 1; i < bars.length; i++) {
    const bar = (index + i) % bars.length;
    if (bars[bar].notes.length === 0) return bar;
  }
  return null;
}
