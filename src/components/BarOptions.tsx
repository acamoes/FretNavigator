import { BarChord, MAX_NOTES, parseChordId, TARGETS, targetLabel } from '../music-theory';
import { clearBar, moveBar, nextEmptyBar, patchBar } from '../store/progression';
import { Progression, TargetId } from '../types';

interface Props {
  progression: Progression | undefined;
  /** What its notes make; null = none chosen yet. */
  chord: BarChord | null;
  index: number;
  onChange: (progression: Progression) => void;
  /** Edit another bar; null = none. */
  onEdit: (bar: number | null) => void;
}

/** More chords than this to choose from, and they are listed by root. */
const SHORT_LIST = 8;

/** The bar being edited: what is left to choose besides its notes, and what to do with it. */
export function BarOptions({ progression, chord, index, onChange, onEdit }: Props) {
  const count = chord?.notes.length ?? 0;
  const last = (progression?.bars.length ?? 1) - 1;
  const empty = progression && count > 0 ? nextEmptyBar(progression, index) : null;
  const move = (direction: -1 | 1) => {
    if (!progression) return;
    onChange(moveBar(progression, index, direction));
    onEdit(index + direction);
  };

  return (
    <div className="bar-options" role="group" aria-label={`Bar ${index + 1}`}>
      <strong>Bar {index + 1}</strong>
      <span className="bar-options__hint" role="status">
        {count === 0
          ? `Click up to ${MAX_NOTES} notes on the fretboard, one per string`
          : `${count} of ${MAX_NOTES} notes`}
      </span>

      {chord && chord.options.length > 1 && (
        <label className="bar-options__field">
          Chord
          <select
            value={chord.chordId ?? ''}
            onChange={(e) => onChange(patchBar(progression, index, { chordId: e.target.value || undefined }))}
          >
            {!chord.chordId && <option value="">Choose…</option>}
            <ChordOptions options={chord.options} />
          </select>
        </label>
      )}

      {progression && count > 0 && (
        <>
          <label className="bar-options__field">
            Target note
            <select
              value={progression.bars[index].target ?? ''}
              onChange={(e) =>
                onChange(patchBar(progression, index, { target: (e.target.value || undefined) as TargetId | undefined }))
              }
            >
              <option value="">Same as the rest ({targetLabel(progression.target)})</option>
              {TARGETS.map((t) => (
                <option key={t.id} value={t.id} title={t.hint}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
          <button type="button" className="btn btn--sm" disabled={index === 0} onClick={() => move(-1)}>
            ← Earlier
          </button>
          <button type="button" className="btn btn--sm" disabled={index === last} onClick={() => move(1)}>
            Later →
          </button>
          {empty !== null && (
            <button
              type="button"
              className="btn btn--sm"
              title="Make the chord last another bar, or start from it"
              onClick={() => {
                onChange(patchBar(progression, empty, progression.bars[index]));
                onEdit(empty);
              }}
            >
              Copy to bar {empty + 1}
            </button>
          )}
          <button type="button" className="btn btn--danger btn--sm" onClick={() => onChange(clearBar(progression, index))}>
            Clear
          </button>
        </>
      )}
      <button type="button" className="btn btn--ghost btn--sm bar-options__done" onClick={() => onEdit(null)}>
        Done
      </button>
    </div>
  );
}

function ChordOptions({ options }: Pick<BarChord, 'options'>) {
  const list = (chords: BarChord['options']) =>
    chords.map(({ id, name }) => (
      <option key={id} value={id}>
        {name}
      </option>
    ));
  if (options.length <= SHORT_LIST) return <>{list(options)}</>;
  const rootOf = (id: string) => parseChordId(id)!.root;
  const rootName = ({ id, name }: BarChord['options'][number]) =>
    name.slice(0, name.length - parseChordId(id)!.type.symbol.length);
  return (
    <>
      {[...new Set(options.map((o) => rootOf(o.id)))].map((root) => {
        const chords = options.filter((o) => rootOf(o.id) === root);
        return (
          <optgroup key={root} label={rootName(chords[0])}>
            {list(chords)}
          </optgroup>
        );
      })}
    </>
  );
}
