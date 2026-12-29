import { NoteStyle } from '../types';
import { BRUSH_DEGREES, COLOR_PRESETS, OUTLINE_PRESETS } from '../store/colorPresets';

interface Props {
  value: NoteStyle;
  onChange: (style: NoteStyle) => void;
  /** Interval brush: each clicked note takes its interval's color from the root. */
  byInterval: boolean;
  onByIntervalChange: (on: boolean) => void;
  /** Eraser: a click unpins the note instead of painting it. */
  erasing: boolean;
  onErasingChange: (on: boolean) => void;
  /** Name of the root the interval brush measures from; null = none yet. */
  rootName: string | null;
}

/** All seven degree colors in one dot: the interval brush's preview. */
const DEGREE_WHEEL = `conic-gradient(${BRUSH_DEGREES.map((d) => d.color).join(', ')}, ${BRUSH_DEGREES[0].color})`;

function EraserIcon({ size }: { size: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M8 20 3.5 15.5a1.5 1.5 0 0 1 0-2.1l9.4-9.4a1.5 1.5 0 0 1 2.1 0l5 5a1.5 1.5 0 0 1 0 2.1L11 20Z" />
      <path d="M8.5 8.5 15.5 15.5M8 20h13" />
    </svg>
  );
}

/**
 * The "active brush": the fill/outline/style applied to the next note you
 * click. Fill swatches set the base color; outline swatches override only the
 * contour (overlapping the current fill); plus free color pickers. "By
 * interval" replaces fill and outline with the clicked note's interval color;
 * picking a fill or outline turns it back off. The eraser sits on top of all of
 * them: picking any of them puts it down, and putting it down by its own button
 * leaves the brush as it was.
 */
export function NoteBrush({
  value,
  onChange,
  byInterval: intervalBrush,
  onByIntervalChange,
  erasing,
  onErasingChange,
  rootName,
}: Props) {
  const byInterval = intervalBrush && !erasing; // what's in charge right now
  const pick = (style: NoteStyle) => {
    onErasingChange(false);
    onByIntervalChange(false);
    onChange(style);
  };
  const dim = byInterval || erasing ? ' brush__section--dim' : '';

  return (
    <div className="brush">
      {/* Live preview of the current brush */}
      <div className="brush__preview" title={erasing ? 'Eraser' : 'Current brush'}>
        {erasing ? (
          <EraserIcon size={26} />
        ) : (
          <span
            className="brush__preview-dot"
            style={{
              background: byInterval ? DEGREE_WHEEL : value.fill,
              borderColor: byInterval ? 'var(--border-strong)' : value.stroke,
              borderStyle: value.strokeStyle === 'dashed' ? 'dashed' : 'solid',
            }}
          />
        )}
      </div>

      <div className={`brush__section${dim}`}>
        <span className="brush__label">Fill</span>
        <div className="brush__swatches">
          {COLOR_PRESETS.map((p) => {
            const active = !byInterval && !erasing && p.fill === value.fill;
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
            const active = !byInterval && !erasing && o.stroke === value.stroke;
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
          onClick={() => {
            onErasingChange(false);
            onByIntervalChange(!byInterval);
          }}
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
          onChange={(e) => {
            onErasingChange(false);
            onChange({ ...value, strokeStyle: e.target.checked ? 'dashed' : 'solid' });
          }}
        />
        Dashed
      </label>

      <button
        type="button"
        className={`btn btn--ghost btn--sm brush__eraser${erasing ? ' brush__eraser--active' : ''}`}
        aria-pressed={erasing}
        title="Click pinned notes to clear them (or right-click a note at any time)"
        onClick={() => onErasingChange(!erasing)}
      >
        <EraserIcon size={16} />
        Eraser
      </button>
    </div>
  );
}
