import { CSSProperties, useLayoutEffect, useRef, useState } from 'react';
import { TabColumn, TabSection } from '../types';
import { getTuning } from '../music-theory';

interface Props {
  tab: TabSection;
  /** Editor cursor (highlighted cell); omit for the static/report render. */
  cursor?: { col: number; si: number } | null;
  /** When provided, cells are clickable (editor). */
  onCellClick?: (col: number, si: number) => void;
  /** Column whose annotation is being edited inline (editor only). */
  annotationEdit?: number | null;
  /** When provided, the annotation row is editable (editor). */
  onAnnotationClick?: (col: number) => void;
  onAnnotationChange?: (col: number, value: string) => void;
  onAnnotationDone?: () => void;
  /**
   * Fixed columns per wrapped "system". Omit to size dynamically from the
   * container width (editor); the print variant derives its own fixed value so
   * the printed page doesn't depend on the on-screen width.
   */
  colsPerSystem?: number;
  /** 'editor' = large, clickable cells. 'print' = compact, PDF-style tab. */
  variant?: 'editor' | 'print';
}

/**
 * All tab metrics live here (not in CSS) so the measurement maths below can
 * never drift from what is rendered; they're handed to CSS as custom properties.
 *
 * CONSTRAINT: `cell` must fit a two-digit fret plus padding, otherwise numbers
 * like "12" overlap their neighbours. Rule of thumb: 2 digits ≈ 1.15 × font, so
 * keep `cell >= 1.15 * font + 2 * numPad`.
 */
const SIZES = {
  // 22 >= 1.15*14 + 2*3 = 22.1 (borderline by design: roomy, clickable targets)
  editor: { cell: 22, label: 20, row: 24, font: 14, numPad: 3, slurH: 5, slurGap: 6 },
  // Compact, professional PDF density: ~4.0mm columns, ~2.9mm between strings,
  // ~7pt numbers. 15 >= 1.15*9.5 + 2*1.5 = 13.9 ✓
  print: { cell: 15, label: 15, row: 11, font: 9.5, numPad: 1.5, slurH: 3, slurGap: 3 },
} as const;

/**
 * A slur is drawn from this cell's centre to the next column's, so it needs a
 * partner column IN THE SAME system — across a line break, printed tab simply
 * drops the arc rather than pointing it at nothing.
 */
function hasSlur(c: TabColumn, next: TabColumn | undefined, si: number): boolean {
  return !!next && !!c.slurs?.includes(si);
}

/** Hammer-on or pull-off follows from the two frets; it isn't stored. */
function slurName(c: TabColumn, next: TabColumn | undefined, si: number): string {
  const from = c.frets[si];
  const to = next?.frets[si];
  if (typeof from !== 'number' || typeof to !== 'number') return 'slur';
  return to > from ? 'hammer-on' : to < from ? 'pull-off' : 'slur';
}

/**
 * Unlike a slur's arc, a slide's "/" sits at this note's right edge and needs
 * no partner position, so it is drawn even when the next column has wrapped to
 * the next system ("5/" ending a line) — `next` is the next column of the
 * whole tab, not of this system.
 */
function hasSlide(c: TabColumn, next: TabColumn | undefined, si: number): boolean {
  return !!next && !!c.slides?.includes(si);
}

/** "/" up, "\" down, read off the frets; "/" when there's no fret to compare. */
function slideGlyph(c: TabColumn, next: TabColumn | undefined, si: number): '/' | '\\' {
  const from = c.frets[si];
  const to = next?.frets[si];
  return typeof from === 'number' && typeof to === 'number' && to < from ? '\\' : '/';
}

/** A4 content width used for print chunking: 210mm − 2×14mm ≈ 182mm @96dpi. */
const A4_CONTENT_PX = 688;
/** Leaves a sliver so a re-appearing scrollbar can't trigger a measure loop. */
const SAFETY_PX = 2;
const FALLBACK_COLS = 16;

/**
 * Renders a guitar tab (fret numbers over time) as stacked systems that wrap to
 * the available width. Interactive (clickable cells) when `onCellClick` is given.
 */
