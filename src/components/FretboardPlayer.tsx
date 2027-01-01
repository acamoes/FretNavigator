import { useState } from 'react';
import { BarChord, filledBars, loopedBars } from '../music-theory';
import { usePlayer } from '../store/usePlayer';
import { Fretboard, Progression } from '../types';
import { BarOptions } from './BarOptions';
import { PlayerBars } from './PlayerBars';
import { PlayerSettings } from './PlayerSettings';
import type { BoardPlayer } from './useBoardPlayer';

interface Props {
  fretboard: Fretboard;
  /** Its bars, as they loop. */
  chords: (BarChord | null)[];
  bpm: number | undefined;
  player: BoardPlayer;
  /** The bar being edited; null = none. */
  editing: number | null;
  onEdit: (bar: number | null) => void;
  onChange: (progression: Progression) => void;
}

/**
 * A fretboard's backing track, under it: play, its bars and, for the one being edited,
 * its options. The settings are shown only on the fretboard played last.
 */
export function FretboardPlayer({ fretboard, chords, bpm, player, editing, onEdit, onChange }: Props) {
  const mine = usePlayer((s) => s.fretboardId === fretboard.id);
  const at = usePlayer((s) => (mine ? s.at : null));
  const loop = usePlayer((s) => (mine ? s.loop : null));
  const [more, setMore] = useState(false);

  const filled = filledBars(chords);
  const looped = loopedBars(filled, loop);
  const on = mine && (player.status === 'loading' || player.status === 'playing');
  const { progression } = fretboard;

  return (
    <section className={`player${on ? ' player--on' : ''} no-print`} aria-label="Backing track">
      <button
        type="button"
        className="btn btn--primary player__play"
        aria-label={on ? 'Stop' : 'Play'}
        title={
          on ? 'Stop (Space)' : filled.length > 0 ? 'Play the bars in a loop (Space)' : 'Choose the notes of a bar first'
        }
        disabled={filled.length === 0}
        onClick={() => (on ? player.stop() : player.play(fretboard))}
      >
        <svg viewBox="0 0 16 16" width="18" height="18" fill="currentColor" aria-hidden="true">
          {on ? <rect x="2.5" y="2.5" width="11" height="11" rx="1.5" /> : <path d="M3.5 1.5v13L14 8z" />}
        </svg>
      </button>

      <PlayerBars
        chords={chords}
        at={at}
        looped={looped}
        editing={editing}
        onPick={(bar) => (on ? player.play(fretboard, bar) : onEdit(bar === editing ? null : bar))}
      />

      {editing !== null && !on && (
        <BarOptions
          progression={progression}
          chord={chords[editing]}
          index={editing}
          onChange={onChange}
          onEdit={onEdit}
        />
      )}

      {mine && progression && filled.length > 0 && (
        <PlayerSettings
          progression={progression}
          onChange={onChange}
          bpm={bpm}
          lastFret={fretboard.numFrets}
          filled={filled}
          looped={looped}
          status={player.status}
          more={more}
          onMore={setMore}
        />
      )}
    </section>
  );
}
