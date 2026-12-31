import { patternToPlay, playedBpm } from '../audio/backing';
import { BarChord, TARGETS } from '../music-theory';
import { useAudioSettings } from '../store/useAudioSettings';
import { usePlayer } from '../store/usePlayer';
import { useStore } from '../store/useStore';
import { Board, TargetId } from '../types';
import { TargetTags } from './TargetTags';
import { useBackingTrack } from './useBackingTrack';

interface Props {
  board: Board;
  /** The progression in the song's key; never empty. */
  chords: BarChord[];
}

const SPEEDS = [0.5, 0.75, 1];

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
      <button type="button" className="btn btn--primary player__play" onClick={on ? stop : start}>
        {on ? '■ Stop' : '▶ Play'}
      </button>

      <div className="player__now">
        {status === 'loading' && 'Loading the guitar…'}
        {status === 'error' && "Couldn't load the guitar. Check your connection and play again."}
        {status === 'stopped' && `${chords.length} ${chords.length === 1 ? 'bar' : 'bars'}, looped`}
        {status === 'playing' && at && <NowPlaying chords={chords} bar={at.bar} beat={at.beat} />}
      </div>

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
    </section>
  );
}

/** The chord sounding, the beat, and the chord coming with its target notes. */
function NowPlaying({ chords, bar, beat }: { chords: BarChord[]; bar: number; beat: number }) {
  const now = chords[bar];
  const next = chords[(bar + 1) % chords.length];
  return (
    <>
      <span className="player__chord">{now ? now.name : 'Count-in'}</span>
      <span className="player__beats" aria-hidden="true">
        {[0, 1, 2, 3].map((b) => (
          <span key={b} className={`player__beat${b === beat ? ' player__beat--on' : ''}`} />
        ))}
      </span>
      <span className="player__next">
        → <strong>{next.name}</strong>
      </span>
      {(next.changes || bar < 0) && <TargetTags targets={next.targets} />}
    </>
  );
}
