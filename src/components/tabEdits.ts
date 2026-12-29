/**
 * Pure tab edits shared by the tab editor (no React), so the rules can be
 * tested on their own.
 */
import { TabColumn } from '../types';

export type TieKind = 'slurs' | 'slides';

/**
 * Toggle a tie from (col, si) to the next column on the same string: a slur
 * (hammer-on / pull-off) or a slide. A string ties one way only, so setting
 * one clears the other.
 *
 * Setting a tie moves the cursor on to the note it ties to (`moveTo`),
 * appending an empty column when `col` is the last one — so "5 / 7" types
 * the way it reads. Staying put made the 7 combine with the 5 into "57", and
 * the last column, where you usually are while writing, had nothing to tie to.
 * Clearing a tie stays put (`moveTo` null).
 */
export function toggleTie(
  columns: TabColumn[],
  col: number,
  si: number,
  kind: TieKind,
  numStrings: number,
): { columns: TabColumn[]; moveTo: number | null } {
  const cell = columns[col];
  if (!cell) return { columns, moveTo: null };
  const other: TieKind = kind === 'slurs' ? 'slides' : 'slurs';
  const without = (list: number[] | undefined) => {
    const rest = (list ?? []).filter((s) => s !== si);
    return rest.length ? rest : undefined;
  };

  if (cell[kind]?.includes(si)) {
    return { columns: columns.map((c, i) => (i === col ? { ...c, [kind]: without(c[kind]) } : c)), moveTo: null };
  }

  const base =
    col === columns.length - 1 ? [...columns, { frets: Array<null>(numStrings).fill(null) }] : columns;
  return {
    columns: base.map((c, i) =>
      i === col ? { ...c, [kind]: [...(c[kind] ?? []), si].sort((a, b) => a - b), [other]: without(c[other]) } : c,
    ),
    moveTo: col + 1,
  };
}
