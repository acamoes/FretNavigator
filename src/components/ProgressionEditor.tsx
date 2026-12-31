import { BarChord, keySummary, TARGETS, targetLabel } from '../music-theory';
import { moveBar, patchBar, removeBar } from '../store/progression';
import { Progression, TargetId } from '../types';
import { ProgressionStrip } from './ProgressionStrip';

interface Props {
  progression: Progression | undefined;
  chords: BarChord[];
  keyId: string;
  selected: number | null;
  onSelect: (index: number | null) => void;
  playing: number | undefined;
  onChange: (progression: Progression) => void;
}

/**
 * The song's progression under the key table. Bars are added from the table's Order
 * column; clicking one here opens its options.
 */
export function ProgressionEditor({ progression, chords, keyId, selected, onSelect, playing, onChange }: Props) {
  if (!progression || chords.length === 0) {
    return (
      <p className="prog__hint">
        Press <strong>+</strong> in the Order column to add chords in the order they play, one per bar, and get a
        backing track with target notes.
      </p>
    );
  }

  const bar = selected === null ? undefined : progression.bars[selected];

  return (
    <div className="prog">
      <div className="prog__head">
        <h3 className="prog__title">Progression</h3>
        <button
          type="button"
          className="btn btn--ghost btn--sm"
          onClick={() => {
            if (!confirm('Remove every bar of the progression?')) return;
            onSelect(null);
            onChange({ ...progression, bars: [] });
          }}
        >
          Clear
        </button>
      </div>

      <ProgressionStrip
        chords={chords}
        selected={selected}
        playing={playing}
        onSelect={(i) => onSelect(i === selected ? null : i)}
      />

      {bar && selected !== null && (
        <BarOptions
          // Which of the degree's two chords, spelled in the key.
          names={keySummary(keyId)!.chords[bar.degree - 1]}
          index={selected}
          last={progression.bars.length - 1}
          seventh={bar.seventh === true}
          onSeventh={(seventh) => onChange(patchBar(progression, selected, { seventh: seventh || undefined }))}
          target={bar.target}
          commonTarget={progression.target}
          onTarget={(target) => onChange(patchBar(progression, selected, { target }))}
          onMove={(direction) => {
            onChange(moveBar(progression, selected, direction));
            onSelect(selected + direction);
          }}
          onRemove={() => {
            onChange(removeBar(progression, selected));
            onSelect(null);
          }}
        />
      )}
    </div>
  );
}

interface BarOptionsProps {
  names: { triadName: string; seventhName: string };
  index: number;
  last: number;
  seventh: boolean;
  onSeventh: (seventh: boolean) => void;
  target: TargetId | undefined;
  commonTarget: TargetId;
  onTarget: (target: TargetId | undefined) => void;
  onMove: (direction: -1 | 1) => void;
  onRemove: () => void;
}

function BarOptions(props: BarOptionsProps) {
  const { names, index, last, seventh } = props;
  return (
    <div className="prog__options" role="group" aria-label={`Bar ${index + 1}`}>
      <strong>Bar {index + 1}</strong>
      <div className="strum__palette" role="group" aria-label="Chord">
        {[false, true].map((value) => (
          <button
            key={String(value)}
            type="button"
            className={`strum-tool${seventh === value ? ' strum-tool--active' : ''}`}
            aria-pressed={seventh === value}
            onClick={() => props.onSeventh(value)}
          >
            {value ? names.seventhName : names.triadName}
          </button>
        ))}
      </div>
      <label className="prog__target">
        Target note
        <select
          value={props.target ?? ''}
          onChange={(e) => props.onTarget((e.target.value || undefined) as TargetId | undefined)}
        >
          <option value="">Same as the rest ({targetLabel(props.commonTarget)})</option>
          {TARGETS.map((t) => (
            <option key={t.id} value={t.id} title={t.hint}>
              {t.label}
            </option>
          ))}
        </select>
      </label>
      <button type="button" className="btn btn--sm" disabled={index === 0} onClick={() => props.onMove(-1)}>
        ← Earlier
      </button>
      <button type="button" className="btn btn--sm" disabled={index === last} onClick={() => props.onMove(1)}>
        Later →
      </button>
      <button type="button" className="btn btn--danger btn--sm" onClick={props.onRemove}>
        Remove
      </button>
    </div>
  );
}