export function TabDiagram({
  tab,
  cursor,
  onCellClick,
  annotationEdit,
  onAnnotationClick,
  onAnnotationChange,
  onAnnotationDone,
  colsPerSystem,
  variant = 'editor',
}: Props) {
  const tuning = getTuning(tab.tuningId) ?? getTuning('standard')!;
  const numStrings = tuning.strings.length;
  const interactive = !!onCellClick;
  const size = SIZES[variant];

  // Editor: always, so the empty row is the affordance for adding a label.
  // Print: only when there is something to show, so unannotated tabs keep
  // exactly the density they have today.
  const showAnnotations = variant === 'editor' || tab.columns.some((c) => c.annotation?.trim());
  // Only when used, in both variants: it's set from the keyboard, not by clicking the row.
  const showPalmMute = tab.columns.some((c) => c.palmMute);

  // Print wraps to the page width (fixed); the editor measures its container.
  const fixedCols =
    colsPerSystem ?? (variant === 'print' ? Math.floor((A4_CONTENT_PX - size.label) / size.cell) : undefined);

  const rootRef = useRef<HTMLDivElement>(null);
  const [measuredCols, setMeasuredCols] = useState<number | null>(null);

  useLayoutEffect(() => {
    if (fixedCols != null) return;
    const el = rootRef.current;
    if (!el) return;

    const measure = () => {
      const usable = el.clientWidth - size.label - SAFETY_PX;
      setMeasuredCols(Math.max(1, Math.floor(usable / size.cell)));
    };
    measure();

    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [fixedCols, size.label, size.cell]);

  const cols = fixedCols ?? measuredCols ?? FALLBACK_COLS;

  const columns = tab.columns;
  const systems: { start: number; cols: TabSection['columns'] }[] = [];
  for (let i = 0; i < Math.max(columns.length, 1); i += cols) {
    systems.push({ start: i, cols: columns.slice(i, i + cols) });
  }

  const sizeVars = {
    '--tab-cell-w': `${size.cell}px`,
    '--tab-label-w': `${size.label}px`,
    '--tab-row-h': `${size.row}px`,
    '--tab-font': `${size.font}px`,
    '--tab-num-pad': `${size.numPad}px`,
    '--tab-slur-h': `${size.slurH}px`,
    '--tab-slur-gap': `${size.slurGap}px`,
  } as CSSProperties;

  return (
    <div
      className={`tab tab--${variant}${interactive ? ' tab--interactive' : ''}`}
      ref={rootRef}
      style={sizeVars}
    >
      {systems.map((sys) => {
        // Pad the (short) last system so the string lines still run full width.
        const fillerCount = Math.max(0, cols - sys.cols.length);
        return (
          <div className="tab-system" key={sys.start}>
            {showAnnotations && (
              <div className="tab-row tab-row--annot">
                <span className="tab-label" aria-hidden="true" />
                <div className="tab-cells">
                  {sys.cols.map((c, j) => {
                    const col = sys.start + j;
                    return (
                      <span
                        key={col}
                        className="tab-cell tab-annot-cell"
                        onClick={onAnnotationClick ? () => onAnnotationClick(col) : undefined}
                        role={onAnnotationClick ? 'button' : undefined}
                      >
                        {annotationEdit === col ? (
                          <input
                            className="tab-annot-input"
                            autoFocus
                            value={c.annotation ?? ''}
                            aria-label={`Label above column ${col + 1}`}
                            onChange={(e) => onAnnotationChange?.(col, e.target.value)}
                            onBlur={onAnnotationDone}
                            onClick={(e) => e.stopPropagation()}
                            onKeyDown={(e) => {
                              // The grid swallows digits, space and arrows.
                              e.stopPropagation();
                              if (e.key === 'Enter' || e.key === 'Escape') onAnnotationDone?.();
                            }}
                          />
                        ) : c.annotation ? (
                          <span className="tab-annot">{c.annotation}</span>
                        ) : null}
                      </span>
                    );
                  })}
                  {Array.from({ length: fillerCount }, (_, k) => (
                    <span
                      key={`annot-filler-${k}`}
                      className="tab-cell tab-annot-cell tab-cell--filler"
                      aria-hidden="true"
                    />
                  ))}
                </div>
              </div>
            )}
            {showPalmMute && (
              <div className="tab-row tab-row--pm">
                <span className="tab-label" aria-hidden="true" />
                <div className="tab-cells">
                  {sys.cols.map((c, j) => {
                    const col = sys.start + j;
                    if (!c.palmMute) return <span key={col} className="tab-cell tab-pm-cell" />;
                    // A span restarts on each wrapped system, like printed tab.
                    const start = !sys.cols[j - 1]?.palmMute;
                    const end = !sys.cols[j + 1]?.palmMute;
                    const cls =
                      'tab-cell tab-pm-cell tab-pm-cell--on' +
                      (start ? ' tab-pm-cell--start' : '') +
                      (end ? ' tab-pm-cell--end' : '');
                    return (
                      <span key={col} className={cls}>
                        {start && <span className="tab-pm">P.M.</span>}
                      </span>
                    );
                  })}
                  {Array.from({ length: fillerCount }, (_, k) => (
                    <span key={`pm-filler-${k}`} className="tab-cell tab-pm-cell tab-cell--filler" aria-hidden="true" />
                  ))}
                </div>
              </div>
            )}
            {Array.from({ length: numStrings }, (_, row) => {
              const si = numStrings - 1 - row; // top row = highest string
              return (
                <div className="tab-row" key={si}>
                  <span className="tab-label">{tuning.labels[si]}</span>
                  <div className="tab-cells">
                    {sys.cols.map((c, j) => {
                      const col = sys.start + j;
                      const val = c.frets[si];
                      const next = sys.cols[j + 1]; // same system only (slur arcs)
                      const after = columns[col + 1]; // across a wrap too (slides)
                      const isCursor = !!cursor && cursor.col === col && cursor.si === si;
                      const cls =
                        'tab-cell' +
                        (c.bar ? ' tab-cell--bar' : '') +
                        (isCursor ? ' tab-cell--cursor' : '') +
                        (val != null ? ' tab-cell--filled' : '');
                      return (
                        <span
                          key={col}
                          className={cls}
                          onClick={interactive ? () => onCellClick!(col, si) : undefined}
                          role={interactive ? 'button' : undefined}
                        >
                          {val != null ? <span className="tab-num">{val}</span> : ''}
                          {hasSlur(c, next, si) && (
                            <span className="tab-slur" aria-hidden="true" title={slurName(c, next, si)} />
                          )}
                          {hasSlide(c, after, si) && (
                            <span className="tab-slide" aria-hidden="true">
                              {slideGlyph(c, after, si)}
                            </span>
                          )}
                        </span>
                      );
                    })}
                    {/* Visual-only padding: draws the staff line, not editable. */}
                    {Array.from({ length: fillerCount }, (_, k) => (
                      <span key={`filler-${k}`} className="tab-cell tab-cell--filler" aria-hidden="true" />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
