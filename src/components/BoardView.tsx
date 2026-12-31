import type { CSSProperties } from 'react';
import { playedBpm } from '../audio/backing';
import { usePlayer } from '../store/usePlayer';
import { useBoard, useStore } from '../store/useStore';
import { downloadBoard } from '../store/ioBoard';
import { FretboardCard } from './FretboardCard';
import { TabCard } from './TabCard';
import { ChordsCard } from './ChordsCard';
import { StrummingEditor } from './StrummingEditor';
import { KeyPanel } from './KeyPanel';
import { PlayerBar } from './PlayerBar';
import { useProgressionChords } from './useTargetNotes';

interface Props {
  boardId: string;
  onBack: () => void;
  onReport: () => void;
}

/** Editing view for a single board and all its fretboards. */
export function BoardView({ boardId, onBack, onReport }: Props) {
  const board = useBoard(boardId);
  const updateBoardMeta = useStore((s) => s.updateBoardMeta);
  const addFretboard = useStore((s) => s.addFretboard);
  const addTab = useStore((s) => s.addTab);
  const addChords = useStore((s) => s.addChords);
  const speed = usePlayer((s) => s.speed);
  const chords = useProgressionChords(board);

  if (!board) {
    return (
      <div className="board-view">
        <p>Board not found.</p>
        <button className="btn" onClick={onBack}>
          ← Back to boards
        </button>
      </div>
    );
  }

  return (
    <div
      className="board-view"
      // Target notes pulse in time with the backing track.
      style={{ '--beat': `${60 / playedBpm(board.bpm, speed)}s` } as CSSProperties}
    >
      <div className="board-view__topbar no-print">
        <button className="btn btn--ghost" onClick={onBack}>
          ← Boards
        </button>
        <div className="board-view__topbar-right">
          <button className="btn btn--ghost" onClick={() => downloadBoard(board)}>
            Export JSON
          </button>
          <button className="btn btn--primary" onClick={onReport}>
            Report
          </button>
        </div>
      </div>

      <header className="board-view__header no-print">
        <input
          className="board-view__name"
          value={board.name}
          aria-label="Board name"
          onChange={(e) => updateBoardMeta(board.id, { name: e.target.value })}
        />
        <textarea
          className="board-view__desc"
          placeholder="Description (optional)…"
          value={board.description ?? ''}
          rows={2}
          onChange={(e) => updateBoardMeta(board.id, { description: e.target.value })}
        />
        <label className="field board-view__bpm">
          <span>Tempo (BPM)</span>
          <input
            type="number"
            min={20}
            max={400}
            inputMode="numeric"
            placeholder="—"
            value={board.bpm ?? ''}
            onChange={(e) => {
              const v = e.target.value.trim();
              updateBoardMeta(board.id, { bpm: v === '' ? undefined : Number(v) });
            }}
          />
        </label>
        <StrummingEditor board={board} />
      </header>

      <KeyPanel board={board} chords={chords} />

      <div className="board-view__fretboards">
        {board.sections.map((section, i) => {
          const shared = { key: section.id, board, index: i, total: board.sections.length };
          if (section.kind === 'tab') return <TabCard {...shared} tab={section} />;
          if (section.kind === 'chords') return <ChordsCard {...shared} section={section} />;
          return <FretboardCard {...shared} fretboard={section} />;
        })}
      </div>

      <div className="board-view__add no-print">
        <button className="btn btn--primary" onClick={() => addFretboard(board.id)}>
          + Add fretboard
        </button>
        <button className="btn btn--ghost" onClick={() => addTab(board.id)}>
          + Add tab
        </button>
        <button className="btn btn--ghost" onClick={() => addChords(board.id)}>
          + Add chords
        </button>
      </div>

      {chords.length > 0 && <PlayerBar board={board} chords={chords} />}
    </div>
  );
}
