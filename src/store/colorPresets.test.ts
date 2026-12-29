import { describe, expect, it } from 'vitest';
import { BRUSH_DEGREES, DEFAULT_NOTE_STYLE, intervalBrushStyle } from './colorPresets';
import { INTERVALS } from '../music-theory';

const A = 9;
const fill = (pc: number) => intervalBrushStyle(A, pc, DEFAULT_NOTE_STYLE).fill;

describe('interval brush', () => {
  it('paints each degree its own color, from the root', () => {
    expect(fill(9)).toBe('#b23a2e'); // A: root, red
    expect(fill(1)).toBe(INTERVALS[4].color); // C#: major 3rd
    expect(fill(4)).toBe(INTERVALS[7].color); // E: 5th
    expect(new Set(BRUSH_DEGREES.map((d) => d.color)).size).toBe(7);
  });

  it('gives altered notes the color of the degree they alter', () => {
    expect(fill(0)).toBe(fill(1)); // C (b3) = C# (3)
    expect(fill(7)).toBe(fill(8)); // G (b7) = G# (7)
    expect(fill(10)).toBe(fill(11)); // Bb (b2) = B (2)
    expect(fill(5)).toBe(fill(6)); // F (b6) = F# (6)
    expect(fill(3)).toBe(fill(4)); // D# (tritone, as b5) = E (5)
  });

  // The default pin is brown too: a 2nd mustn't look like an ordinary pinned note.
  it("keeps the 2nd's brown apart from the default pin brown", () => {
    expect(fill(11)).not.toBe(DEFAULT_NOTE_STYLE.fill);
  });

  it('keeps the brush dashed/solid choice and pairs the outline with the fill', () => {
    const dashed = intervalBrushStyle(A, 4, { ...DEFAULT_NOTE_STYLE, strokeStyle: 'dashed' });
    expect(dashed).toEqual({ fill: INTERVALS[7].color, stroke: INTERVALS[7].stroke, strokeStyle: 'dashed' });
  });

  it('paints the tritone as a 4th when the key makes it one', () => {
    const [D, Bb, E] = [2, 10, 4];
    const at = (root: number, pc: number) => intervalBrushStyle(root, pc, DEFAULT_NOTE_STYLE, `${D}:minor`).fill;
    expect(at(Bb, E)).toBe(fill(A + 5)); // #4, like a perfect 4th
    expect(at(E, Bb)).toBe(fill(A + 7)); // b5, like a perfect 5th
    expect(at(D, 6)).toBe(fill(A + 4)); // F#, not in the key: still a 3rd
  });
});
