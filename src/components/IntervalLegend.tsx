import { Degree, degreesFrom, NoteNamer } from '../music-theory';
import { BRUSH_DEGREES } from '../store/colorPresets';

interface Props {
  /** The held note's pitch class during an interval peek, else null. */
  root: number | null;
  /** The key the intervals are read in; null = the major scale. */
  keyId: string | null;
  /** How the fretboard calls its notes. */
  nameOf: NoteNamer;
}

/**
 * Legend of the interval peek: how to use it and which color is which degree.
 * While a note is held: which note each degree is, and whether the held note is
 * major or minor in the key.
 */
export function IntervalLegend({ root, keyId, nameOf }: Props) {
  if (root === null) {
    return (
      <div className="legend">
        <span className="legend__title">Hold a note to see its intervals</span>
        {BRUSH_DEGREES.map((d) => (
          <Dot key={d.label} {...d} />
        ))}
      </div>
    );
  }

  const { degrees, keyName, inKey, quality } = degreesFrom(root, keyId, nameOf);
  return (
    <div className="legend">
      <span className="legend__title">
        Intervals from <strong>{degrees[0].note}</strong>
        {keyName === null && ' · Major scale'}
        {quality && (
          <>
            {' · '}
            <strong>{quality}</strong>
          </>
        )}
        {keyName !== null && (inKey ? ` · in ${keyName}` : ` · not in ${keyName}`)}
      </span>
      {degrees.map((d) => (
        <Dot key={d.pc} {...d} />
      ))}
    </div>
  );
}

function Dot({ label, color, stroke, note }: Pick<Degree, 'label' | 'color' | 'stroke'> & { note?: string }) {
  return (
    <span className="legend__item">
      <span className="legend__dot" style={{ background: color, borderColor: stroke }} />
      {label}
      {note && <strong>{note}</strong>}
    </span>
  );
}
