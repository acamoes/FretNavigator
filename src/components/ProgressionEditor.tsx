import {
  BarChord,
  getChordType,
  keySummary,
  parseChordId,
  parseKeyId,
  rootsInKey,
  SHAPED_CHORD_TYPES,
  TARGETS,
  targetLabel,
} from '../music-theory';
import { moveBar, patchBar, removeBar } from '../store/progression';
import { OutsideChord, Progression, TargetId } from '../types';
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
          // The degree's two chords, spelled in the key, or any other.
          names={keySummary(keyId)!.chords[bar.degree - 1]}
          chord={chords[selected]}
          keyId={keyId}
          index={selected}
          last={progression.bars.length - 1}
          seventh={bar.seventh === true}
          onSeventh={(seventh) =>
            onChange(patchBar(progression, selected, { seventh: seventh || undefined, outside: undefined }))
          }
          onOutside={(outside) => onChange(patchBar(progression, selected, { outside }))}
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
  chord: BarChord;
  keyId: string;
  index: number;
  last: number;
  seventh: boolean;
  onSeventh: (seventh: boolean) => void;
  onOutside: (chord: OutsideChord) => void;
  target: TargetId | undefined;
  commonTarget: TargetId;
  onTarget: (target: TargetId | undefined) => void;
  onMove: (direction: -1 | 1) => void;
  onRemove: () => void;
}

function BarOptions(props: BarOptionsProps) {
  const { names, chord, index, last, seventh } = props;
  const { root: pc, type } = parseChordId(chord.chordId)!;
  const root = (pc - parseKeyId(props.keyId)!.root + 12) % 12;
  const play = (next: Partial<OutsideChord>) => props.onOutside({ root, type: type.id, ...next });
  return (
    <div className="prog__options" role="group" aria-label={`Bar ${index + 1}`}>
      <strong>Bar {index + 1}</strong>
      <div className="strum__palette" role="group" aria-label="Chord">
        {[false, true].map((value) => {
          const active = !chord.outside && seventh === value;
          return (
            <button
              key={String(value)}
              type="button"
              className={`strum-tool${active ? ' strum-tool--active' : ''}`}
              aria-pressed={active}
              onClick={() => props.onSeventh(value)}
            >
              {value ? names.seventhName : names.triadName}
            </button>
          );
        })}
        <button
          type="button"
          className={`strum-tool${chord.outside ? ' strum-tool--active' : ''}`}
          aria-pressed={chord.outside}
          title="A chord the key doesn't have, like E7 in A minor"
          onClick={() => play({})}
        >
          Other…
        </button>
      </div>
      {chord.outside && (
        <div className="prog__outside" role="group" aria-label="Other chord">
          <select aria-label="Root" value={root} onChange={(e) => play({ root: Number(e.target.value) })}>
            {rootsInKey(props.keyId).map((r) => (
              <option key={r.root} value={r.root}>
                {r.name}
              </option>
            ))}
          </select>
          <select aria-label="Chord type" value={type.id} onChange={(e) => play({ type: e.target.value })}>
            {SHAPED_CHORD_TYPES.map((id) => (
              <option key={id} value={id}>
                {getChordType(id)!.name}
              </option>
            ))}
          </select>
        </div>
      )}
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
