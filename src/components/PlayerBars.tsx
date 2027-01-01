import type { CSSProperties } from 'react';
import { BarChord, BarRange, Beat } from '../music-theory';
import { pickTextColor } from './fretboardLayout';

interface Props {
  chords: BarChord[];
  at: Beat | null;
  /** The bars that loop; the others are faded. */
  loop: BarRange;
  /** Play from a bar. */
  onPick: (bar: number) => void;
}

/** As in the progression editor: music reads in fours. */
const BARS_PER_LINE = 8;

/**
 * Every bar with its chord's notes, so the next changes can be read ahead. The one
 * sounding is filled in and counts its beats; the one coming is outlined. Target
 * notes wear the color they have on the fretboard. Clicking a bar plays from it.
 */
export function PlayerBars({ chords, at, loop, onPick }: Props) {
  return (
    <ol
      className="player__bars"
      aria-label="Progression"
      style={{ '--bars': Math.min(chords.length, BARS_PER_LINE) } as CSSProperties}
    >
      {chords.map((chord, i) => {
        const sounding = i === at?.bar;
        // A bar that changes nothing has nothing to land on; the first always does.
        const targets = chord.changes || i === loop.from ? chord.targets : [];
        // A target can be outside the chord: the 9th, or the 7th over a triad.
        const added = targets.filter((t) => !chord.notes.some((n) => n.pc === t.pc));
        const state = sounding ? ' player__bar--on' : i === at?.next ? ' player__bar--coming' : '';
        const out = i < loop.from || i > loop.to ? ' player__bar--out' : '';
        return (
          <li key={i}>
            <button
              type="button"
              className={`player__bar${state}${out}`}
              aria-current={sounding || undefined}
              title={at ? 'Go here when this bar ends' : 'Play from here'}
              onClick={() => onPick(i)}
            >
              <span className="player__chord">{chord.name}</span>
              <span className="player__notes">
                {[...chord.notes, ...added].map((n) => {
                  const target = targets.some((t) => t.pc === n.pc);
                  return (
                    <span
                      key={n.pc}
                      className={target ? 'player__target' : undefined}
                      style={target ? { background: n.color, color: pickTextColor(n.color) } : undefined}
                    >
                      {n.note}
                    </span>
                  );
                })}
              </span>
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
