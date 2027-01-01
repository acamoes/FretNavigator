import { useRef } from 'react';
import { Fretboard } from '../types';
import { BuildOptions, buildFretboardModel, Cell, GEOM } from './fretboardLayout';
import type { HoldPeek } from './useHoldPeek';
import { useStrum } from './useStrum';
import { hasDoubleDot, hasSingleDot } from '../music-theory';

interface Props {
  fretboard: Fretboard;
  onCellClick?: (stringIndex: number, fret: number) => void;
  /** Right-click, or Delete / Backspace on the focused note. */
  onCellErase?: (stringIndex: number, fret: number) => void;
  /** Hold a note to see the intervals from it, in place of all other colors. */
  peek?: HoldPeek;
  /**
   * Audio mode: press or strum to play notes. Takes over from every other gesture.
   * Returns whether the note sounds. `force` is 0..1, `delay` in seconds.
   */
  onPlay?: (stringIndex: number, fret: number, force: number, delay: number) => boolean;
  /** The song's key, for reading intervals on a fretboard without its own. */
  songKeyId?: string;
  /** Isolate one of the fretboard's chords (dim the rest). Report passes none. */
  focusedChordIndex?: number | null;
  /** "Select notes to keep" mode for one chord. */
  refine?: BuildOptions['refine'];
  /** Target notes to show over everything else while the backing track plays. */
  target?: BuildOptions['target'];
  /** Notes of the chord it is on, shown under the target notes. */
  sounding?: BuildOptions['sounding'];
  /** The same notes, only with a ring around them. */
  outlined?: BuildOptions['outlined'];
  /** Notes of the bar being edited, which clicks add to; the rest is faded. */
  chosen?: BuildOptions['chosen'];
}

/** SVG paths for an N-color pie centered at (cx, cy), starting at the top. */
function piePaths(cx: number, cy: number, r: number, colors: string[]) {
  const n = colors.length;
  return colors.map((color, i) => {
    const a0 = (-90 + (360 / n) * i) * (Math.PI / 180);
    const a1 = (-90 + (360 / n) * (i + 1)) * (Math.PI / 180);
    const x0 = (cx + r * Math.cos(a0)).toFixed(2);
    const y0 = (cy + r * Math.sin(a0)).toFixed(2);
    const x1 = (cx + r * Math.cos(a1)).toFixed(2);
    const y1 = (cy + r * Math.sin(a1)).toFixed(2);
    const large = 360 / n > 180 ? 1 : 0;
    return <path key={i} d={`M ${cx} ${cy} L ${x0} ${y0} A ${r} ${r} 0 ${large} 1 ${x1} ${y1} Z`} fill={color} />;
  });
}

/** A ring that spreads from a note as it sounds; it leaves the note's own colors alone. */
function pulse(ring: Element | null | undefined, delay: number) {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  ring?.animate(
    [
      { opacity: 1, transform: 'scale(1)' },
      { opacity: 0, transform: still ? 'scale(1)' : 'scale(1.5)' },
    ],
    { duration: 480, delay: delay * 1000, easing: 'ease-out' },
  );
}

/** Text props that outline a label in `color`, drawn behind its glyphs. */
function halo(color: string | undefined, width = 3) {
  return color ? { stroke: color, strokeWidth: width, strokeLinejoin: 'round' as const, paintOrder: 'stroke' } : {};
}

/**
 * Renders a fretboard as SVG. When `onCellClick` is provided the note cells
 * are interactive; otherwise it renders as a static (report/print) diagram.
 */
