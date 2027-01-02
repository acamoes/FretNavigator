import { BarChord, Beat } from '../music-theory';
import { pickTextColor } from './fretboardLayout';

interface Props {
  /** Every bar of the progression; null = it has no notes. */
  chords: (BarChord | null)[];
  at: Beat | null;
  /** The bars that loop; the others are faded. */
  looped: number[];
  /** The bar whose notes are being chosen. */
  editing: number | null;
  /** Edit a bar or, while it plays, go to it. */
  onPick: (bar: number) => void;
}

/**
 * The bars under a fretboard, each with its chord, its numeral in the key and the notes
 * chosen for it. The one sounding is filled in and counts its beats; the one coming is
 * outlined. Target notes wear the color they have on the fretboard; the numeral has none,
 * since those colors are degrees of the chord, not of the key.
 */
export function PlayerBars({ chords, at, looped, editing, onPick }: Props) {
  return (
    <ol className="player__bars" aria-label="Progression">
      {chords.map((chord, i) => {
        const sounding = i === at?.bar;
        const state = sounding
          ? ' player__bar--on'
          : i === at?.next || i === editing
            ? ' player__bar--marked'
            : '';
        const out = chord && !looped.includes(i) ? ' player__bar--out' : '';
        return (
          <li key={i}>
            <button
              type="button"
              className={`player__bar${state}${out}${chord ? '' : ' player__bar--empty'}`}
              aria-current={sounding || undefined}
              aria-pressed={at ? undefined : i === editing}
              aria-label={chord ? undefined : `Bar ${i + 1}, empty`}
              disabled={!!at && !chord}
              title={at ? 'Go here when this bar ends' : i === editing ? 'Done' : 'Choose its notes on the fretboard'}
              onClick={() => onPick(i)}
            >
              <span className="player__number">{i + 1}</span>
              {/* A bar that changes nothing has nothing to land on; the first always does. */}
              {chord ? <BarNotes chord={chord} landing={chord.changes || i === looped[0]} /> : <span>+</span>}
              {/* The count-in is counted on the bar it leads to. */}
              {at && i === (at.bar < 0 ? at.next : at.bar) && (
                <span className="player__beats" aria-hidden="true">
                  {[0, 1, 2, 3].map((b) => (
                    <span key={b} className={b === at.beat ? 'player__beat--on' : undefined} />
                  ))}
                </span>
              )}
            </button>
          </li>
        );
      })}
    </ol>
  );
}

/** A bar's chord and its notes, those to land on in color even if they weren't chosen. */
function BarNotes({ chord, landing }: { chord: BarChord; landing: boolean }) {
  const targets = landing ? chord.targets : [];
  const added = targets.filter((t) => !chord.notes.some((n) => n.pc === t.pc));
  return (
    <>
      <span className="player__chord">{chord.name}</span>
      {chord.numeral && <span className="player__numeral">{chord.numeral}</span>}
      <span className="player__notes">
        {[...chord.notes, ...added].map(({ pc, note }, i) => {
          const target = targets.find((t) => t.pc === pc);
          return (
            <span
              key={i}
              className={target ? 'player__target' : undefined}
              style={target && { background: target.color, color: pickTextColor(target.color) }}
            >
              {note}
            </span>
          );
        })}
      </span>
    </>
  );
}
