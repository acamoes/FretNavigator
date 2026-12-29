import { mod12, noteName } from '../music-theory';
import { BRUSH_DEGREES } from '../store/colorPresets';

interface Props {
  /** The held note's pitch class during an interval peek, else null. */
  root: number | null;
  preferFlats: boolean;
}

/**
 * Legend of the interval peek: how to use it and which color is which degree;
 * while a note is held, also which note each degree is.
 */
export function IntervalLegend({ root, preferFlats }: Props) {
  return (
    <div className="legend">
      <span className="legend__title">
        {root === null ? 'Hold a note to see its intervals' : `Intervals from ${noteName(root, preferFlats)}`}
      </span>
      {BRUSH_DEGREES.map((d) => (
        <span className="legend__item" key={d.label} title={d.name}>
          <span className="legend__dot" style={{ background: d.color, borderColor: d.stroke }} />
          {d.label}
          {root !== null && <strong>{noteName(mod12(root + d.semitones), preferFlats)}</strong>}
        </span>
      ))}
    </div>
  );
}
