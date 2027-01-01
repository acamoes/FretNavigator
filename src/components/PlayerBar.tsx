import type { CSSProperties } from 'react';
import { patternToPlay, playedBpm } from '../audio/backing';
import { BarChord, Beat, TARGETS } from '../music-theory';
import { useAudioSettings } from '../store/useAudioSettings';
import { usePlayer } from '../store/usePlayer';
import { useStore } from '../store/useStore';
import { Board, TargetId } from '../types';
import { pickTextColor } from './fretboardLayout';
import { useBackingTrack } from './useBackingTrack';

interface Props {
  board: Board;
  /** The progression in the song's key; never empty. */
  chords: BarChord[];
}

const SPEEDS = [0.5, 0.75, 1];
/** As in the progression editor: music reads in fours. */
const BARS_PER_LINE = 8;

/**
 * Backing track controls, stuck to the bottom of the screen: the key table and the
 * fretboards rarely fit together, and playing means looking at the neck.
 */
export function PlayerBar({ board, chords }: Props) {
  const updateBoardMeta = useStore((s) => s.updateBoardMeta);
  const guitar = useAudioSettings((s) => s.guitar);
  const { at, speed, metronome, frets } = usePlayer();
  const bpm = playedBpm(board.bpm, speed);
  const { status, start, stop } = useBackingTrack({
    chords,
    pattern: patternToPlay(board.strumming),
    bpm,
    metronome,
    guitar,
  });
  const on = status === 'loading' || status === 'playing';

  const progression = board.progression!;
  const lastFret = Math.max(0, ...board.sections.map((s) => (s.kind === 'fretboard' ? s.numFrets : 0)));
  const from = Math.min(frets?.from ?? 0, lastFret);
  const to = Math.min(frets?.to ?? lastFret, lastFret);
  const setFrets = (a: number, b: number) =>
    usePlayer.setState({ frets: a === 0 && b === lastFret ? null : { from: Math.min(a, b), to: Math.max(a, b) } });
  const fretOptions = Array.from({ length: lastFret + 1 }, (_, f) => (
    <option key={f} value={f}>
      {f}
    </option>
  ));

  return (
    <section className={`player${on ? ' player--on' : ''} no-print`} aria-label="Backing track">
      <button
        type="button"
        className="btn btn--primary player__play"
        aria-label={on ? 'Stop' : 'Play'}
        title={on ? 'Stop' : 'Play the progression in a loop'}
        onClick={on ? stop : start}
      >
        <svg viewBox="0 0 16 16" width="18" height="18" fill="currentColor" aria-hidden="true">
          {on ? <rect x="2.5" y="2.5" width="11" height="11" rx="1.5" /> : <path d="M3.5 1.5v13L14 8z" />}
        </svg>
      </button>

      <PlayerBars chords={chords} at={at} />

      <div className="player__settings">
        <label className="field">
          <span>Target note</span>
          <select
            value={progression.target}
            title={TARGETS.find((t) => t.id === progression.target)!.hint}
            onChange={(e) =>
              updateBoardMeta(board.id, { progression: { ...progression, target: e.target.value as TargetId } })
            }
          >
            {TARGETS.map((t) => (
              <option key={t.id} value={t.id} title={t.hint}>
                {t.label}
              </option>
            ))}
          </select>
        </label>

        {lastFret > 0 && (
          <div className="field" role="group" aria-label="Frets to show target notes on">
            <span>Frets</span>
            <div className="player__frets">
              <select aria-label="From fret" value={from} onChange={(e) => setFrets(Number(e.target.value), to)}>
                {fretOptions}
              </select>
              –
              <select aria-label="To fret" value={to} onChange={(e) => setFrets(from, Number(e.target.value))}>
                {fretOptions}
              </select>
            </div>
          </div>
        )}

        <label className="field">
          <span>Speed</span>
          <select value={speed} onChange={(e) => usePlayer.setState({ speed: Number(e.target.value) })}>
            {SPEEDS.map((s) => (
              <option key={s} value={s}>
                {s * 100}% · {Math.round(playedBpm(board.bpm, s))} BPM
              </option>
            ))}
          </select>
        </label>

        <label className="field field--check">
          <input
            type="checkbox"
            checked={metronome}
            onChange={(e) => usePlayer.setState({ metronome: e.target.checked })}
          />
          <span>Metronome</span>
        </label>

        {(status === 'loading' || status === 'error') && (
          <span className="player__status" role="status">
            {status === 'loading'
              ? 'Loading the guitar…'
              : "Couldn't load the guitar. Check your connection and play again."}
          </span>
        )}
      </div>
    </section>
  );
}

/**
 * Every bar with its chord's notes, so the next changes can be read ahead. The one
 * sounding is filled in and counts its beats; the one coming is outlined. Target
 * notes wear the color they have on the fretboard.
 */
function PlayerBars({ chords, at }: { chords: BarChord[]; at: Beat | null }) {
  const coming = at ? (at.bar + 1) % chords.length : undefined;
  return (
    <ol
      className="player__bars"
      aria-label="Progression"
      style={{ '--bars': Math.min(chords.length, BARS_PER_LINE) } as CSSProperties}
    >
      {chords.map((chord, i) => {
        const sounding = i === at?.bar;
        // A bar that changes nothing has nothing to land on; the first always does.
        const targets = chord.changes || i === 0 ? chord.targets : [];
        // A target can be outside the chord: the 9th, or the 7th over a triad.
        const added = targets.filter((t) => !chord.notes.some((n) => n.pc === t.pc));
        return (
          <li
            key={i}
            className={`player__bar${sounding ? ' player__bar--on' : i === coming ? ' player__bar--coming' : ''}`}
            aria-current={sounding || undefined}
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
                    title={target ? `Target note: ${n.label}` : n.label}
                  >
                    {n.note}
                  </span>
                );
              })}
            </span>
            {/* The count-in is counted on the bar it leads to. */}
            {at && i === Math.max(at.bar, 0) && (
              <span className="player__beats" aria-hidden="true">
                {[0, 1, 2, 3].map((b) => (
                  <span key={b} className={b === at.beat ? 'player__beat--on' : undefined} />
                ))}
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
