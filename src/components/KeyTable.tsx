import { Fragment } from 'react';
import { chordShape, keySummary } from '../music-theory';
import { ChordDiagram } from './ChordDiagram';

interface Props {
  /** Key id, "<rootPc>:<scaleId>". */
  keyId: string;
  /** 'screen' = editor panel. 'print' = compact, for the report/PDF. */
  variant?: 'screen' | 'print';
}

/** The gap between two notes of the key, in whole tones, by its semitones. */
const STEPS: Record<number, { label: string; title: string }> = {
  1: { label: '½', title: 'Half step' },
  2: { label: '1', title: 'Whole step' },
  3: { label: '1½', title: 'A step and a half' },
};

/**
 * The notes of a key and the chord built on each of its degrees. Shared by the
 * board editor and the read-only report, so both read the same harmony.
 */
export function KeyTable({ keyId, variant = 'screen' }: Props) {
  const summary = keySummary(keyId);
  if (!summary) return null;
  // On paper the column would push the diagrams from beside the table to below it.
  const tones = variant === 'screen';

  return (
    <div className={`key-table key-table--${variant}`}>
      <div className="key-table__head">
        <h3 className="key-table__title">
          Key of {summary.tonicName} <span className="key-table__scale">{summary.scaleName}</span>
        </h3>
        <p className="key-table__notes">
          {summary.notes.map((n, i) => (
            <Fragment key={i}>
              {i > 0 && (
                <span className="key-table__step" title={STEPS[summary.steps[i - 1]]?.title}>
                  {STEPS[summary.steps[i - 1]]?.label}
                </span>
              )}
              <span className="key-table__note">{n}</span>
            </Fragment>
          ))}
        </p>
      </div>

      {summary.chords.length > 0 ? (
        <div className="key-table__body">
          <div className="key-table__scroll">
            <table>
              <thead>
                <tr>
                  <th>Degree</th>
                  <th>Quality</th>
                  <th>Chord</th>
                  {tones && <th>Notes</th>}
                  <th>7th</th>
                  <th>Function</th>
                </tr>
              </thead>
              <tbody>
                {summary.chords.map((c) => (
                  <tr key={c.degree}>
                    <td className="key-table__numeral">{c.numeral}</td>
                    <td>
                      <span className={`quality-tag quality-tag--${c.quality.toLowerCase()}`}>{c.quality}</span>
                    </td>
                    <td className="key-table__chord">{c.triadName}</td>
                    {tones && (
                      <td>
                        <span className="key-table__tones">
                          {c.triadNotes.map((n) => (
                            <span className="note-tag" key={n}>
                              {n}
                            </span>
                          ))}
                        </span>
                      </td>
                    )}
                    <td className="key-table__chord" title={c.seventhNotes}>
                      {c.seventhName}
                      {c.isDominant && (
                        <span
                          className="quality-tag quality-tag--dominant"
                          title="Dominant 7th: a major chord with a minor 7th"
                        >
                          Dom
                        </span>
                      )}
                    </td>
                    <td className="key-table__fn">{c.functionName}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* How to play each degree: two rows, as tall as the table beside them. */}
          <div className="key-table__shapes">
            {summary.chords.map((c) => {
              const shape = chordShape(c.triadId);
              return shape ? <ChordDiagram key={c.degree} shape={shape} name={c.triadName} /> : null;
            })}
          </div>
        </div>
      ) : (
        <p className="key-table__hint">
          Pentatonic and blues scales don't stack into diatonic chords — pick a 7-note scale to see degrees.
        </p>
      )}
    </div>
  );
}
