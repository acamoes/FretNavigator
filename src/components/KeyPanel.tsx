import { useState } from 'react';
import { Board, Progression } from '../types';
import { addBar } from '../store/progression';
import { usePlayer } from '../store/usePlayer';
import { useStore } from '../store/useStore';
import { ALL_PITCH_CLASSES, BarChord, keyId, MAX_BARS, noteName, parseKeyId, SCALE_TYPES } from '../music-theory';
import { KeyTable } from './KeyTable';
import { ProgressionEditor } from './ProgressionEditor';

interface Props {
  board: Board;
  /** The board's progression in its key. */
  chords: BarChord[];
}

/**
 * Board-level key picker: sets the song's key and shows what it is made of.
 * The key is independent of each fretboard's own key — "Apply to all" copies it
 * across on demand rather than silently overwriting per-fretboard choices.
 * The chords of the key are also what the song's progression is built from.
 */
export function KeyPanel({ board, chords }: Props) {
  const updateBoardMeta = useStore((s) => s.updateBoardMeta);
  const updateFretboard = useStore((s) => s.updateFretboard);

  // Transient: the bar whose options are open.
  const [selectedBar, setSelectedBar] = useState<number | null>(null);
  const playingBar = usePlayer((s) => s.at?.bar);
  const setProgression = (progression: Progression) => updateBoardMeta(board.id, { progression });
  const bars = board.progression?.bars ?? [];

  /** A degree's cell in the Order column: the bars it is in, and + for one more. */
  const orderCell = (degree: number) => (
    <span className="order">
      {chords.map((chord, i) =>
        chord.degree === degree ? (
          <button
            key={i}
            type="button"
            className={`order__bar${i === playingBar ? ' order__bar--playing' : ''}`}
            title={chord.outside ? `Bar ${i + 1} (${chord.name}): options` : `Bar ${i + 1}: options`}
            aria-pressed={i === selectedBar}
            onClick={() => setSelectedBar(i === selectedBar ? null : i)}
          >
            {i + 1}
          </button>
        ) : null,
      )}
      <button
        type="button"
        className="order__add"
        title={bars.length < MAX_BARS ? `Play it in bar ${bars.length + 1}` : `Up to ${MAX_BARS} bars`}
        aria-label={`Add degree ${degree} as bar ${bars.length + 1}`}
        disabled={bars.length >= MAX_BARS}
        onClick={() => setProgression(addBar(board.progression, degree))}
      >
        +
      </button>
    </span>
  );

  const parsed = board.keyId ? parseKeyId(board.keyId) : null;
  const root = parsed ? parsed.root : 0;
  const scaleId = parsed ? parsed.scale.id : '';

  const fretboards = board.sections.filter((s) => s.kind === 'fretboard');
  const canApply = !!board.keyId && fretboards.length > 0;

  const applyToFretboards = () => {
    for (const fb of fretboards) updateFretboard(board.id, fb.id, { keyId: board.keyId });
  };

  return (
    <section className="key-panel no-print">
      <div className="key-panel__bar">
        <label className="field">
          <span>Song key</span>
          <div className="dual">
            <select
              aria-label="Key root"
              value={root}
              onChange={(e) => updateBoardMeta(board.id, { keyId: keyId(Number(e.target.value), scaleId || 'major') })}
            >
              {ALL_PITCH_CLASSES.map((pc) => (
                <option key={pc} value={pc}>
                  {noteName(pc)}
                </option>
              ))}
            </select>
            <select
              aria-label="Key scale"
              value={scaleId}
              onChange={(e) =>
                updateBoardMeta(board.id, { keyId: e.target.value ? keyId(root, e.target.value) : undefined })
              }
            >
              <option value="">Off</option>
              {SCALE_TYPES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        </label>

        <button
          type="button"
          className="btn btn--ghost btn--sm"
          disabled={!canApply}
          title={canApply ? undefined : 'Pick a key first'}
          onClick={applyToFretboards}
        >
          Apply to all fretboards
        </button>
      </div>

      {board.keyId ? (
        <>
          <KeyTable keyId={board.keyId} order={orderCell} />
          {parsed?.scale.intervals.length === 7 && (
            <ProgressionEditor
              progression={board.progression}
              chords={chords}
              keyId={board.keyId}
              selected={selectedBar}
              onSelect={setSelectedBar}
              playing={playingBar}
              onChange={setProgression}
            />
          )}
        </>
      ) : (
        <p className="key-panel__empty">
          Set the key to see its notes and the chords behind each degree.
        </p>
      )}
    </section>
  );
}