export function FretboardDiagram({
  fretboard,
  onCellClick,
  onCellErase,
  peek,
  onPlay,
  songKeyId,
  focusedChordIndex,
  refine,
  target,
  sounding,
  outlined,
  chosen,
}: Props) {
  const model = buildFretboardModel(fretboard, {
    focusedChordIndex,
    refine,
    songKeyId,
    peekRoot: peek?.peekRoot,
    target,
    sounding,
    outlined,
    chosen,
  });
  const interactive = !!onCellClick;
  const svgRef = useRef<SVGSVGElement>(null);
  const play = (cell: Cell, force: number, delay: number) => {
    if (onPlay?.(cell.stringIndex, cell.fret, force, delay)) {
      pulse(svgRef.current?.querySelector(`[data-pulse="${cell.stringIndex}:${cell.fret}"]`), delay);
    }
  };
  const startStrum = useStrum(model, play);
  const top = model.stringYs[0];
  const bottom = model.stringYs[model.stringYs.length - 1];

  return (
    <svg
      ref={svgRef}
      className={`fretboard-svg${onPlay ? ' fretboard-svg--audio' : ''}${chosen ? ' fretboard-svg--choosing' : ''}`}
      onPointerDown={onPlay && startStrum}
      // Playing doesn't focus the note: the focus ring would recolor its outline.
      onMouseDown={onPlay && ((e) => e.preventDefault())}
      onContextMenu={onPlay && ((e) => e.preventDefault())}
      viewBox={`0 0 ${model.width} ${model.height}`}
      preserveAspectRatio="xMidYMid meet"
      // Keep a usable minimum width (scrolls) only in the interactive card; the
      // read-only report lets the SVG scale down to fit the page — no scrollbar.
      style={interactive ? { minWidth: model.width * 0.82 } : undefined}
      role="img"
      aria-label={`${fretboard.label} fretboard diagram`}
    >
      {/* Fretboard wood area */}
      <rect
        x={model.fretXs[0]}
        y={top - GEOM.stringGap * 0.5}
        width={model.fretXs[model.fretXs.length - 1] - model.fretXs[0]}
        height={(model.stringYs.length - 1) * GEOM.stringGap + GEOM.stringGap}
        className="fretboard-svg__board"
        rx={3}
      />

      {/* Inlay dots */}
      {model.fretXs.map((_, f) => {
        if (f === 0) return null;
        const cx = model.fretXs[f] - GEOM.fretWidth * 0.5;
        const midY = (top + bottom) / 2;
        if (hasDoubleDot(f)) {
          return (
            <g key={`dot-${f}`} className="fretboard-svg__inlay">
              <circle cx={cx} cy={top + GEOM.stringGap * 0.5} r={4} />
              <circle cx={cx} cy={bottom - GEOM.stringGap * 0.5} r={4} />
            </g>
          );
        }
        if (hasSingleDot(f)) {
          return <circle key={`dot-${f}`} className="fretboard-svg__inlay" cx={cx} cy={midY} r={4} />;
        }
        return null;
      })}

      {/* Capo bar */}
      {model.capo > 0 && model.capo <= model.numFrets && (
        <rect
          className="fretboard-svg__capo"
          x={model.fretXs[model.capo] - GEOM.fretWidth * 0.5 - 4}
          y={top - GEOM.stringGap * 0.4}
          width={8}
          height={(model.stringYs.length - 1) * GEOM.stringGap + GEOM.stringGap * 0.8}
          rx={4}
        />
      )}

      {/* Fret lines */}
      {model.fretXs.map((x, f) => (
        <line
          key={`fret-${f}`}
          x1={x}
          x2={x}
          y1={top - GEOM.stringGap * 0.5}
          y2={bottom + GEOM.stringGap * 0.5}
          className={f === 0 ? 'fretboard-svg__nut' : 'fretboard-svg__fret'}
        />
      ))}

      {/* Fret numbers */}
      {model.fretXs.map((x, f) =>
        f === 0 ? null : (
          <text
            key={`fnum-${f}`}
            x={x - GEOM.fretWidth * 0.5}
            y={GEOM.marginTop - GEOM.stringGap * 0.5 - 8}
            className="fretboard-svg__fretnum"
            textAnchor="middle"
          >
            {f}
          </text>
        ),
      )}

      {/* Strings */}
      {model.stringYs.map((y, row) => (
        <g key={`string-${row}`}>
          <line
            x1={model.fretXs[0]}
            x2={model.fretXs[model.fretXs.length - 1]}
            y1={y}
            y2={y}
            className="fretboard-svg__string"
            strokeWidth={1 + row * 0.35}
          />
          <text x={16} y={y + 4} className="fretboard-svg__stringlabel" textAnchor="middle">
            {model.stringLabels[row]}
          </text>
        </g>
      ))}

      {/* Note cells */}
      {model.cells.map((cell) => {
        const key = `${cell.stringIndex}:${cell.fret}`;
        const h = cell.highlight;
        const isPlain = h.layer === null;
        if (cell.behindCapo) return null;

        return (
          <g
            key={key}
            className={`cell${interactive ? ' cell--interactive' : ''}${isPlain ? ' cell--plain' : ''}`}
            onPointerDown={peek && !onPlay ? (e) => peek.startPress(e, cell.pc) : undefined}
            onClick={
              onPlay
                ? (e) => {
                    // Pointers play on press (above); this is a screen reader's click.
                    if (e.detail === 0) play(cell, 0.95, 0);
                  }
                : interactive
                ? () => {
                    if (!peek?.wasHold()) onCellClick!(cell.stringIndex, cell.fret);
                  }
                : undefined
            }
            onContextMenu={
              onCellErase && !onPlay
                ? (e) => {
                    e.preventDefault();
                    if (!peek?.wasHold()) onCellErase(cell.stringIndex, cell.fret);
                  }
                : undefined
            }
            role={interactive ? 'button' : undefined}
            tabIndex={interactive ? 0 : undefined}
            onKeyDown={
              interactive
                ? (e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      if (!onPlay) onCellClick!(cell.stringIndex, cell.fret);
                      else if (!e.repeat) play(cell, 0.95, 0);
                    } else if (onCellErase && !onPlay && (e.key === 'Delete' || e.key === 'Backspace')) {
                      e.preventDefault();
                      onCellErase(cell.stringIndex, cell.fret);
                    }
                  }
                : undefined
            }
          >
            {/* Larger invisible hit area for easy clicking */}
            {interactive && <circle cx={cell.x} cy={cell.y} r={GEOM.noteRadius + 3} className="cell__hit" />}
            {h.layer === 'chord' && h.segments && h.segments.length > 1 ? (
              // Note shared by several chords: split the dot into colored wedges.
              <g className="cell__dot">
                {piePaths(cell.x, cell.y, GEOM.noteRadius, h.segments)}
                <circle cx={cell.x} cy={cell.y} r={GEOM.noteRadius * 0.5} fill="#ffffff" />
                <circle
                  cx={cell.x}
                  cy={cell.y}
                  r={GEOM.noteRadius}
                  fill="none"
                  stroke={h.chordRoot ? '#1b1b1b' : '#00000030'}
                  strokeWidth={h.chordRoot ? 2.5 : 1}
                />
              </g>
            ) : h.halves ? (
              // Pinned in two colors. The arcs are left open: the fill closes
              // itself, and the outline stays off the line between the halves.
              <g className="cell__dot">
                {h.halves.map((half, i) => (
                  <path
                    key={i}
                    className="cell__half"
                    d={`M ${cell.x} ${cell.y - GEOM.noteRadius} a ${GEOM.noteRadius} ${GEOM.noteRadius} 0 0 ${i} 0 ${GEOM.noteRadius * 2}`}
                    fill={half.fill}
                    stroke={half.stroke}
                    strokeWidth={2.5}
                    strokeDasharray={half.strokeDasharray}
                  />
                ))}
              </g>
            ) : (
              <circle
                cx={cell.x}
                cy={cell.y}
                r={GEOM.noteRadius}
                fill={isPlain ? 'var(--fb-plain-fill)' : h.fill}
                stroke={isPlain ? 'var(--fb-plain-stroke)' : h.stroke}
                strokeWidth={h.layer === 'manual' || (h.layer === 'chord' && h.chordRoot) ? 2.5 : 1.25}
                strokeDasharray={h.strokeDasharray}
                className="cell__dot"
              />
            )}
            {cell.outline && (
              <circle
                className="cell__outline"
                cx={cell.x}
                cy={cell.y}
                r={GEOM.noteRadius + 2}
                stroke={cell.outline}
              />
            )}
            {onPlay && (
              <circle
                className="cell__pulse"
                data-pulse={key}
                cx={cell.x}
                cy={cell.y}
                r={GEOM.noteRadius + 1.5}
              />
            )}
            {cell.target ? (
              <g className={`cell__target cell__target--${cell.target.phase}`}>
                <circle
                  cx={cell.x}
                  cy={cell.y}
                  r={GEOM.noteRadius + 1.5}
                  fill={cell.target.fill}
                  stroke={cell.target.stroke}
                />
                <text
                  x={cell.x}
                  y={cell.y + (cell.target.note ? 1 : 4)}
                  textAnchor="middle"
                  className="cell__label"
                  fill={cell.target.textColor}
                >
                  {cell.target.label}
                </text>
                {cell.target.note && (
                  <text
                    x={cell.x}
                    y={cell.y + 9}
                    textAnchor="middle"
                    className="cell__sublabel"
                    fill={cell.target.textColor}
                  >
                    {cell.target.note}
                  </text>
                )}
              </g>
            ) : cell.subLabel ? (
              <>
                <text
                  x={cell.x}
                  y={cell.y + 1}
                  textAnchor="middle"
                  className="cell__label"
                  fill={isPlain ? undefined : h.textColor}
                  style={{ fontWeight: h.bold ? 700 : 400 }}
                  {...halo(h.textHalo)}
                >
                  {cell.label}
                </text>
                <text
                  x={cell.x}
                  y={cell.y + 8.5}
                  textAnchor="middle"
                  className="cell__sublabel"
                  fill={isPlain ? undefined : h.textColor}
                  {...halo(h.textHalo, 1.5)}
                >
                  {cell.subLabel}
                </text>
              </>
            ) : (
              <text
                x={cell.x}
                y={cell.y + 4}
                textAnchor="middle"
                className="cell__label"
                fill={isPlain ? undefined : h.textColor}
                style={{ fontWeight: h.bold ? 700 : 400 }}
                {...halo(h.textHalo)}
              >
                {cell.label}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
