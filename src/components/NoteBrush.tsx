import { NoteStyle } from '../types';
import { BRUSH_DEGREES, COLOR_PRESETS, OUTLINE_PRESETS } from '../store/colorPresets';

interface Props {
  value: NoteStyle;
  onChange: (style: NoteStyle) => void;
  /** Interval brush: each clicked note takes its interval's color from the root. */
  byInterval: boolean;
  onByIntervalChange: (on: boolean) => void;
  /** Name of the root the interval brush measures from; null = none yet. */
  rootName: string | null;
}

/** All seven degree colors in one dot: the interval brush's preview. */
const DEGREE_WHEEL = `conic-gradient(${BRUSH_DEGREES.map((d) => d.color).join(', ')}, ${BRUSH_DEGREES[0].color})`;

/**
 * The "active brush": the fill/outline/style applied to the next note you
 * click. Fill swatches set the base color; outline swatches override only the
 * contour (overlapping the current fill); plus free color pickers. "By
 * interval" replaces fill and outline with the clicked note's interval color;
 * picking a fill or outline turns it back off.
 */
export function NoteBrush({ value, onChange, byInterval, onByIntervalChange, rootName }: Props) {
  const pick = (style: NoteStyle) => {
    onByIntervalChange(false);
    onChange(style);
  };
  const dim = byInterval ? ' brush__section--dim' : '';

  return (
    <div className="brush">
      {/* Live preview of the current brush */}
      <div className="brush__preview" title="Current brush">
        <span
          className="brush__preview-dot"
          style={{
            background: byInterval ? DEGREE_WHEEL : value.fill,
            borderColor: byInterval ? 'var(--border-strong)' : value.stroke,
            borderStyle: value.strokeStyle === 'dashed' ? 'dashed' : 'solid',
          }}
        />
      </div>

      <div className={`brush__section${dim}`}>
        <span className="brush__label">Fill</span>
        <div className="brush__swatches">
          {COLOR_PRESETS.map((p) => {
            const active = !byInterval && p.fill === value.fill;
            return (
              <button
                key={p.name}
                type="button"
                className={`swatch${active ? ' swatch--active' : ''}`}
                title={p.name}
                style={{ background: p.fill, borderColor: p.stroke }}
                onClick={() => pick({ ...value, fill: p.fill, stroke: p.stroke })}
              />
            );
          })}
          <label className="swatch swatch--custom" title="Custom fill">
            <input type="color" value={value.fill} onChange={(e) => pick({ ...value, fill: e.target.value })} />
          </label>
        </div>
      </div>

      <div className={`brush__section${dim}`}>
        <span className="brush__label">Outline</span>
        <div className="brush__swatches">
          {OUTLINE_PRESETS.map((o) => {
            const active = !byInterval && o.stroke === value.stroke;
            return (
              <button
                key={o.name}
                type="button"
                className={`swatch swatch--ring${active ? ' swatch--active' : ''}`}
                title={`${o.name} outline`}
                style={{ background: value.fill, borderColor: o.stroke }}
                onClick={() => pick({ ...value, stroke: o.stroke })}
              />
            );
          })}
          <label className="swatch swatch--ring swatch--custom" title="Custom outline" style={{ background: value.fill }}>
            <input type="color" value={value.stroke} onChange={(e) => pick({ ...value, stroke: e.target.value })} />
          </label>
        </div>
      </div>

      <div className="brush__section">
        <span className="brush__label">
          By interval
          {byInterval && (
            <span className="brush__root">{rootName ? ` · root ${rootName}` : ' · first click = root'}</span>
          )}
        </span>
        <button
          type="button"
          className={`brush__degrees${byInterval ? ' brush__degrees--active' : ''}`}
          aria-pressed={byInterval}
          title="Color each note you click by its interval from the root"
          onClick={() => onByIntervalChange(!byInterval)}
        >
          {BRUSH_DEGREES.map((d) => (
            <span key={d.label} className="brush__degree" style={{ background: d.color, borderColor: d.stroke }}>
              {d.label}
            </span>
          ))}
        </button>
      </div>

      <label className="brush__field brush__field--check" title="Dashed outline">
        <input
          type="checkbox"
          checked={value.strokeStyle === 'dashed'}
          onChange={(e) => onChange({ ...value, strokeStyle: e.target.checked ? 'dashed' : 'solid' })}
        />
        Dashed
      </label>
    </div>
  );
}
