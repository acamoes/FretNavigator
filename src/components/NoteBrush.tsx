import { ReactNode } from 'react';
import { NoteStyle } from '../types';
import { GuitarId, GUITARS } from '../audio/guitars';
import { BRUSH_DEGREES, COLOR_PRESETS, OUTLINE_PRESETS } from '../store/colorPresets';

/** What a click on a note does: paint it, unpin it or play it. */
export type Tool = 'brush' | 'eraser' | 'audio';

interface Props {
  value: NoteStyle;
  onChange: (style: NoteStyle) => void;
  /** Interval brush: each clicked note takes its interval's color from the root. */
  byInterval: boolean;
  onByIntervalChange: (on: boolean) => void;
  tool: Tool;
  onToolChange: (tool: Tool) => void;
  /** The guitar heard in audio mode. */
  guitar: GuitarId;
  onGuitarChange: (guitar: GuitarId) => void;
  /** Name of the root the interval brush measures from; null = none yet. */
  rootName: string | null;
}

/** All seven degree colors in one dot: the interval brush's preview. */
const DEGREE_WHEEL = `conic-gradient(${BRUSH_DEGREES.map((d) => d.color).join(', ')}, ${BRUSH_DEGREES[0].color})`;

function Icon({ size, children }: { size: number; children: ReactNode }) {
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
      {children}
    </svg>
  );
}

const TOOLS: { id: Exclude<Tool, 'brush'>; name: string; title: string; icon: ReactNode }[] = [
  {
    id: 'eraser',
    name: 'Eraser',
    title: 'Click pinned notes to clear them (or right-click a note at any time)',
    icon: (
      <>
        <path d="M8 20 3.5 15.5a1.5 1.5 0 0 1 0-2.1l9.4-9.4a1.5 1.5 0 0 1 2.1 0l5 5a1.5 1.5 0 0 1 0 2.1L11 20Z" />
        <path d="M8.5 8.5 15.5 15.5M8 20h13" />
      </>
    ),
  },
  {
    id: 'audio',
    name: 'Audio',
    title: 'Hear the notes you click, without changing anything on the fretboard',
    icon: <path d="M4 9.5v5h3.5L12 19V5L7.5 9.5ZM15.5 9a4.2 4.2 0 0 1 0 6M18.3 6.2a8.2 8.2 0 0 1 0 11.6" />,
  },
];

/**
 * The "active brush": the fill/outline/style applied to the next note you
 * click. Fill swatches set the base color; outline swatches override only the
 * contour (overlapping the current fill); plus free color pickers. "By
 * interval" replaces fill and outline with the clicked note's interval color;
 * picking a fill or outline turns it back off. The eraser and audio sit on top
 * of all of them: picking any of them puts the tool down, and putting it down by
 * its own button leaves the brush as it was.
 */
export function NoteBrush({
  value,
  onChange,
  byInterval: intervalBrush,
  onByIntervalChange,
  tool,
  onToolChange,
  guitar,
  onGuitarChange,
  rootName,
}: Props) {
  // What's in charge right now.
  const painting = tool === 'brush';
  const byInterval = intervalBrush && painting;
  const inHand = TOOLS.find((t) => t.id === tool);
  const pick = (style: NoteStyle) => {
    onToolChange('brush');
    onByIntervalChange(false);
    onChange(style);
  };
  const dim = byInterval || !painting ? ' brush__section--dim' : '';

  return (
    <div className="brush">
      {/* Live preview of the current brush */}
      <div className="brush__preview" title={inHand?.name ?? 'Current brush'}>
        {inHand ? (
          <Icon size={26}>{inHand.icon}</Icon>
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
            const active = !byInterval && painting && p.fill === value.fill;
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
            const active = !byInterval && painting && o.stroke === value.stroke;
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
            onToolChange('brush');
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
            onToolChange('brush');
            onChange({ ...value, strokeStyle: e.target.checked ? 'dashed' : 'solid' });
          }}
        />
        Dashed
      </label>

      <div className="brush__tools">
        {TOOLS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`btn btn--ghost btn--sm brush__tool${tool === t.id ? ' brush__tool--active' : ''}`}
            aria-pressed={tool === t.id}
            title={t.title}
            onClick={() => onToolChange(tool === t.id ? 'brush' : t.id)}
          >
            <Icon size={16}>{t.icon}</Icon>
            {t.name}
          </button>
        ))}
        {tool === 'audio' && (
          <label className="field">
            <select
              aria-label="Guitar"
              value={guitar}
              onChange={(e) => onGuitarChange(e.target.value as GuitarId)}
            >
              {GUITARS.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
    </div>
  );
}
