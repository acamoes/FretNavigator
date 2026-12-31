import { BarChord } from '../music-theory';
import { TargetTags } from './TargetTags';

interface Props {
  chords: BarChord[];
  /** Bar whose options are open. */
  selected?: number | null;
  /** Bar sounding now. */
  playing?: number;
  /** When provided, bars can be clicked (editor). Omit for the report. */
  onSelect?: (index: number) => void;
}

/** The progression bar by bar, each with the notes to land on as it arrives. */
export function ProgressionStrip({ chords, selected, playing, onSelect }: Props) {
  return (
    <ol className="bars" aria-label="Progression">
      {chords.map((chord, i) => {
        const content = (
          <>
            <span className="bars__number">{i + 1}</span>
            <span className="bars__chord">{chord.name}</span>
            {/* A bar that changes nothing has nothing to land on; the first always does. */}
            {(chord.changes || i === 0) && <TargetTags targets={chord.targets} />}
          </>
        );
        const className = `bars__bar${i === playing ? ' bars__bar--playing' : ''}`;
        return (
          <li key={i}>
            {onSelect ? (
              <button
                type="button"
                className={className}
                title="Chord, target note, order"
                aria-pressed={i === selected}
                onClick={() => onSelect(i)}
              >
                {content}
              </button>
            ) : (
              <div className={className}>{content}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
