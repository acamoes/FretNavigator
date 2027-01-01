import { useState } from 'react';

interface Props {
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}

/**
 * A whole number within limits. What is typed stays as typed until it is one: on the way
 * to 12, a 1 below the minimum is neither used nor corrected. Leaving the field, or Enter,
 * brings it within the limits; left empty, it goes back to what it was.
 */
export function NumberInput({ value, min, max, onChange }: Props) {
  const [draft, setDraft] = useState<string | null>(null);

  const settle = () => {
    if (draft === null) return;
    setDraft(null);
    if (draft !== '') onChange(Math.max(min, Math.min(max, Math.round(Number(draft)))));
  };

  return (
    <input
      type="number"
      min={min}
      max={max}
      value={draft ?? value}
      onChange={(e) => {
        const typed = e.target.value;
        const n = Number(typed);
        const fits = typed !== '' && Number.isInteger(n) && n >= min && n <= max;
        setDraft(fits ? null : typed);
        if (fits) onChange(n);
      }}
      onBlur={settle}
      onKeyDown={(e) => {
        if (e.key === 'Enter') settle();
      }}
    />
  );
}
