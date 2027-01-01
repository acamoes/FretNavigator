import { useState } from 'react';
import { Fretboard } from '../types';
import {
  ALL_PITCH_CLASSES,
  CHORD_TYPES,
  chordId,
  chordDisplayName,
  hasFlats,
  keyId,
  parseKeyId,
  SCALE_TYPES,
  tonicName,
} from '../music-theory';
import { chordColor } from '../store/colorPresets';
import { effectiveRootNote, intervalKeyId, noteNamer } from './fretboardLayout';
import { NumberInput } from './NumberInput';
import { TuningOptions } from './TuningOptions';

interface Props {
  fretboard: Fretboard;
  /** The song's key, which spells the notes of a fretboard without its own. */
  songKeyId: string | undefined;
  onChange: (patch: Partial<Fretboard>) => void;
  focusedChordIndex: number | null;
  onFocusChord: (index: number | null) => void;
  /** Enter "select notes to keep" (voicing) mode directly for this chord. */
  onRefineChord: (index: number) => void;
}

/** All per-fretboard configuration controls. */
export function FretboardControls({
  fretboard: fb,
  songKeyId,
  onChange,
  focusedChordIndex,
  onFocusChord,
  onRefineChord,
}: Props) {
  const parsedKey = fb.keyId ? parseKeyId(fb.keyId) : null;
  const nameOf = noteNamer(fb, songKeyId);
  // The ♭ checkbox has a say only when neither the key nor the tuning does.
  const spelledByKey = parseKeyId(intervalKeyId(fb, songKeyId) ?? '') !== null;
  const spelledByTuning = !spelledByKey && hasFlats(fb.tuningId);

  // Key selector uses a separate root + scale. Default key root to A.
  const keyRoot = parsedKey ? parsedKey.root : 9;
  const keyScale = parsedKey ? parsedKey.scale.id : '';

  // Local picker state for the "add chord" control (root + type to append).
  const [pickRoot, setPickRoot] = useState(0);
  const [pickType, setPickType] = useState('maj');

  const chords = fb.chords ?? [];

  const addChord = () => {
    onChange({ chords: [...chords, { id: chordId(pickRoot, pickType) }] });
  };
  const removeChord = (index: number) => {
    onChange({ chords: chords.filter((_, i) => i !== index) });
    onFocusChord(null);
  };
  const toggleFocus = (index: number) => {
    onFocusChord(focusedChordIndex === index ? null : index);
  };

  // Root actually used by intervals mode (dropdown, or the first pinned note).
  const effRoot = effectiveRootNote(fb);
  const rootFromNote = fb.rootNote === null && effRoot !== null;

  return (
    <div className="fb-controls">
      <div className="fb-controls__group">
        <label className="field">
          <span>Tuning</span>
          <select value={fb.tuningId} onChange={(e) => onChange({ tuningId: e.target.value })}>
            <TuningOptions />
          </select>
        </label>

        <label className="field field--narrow">
          <span>Frets</span>
          <NumberInput min={5} max={24} value={fb.numFrets} onChange={(numFrets) => onChange({ numFrets })} />
        </label>

        <label className="field field--narrow">
          <span>Capo</span>
          <NumberInput min={0} max={fb.numFrets} value={fb.capo} onChange={(capo) => onChange({ capo })} />
        </label>
      </div>

      <div className="fb-controls__group">
        {/* Notes / Intervals toggle */}
        <div className="segmented" role="group" aria-label="Display mode">
          <button
            type="button"
            className={fb.displayMode === 'notes' ? 'is-active' : ''}
            onClick={() => onChange({ displayMode: 'notes' })}
          >
            Notes
          </button>
          <button
            type="button"
            className={fb.displayMode === 'intervals' ? 'is-active' : ''}
            onClick={() => onChange({ displayMode: 'intervals' })}
          >
            Intervals
          </button>
        </div>

        <label className="field field--narrow">
          <span>Root</span>
          <select
            value={fb.rootNote ?? ''}
            onChange={(e) => onChange({ rootNote: e.target.value === '' ? null : Number(e.target.value) })}
          >
            <option value="">—</option>
            {ALL_PITCH_CLASSES.map((pc) => (
              <option key={pc} value={pc}>
                {nameOf(pc)}
              </option>
            ))}
          </select>
        </label>

        <label
          className="field field--check"
          title={
            spelledByKey
              ? 'The key decides how notes are spelled'
              : spelledByTuning
                ? 'This tuning is written with flats'
                : 'Spell notes with flats'
          }
        >
          <input
            type="checkbox"
            disabled={spelledByKey || spelledByTuning}
            checked={fb.preferFlats || spelledByTuning}
            onChange={(e) => onChange({ preferFlats: e.target.checked })}
          />
          <span>♭</span>
        </label>
      </div>

      <div className="fb-controls__group">
        {/* Key selector */}
        <label className="field">
          <span>Key</span>
          <div className="dual">
            <select
              value={keyRoot}
              onChange={(e) => onChange({ keyId: keyScale ? keyId(Number(e.target.value), keyScale) : keyId(Number(e.target.value), 'major') })}
            >
              {ALL_PITCH_CLASSES.map((pc) => (
                <option key={pc} value={pc}>
                  {tonicName(pc, keyScale || 'major')}
                </option>
              ))}
            </select>
            <select
              value={keyScale}
              onChange={(e) => onChange({ keyId: e.target.value ? keyId(keyRoot, e.target.value) : null })}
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

        {/* Fretboard chords: pick a chord and add it to the fretboard */}
        <label className="field">
          <span>Add chord</span>
          <div className="dual">
            <select value={pickRoot} onChange={(e) => setPickRoot(Number(e.target.value))}>
              {ALL_PITCH_CLASSES.map((pc) => (
                <option key={pc} value={pc}>
                  {nameOf(pc)}
                </option>
              ))}
            </select>
            <select value={pickType} onChange={(e) => setPickType(e.target.value)}>
              {CHORD_TYPES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <button type="button" className="btn btn--primary btn--sm" onClick={addChord} title="Add chord to fretboard">
              +
            </button>
          </div>
        </label>

        {(fb.keyId || chords.length > 0) && (
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => {
              onChange({ keyId: null, chords: [] });
              onFocusChord(null);
            }}
          >
            Clear highlights
          </button>
        )}
      </div>

      {/* Live label of what's active */}
      <div className="fb-controls__summary">
        {parsedKey && (
          <span className="tag tag--key">
            Key: {tonicName(parsedKey.root, parsedKey.scale.id)} {parsedKey.scale.name}
          </span>
        )}
        {fb.displayMode === 'intervals' && effRoot === null && (
          <span className="tag tag--warn">Click a note (or pick a Root) to show intervals</span>
        )}
        {fb.displayMode === 'intervals' && rootFromNote && (
          <span className="tag tag--key">Root: {nameOf(effRoot!)} (from selected note)</span>
        )}
      </div>

      {/* Fretboard chords, each as a colored chip. Click to isolate; × to remove. */}
      {chords.length > 0 && (
        <div className="progression">
          <span className="progression__label">Chords</span>
          {chords.map((entry, idx) => {
            const color = chordColor(idx);
            const focused = focusedChordIndex === idx;
            const dimmed = focusedChordIndex !== null && !focused;
            return (
              <span
                key={`${entry.id}-${idx}`}
                className={`chord-chip${focused ? ' chord-chip--focused' : ''}${dimmed ? ' chord-chip--dimmed' : ''}`}
                style={{ borderColor: color }}
              >
                <button
                  type="button"
                  className="chord-chip__body"
                  title={focused ? 'Show all chords' : 'Isolate / edit this chord'}
                  onClick={() => toggleFocus(idx)}
                >
                  <span className="chord-chip__dot" style={{ background: color }} />
                  {chordDisplayName(entry.id, nameOf)}
                  {entry.keep && entry.keep.length > 0 && <span className="chord-chip__voiced" title="Custom voicing">◆</span>}
                </button>
                <button
                  type="button"
                  className="chord-chip__edit"
                  title="Select notes to keep (voicing)"
                  onClick={() => onRefineChord(idx)}
                >
                  ✎
                </button>
                <button type="button" className="chord-chip__x" title="Remove chord" onClick={() => removeChord(idx)}>
                  ×
                </button>
              </span>
            );
          })}
          {focusedChordIndex !== null && (
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => onFocusChord(null)}>
              Show all
            </button>
          )}
        </div>
      )}
    </div>
  );
}
