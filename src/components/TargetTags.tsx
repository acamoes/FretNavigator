import { Degree } from '../music-theory';

/** Target notes: a dot in the color they have on the fretboard, degree and name. */
export function TargetTags({ targets }: { targets: Degree[] }) {
  if (targets.length === 0) return null;
  return (
    <span className="target-tags">
      {targets.map((t) => (
        <span key={t.pc} className="target-tag">
          <span className="target-tag__dot" style={{ background: t.color, borderColor: t.stroke }} />
          <span>
            {t.label} · {t.note}
          </span>
        </span>
      ))}
    </span>
  );
}
