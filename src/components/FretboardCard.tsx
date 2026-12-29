import { useState } from 'react';
import { Board, Fretboard, NoteStyle } from '../types';
import { useStore } from '../store/useStore';
import { DEFAULT_NOTE_STYLE, intervalBrushStyle } from '../store/colorPresets';
import { chordDisplayName, chordToneRoles, getTuning, noteName, pitchAt } from '../music-theory';
import { effectiveRootNote } from './fretboardLayout';
import { FretboardControls } from './FretboardControls';
import { FretboardDiagram } from './FretboardDiagram';
import { IntervalLegend } from './IntervalLegend';
import { NoteBrush } from './NoteBrush';
import { useHoldPeek } from './useHoldPeek';

interface Props {
  board: Board;
  fretboard: Fretboard;
  index: number;
  total: number;
}

/** One interactive fretboard within a board (header + controls + diagram). */
export function FretboardCard({ board, fretboard: fb, index, total }: Props) {
  const [brush, setBrush] = useState<NoteStyle>(DEFAULT_NOTE_STYLE);
  // Transient, like the brush: paint each clicked note by its interval from the root.
  const [byInterval, setByInterval] = useState(false);
  // Transient: the eraser. The brush underneath is kept for when it's put down.
  const [erasing, setErasing] = useState(false);
  // Transient: which chord of the progression is isolated (null = show all).
  const [focusedChordIndex, setFocusedChordIndex] = useState<number | null>(null);
  // Transient: chord being refined ("select notes to keep") + the draft selection.
  const [refiningChordIndex, setRefiningChordIndex] = useState<number | null>(null);
  const [keepDraft, setKeepDraft] = useState<string[]>([]);

  // Transient: the note being held down to see the intervals from it.
  const peek = useHoldPeek();

  const updateFretboard = useStore((s) => s.updateFretboard);
  const deleteFretboard = useStore((s) => s.deleteFretboard);
  const duplicateFretboard = useStore((s) => s.duplicateFretboard);
  const moveFretboard = useStore((s) => s.moveFretboard);
  const paintNote = useStore((s) => s.paintNote);
  const eraseNote = useStore((s) => s.eraseNote);
  const clearSelectedNotes = useStore((s) => s.clearSelectedNotes);

  const brushRoot = effectiveRootNote(fb);
  const focusedChord = focusedChordIndex !== null ? fb.chords[focusedChordIndex] : undefined;
  const refining = refiningChordIndex !== null;

  // Changing focus always exits any in-progress refine.
  const handleFocusChord = (idx: number | null) => {
    setFocusedChordIndex(idx);
    setRefiningChordIndex(null);
    setKeepDraft([]);
  };

  const startRefine = () => {
    if (focusedChordIndex === null || !focusedChord) return;
    setRefiningChordIndex(focusedChordIndex);
    setKeepDraft((focusedChord.keep ?? []).map((p) => `${p.stringIndex}:${p.fret}`));
  };
  // Direct entry from a chord chip: focus + enter selection in one click.
  const beginRefine = (idx: number) => {
    const entry = fb.chords[idx];
    if (!entry) return;
    setFocusedChordIndex(idx);
    setRefiningChordIndex(idx);
    setKeepDraft((entry.keep ?? []).map((p) => `${p.stringIndex}:${p.fret}`));
  };
  const cancelRefine = () => {
    setRefiningChordIndex(null);
    setKeepDraft([]);
  };
  const commitRefine = () => {
    if (refiningChordIndex === null || keepDraft.length === 0) return;
    const keep = keepDraft.map((k) => {
      const [s, f] = k.split(':').map(Number);
      return { stringIndex: s, fret: f };
    });
    updateFretboard(board.id, fb.id, {
      chords: fb.chords.map((c, i) => (i === refiningChordIndex ? { ...c, keep } : c)),
    });
    setRefiningChordIndex(null);
    setKeepDraft([]);
  };
  // Drop a chord's voicing filter so all of its notes show again.
  const showAllForFocused = () => {
    if (focusedChordIndex === null) return;
    updateFretboard(board.id, fb.id, {
      chords: fb.chords.map((c, i) => (i === focusedChordIndex ? { id: c.id } : c)),
    });
    cancelRefine();
  };

  /** Eraser, right-click or Delete: unpin the note. Does nothing while refining. */
  const handleCellErase = (stringIndex: number, fret: number) => {
    if (refining) return;
    if (!fb.selectedNotes.some((n) => n.stringIndex === stringIndex && n.fret === fret)) return;
    eraseNote(board.id, fb.id, stringIndex, fret);
  };

  const handleCellClick = (stringIndex: number, fret: number) => {
    // Refine mode: clicking a chord tone toggles it in the "keep" selection.
    if (refiningChordIndex !== null) {
      const entry = fb.chords[refiningChordIndex];
      if (!entry) return;
      const tuning = getTuning(fb.tuningId) ?? getTuning('standard')!;
      const pc = pitchAt(tuning.strings[stringIndex], fret);
      if (!chordToneRoles(entry.id).has(pc)) return; // only this chord's notes are selectable
      const key = `${stringIndex}:${fret}`;
      setKeepDraft((d) => (d.includes(key) ? d.filter((k) => k !== key) : [...d, key]));
      return;
    }

    if (erasing) {
      handleCellErase(stringIndex, fret);
      return;
    }

    // Interval brush: the color follows from the note's interval to the root. With
    // no root yet, the clicked note is the root (and, pinned first, becomes it).
    let style = brush;
    if (byInterval) {
      const tuning = getTuning(fb.tuningId) ?? getTuning('standard')!;
      const pc = pitchAt(tuning.strings[stringIndex], fret);
      style = intervalBrushStyle(brushRoot ?? pc, pc, brush);
    }

    paintNote(board.id, fb.id, stringIndex, fret, style);
  };

  return (
    <section className="fb-card">
      <header className="fb-card__header">
        <div className="fb-card__title">
          <span className="fb-card__index">{index + 1}</span>
          <input
            className="fb-card__label"
            value={fb.label}
            aria-label="Fretboard label"
            onChange={(e) => updateFretboard(board.id, fb.id, { label: e.target.value })}
          />
        </div>
        <div className="fb-card__actions no-print">
          <button
            type="button"
            className="btn btn--icon"
            title="Move up"
            disabled={index === 0}
            onClick={() => moveFretboard(board.id, fb.id, -1)}
          >
            ↑
          </button>
          <button
            type="button"
            className="btn btn--icon"
            title="Move down"
            disabled={index === total - 1}
            onClick={() => moveFretboard(board.id, fb.id, 1)}
          >
            ↓
          </button>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            title="Duplicate fretboard"
            onClick={() => duplicateFretboard(board.id, fb.id)}
          >
            Duplicate
          </button>
          <button
            type="button"
            className="btn btn--danger btn--sm"
            title="Delete fretboard"
            onClick={() => {
              if (total <= 1 || confirm(`Delete fretboard "${fb.label}"?`)) deleteFretboard(board.id, fb.id);
            }}
          >
            Delete
          </button>
        </div>
      </header>

      <div className="no-print">
        <FretboardControls
          fretboard={fb}
          onChange={(patch) => updateFretboard(board.id, fb.id, patch)}
          focusedChordIndex={focusedChordIndex}
          onFocusChord={handleFocusChord}
          onRefineChord={beginRefine}
        />
      </div>

      {focusedChord && (
        <div className="refine-bar no-print">
          {!refining ? (
            <>
              <span className="refine-bar__text">
                Focusing <strong>{chordDisplayName(focusedChord.id, fb.preferFlats)}</strong>
              </span>
              <button type="button" className="btn btn--sm" onClick={startRefine}>
                Select notes to keep
              </button>
              {focusedChord.keep && (
                <button type="button" className="btn btn--ghost btn--sm" onClick={showAllForFocused}>
                  Show all notes
                </button>
              )}
            </>
          ) : (
            <>
              <span className="refine-bar__text">
                Click the notes to <strong>keep</strong> for {chordDisplayName(focusedChord.id, fb.preferFlats)} ·{' '}
                {keepDraft.length} selected
              </span>
              <button
                type="button"
                className="btn btn--primary btn--sm"
                disabled={keepDraft.length === 0}
                onClick={commitRefine}
              >
                Remove Unselected Notes
              </button>
              <button type="button" className="btn btn--ghost btn--sm" onClick={cancelRefine}>
                Cancel
              </button>
            </>
          )}
        </div>
      )}

      <div className="fb-card__diagram">
        <div className="fb-card__scroll">
          <FretboardDiagram
            fretboard={fb}
            onCellClick={handleCellClick}
            onCellErase={handleCellErase}
            peek={peek}
            focusedChordIndex={focusedChordIndex}
            refine={refining ? { chordIndex: refiningChordIndex!, keepKeys: new Set(keepDraft) } : undefined}
          />
        </div>
      </div>

      <div className="fb-card__legend no-print">
        <IntervalLegend root={peek.peekRoot} preferFlats={fb.preferFlats} />
      </div>

      <div className="fb-card__footer no-print">
        <NoteBrush
          value={brush}
          onChange={setBrush}
          byInterval={byInterval}
          onByIntervalChange={setByInterval}
          erasing={erasing}
          onErasingChange={setErasing}
          rootName={brushRoot === null ? null : noteName(brushRoot, fb.preferFlats)}
        />
        {fb.selectedNotes.length > 0 && (
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => {
              if (confirm('Clear all pinned notes on this fretboard?')) clearSelectedNotes(board.id, fb.id);
            }}
          >
            Clear {fb.selectedNotes.length} pinned
          </button>
        )}
      </div>
    </section>
  );
}
