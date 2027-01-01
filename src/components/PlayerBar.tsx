import { useEffect, useMemo, useState } from 'react';
import { patternToPlay, playedBpm } from '../audio/backing';
import { BarChord, chordShapes, loopedBars, nearestShapes } from '../music-theory';
import { useAudioSettings } from '../store/useAudioSettings';
import { speedOn, usePlayer } from '../store/usePlayer';
import { Board } from '../types';
import { gridShape } from './chordBox';
import { PlayerBars } from './PlayerBars';
import { PlayerSettings } from './PlayerSettings';
import { useBackingTrack } from './useBackingTrack';
import { useSpaceKey } from './useSpaceKey';
import { useLoopedChords } from './useTargetNotes';
import { useWakeLock } from './useWakeLock';

interface Props {
  /** A board whose progression has chords. */
  board: Board;
}

/** Each bar's fingering: as the song's chord grids have it, or else near its neighbours'. */
function useFingerings(chords: BarChord[], sections: Board['sections']): (number | null)[][] {
  return useMemo(() => {
    const options = chords.map((chord) => {
      const own = gridShape(sections, chord);
      return own ? [own] : chordShapes(chord.chordId);
    });
    return nearestShapes(options).map((shape) => shape?.frets ?? []);
  }, [chords, sections]);
}

/**
 * Backing track controls, stuck to the bottom of the screen: the key table and the
 * fretboards rarely fit together, and playing means looking at the neck.
 */
export function PlayerBar({ board }: Props) {
  const chords = useLoopedChords(board);
  const { guitar, volumes } = useAudioSettings();
  const player = usePlayer();
  const progression = board.progression!;
  const loop = loopedBars(player.loop, chords.length);

  const { status, playFrom, stop } = useBackingTrack({
    bars: useFingerings(chords, board.sections),
    loop: player.loop,
    pattern: patternToPlay(board.strumming),
    bpm: (round) => playedBpm(board.bpm, speedOn(player, round)),
    swing: progression.swing === true,
    drums: progression.drums === true,
    metronome: player.metronome,
    volumes,
    guitar,
  });
  const on = status === 'loading' || status === 'playing';
  const toggle = () => (on ? stop() : playFrom(loop.from));
  useSpaceKey(toggle);
  useWakeLock(on);

  // The bars that loop are this song's: another board starts with all of its own.
  useEffect(() => () => usePlayer.setState({ loop: null }), [board.id]);

  const [more, setMore] = useState(false);

  return (
    <section className={`player${on ? ' player--on' : ''} no-print`} aria-label="Backing track">
      <button
        type="button"
        className="btn btn--primary player__play"
        aria-label={on ? 'Stop' : 'Play'}
        title={on ? 'Stop (Space)' : 'Play the progression in a loop (Space)'}
        onClick={toggle}
      >
        <svg viewBox="0 0 16 16" width="18" height="18" fill="currentColor" aria-hidden="true">
          {on ? <rect x="2.5" y="2.5" width="11" height="11" rx="1.5" /> : <path d="M3.5 1.5v13L14 8z" />}
        </svg>
      </button>

      <PlayerBars chords={chords} at={player.at} loop={loop} onPick={playFrom} />

      <PlayerSettings board={board} bars={chords.length} status={status} more={more} onMore={setMore} />
    </section>
  );
}
