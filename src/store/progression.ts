/** What the progression editor does to a board's progression. Pure. */

import { DEFAULT_TARGET, MAX_BARS } from '../music-theory';
import type { Progression, ProgressionBar } from '../types';

/** Add a bar on a degree at the end; the first one starts the progression. */
export function addBar(progression: Progression | undefined, degree: number): Progression {
  const { bars, target } = progression ?? { bars: [], target: DEFAULT_TARGET };
  return bars.length >= MAX_BARS ? { bars, target } : { target, bars: [...bars, { degree }] };
}

export function patchBar(progression: Progression, index: number, patch: Partial<ProgressionBar>): Progression {
  return { ...progression, bars: progression.bars.map((b, i) => (i === index ? { ...b, ...patch } : b)) };
}

export function removeBar(progression: Progression, index: number): Progression {
  return { ...progression, bars: progression.bars.filter((_, i) => i !== index) };
}

/** Swap a bar with its neighbour; unchanged at either end. */
export function moveBar(progression: Progression, index: number, direction: -1 | 1): Progression {
  const to = index + direction;
  if (to < 0 || to >= progression.bars.length) return progression;
  const bars = [...progression.bars];
  [bars[index], bars[to]] = [bars[to], bars[index]];
  return { ...progression, bars };
}
