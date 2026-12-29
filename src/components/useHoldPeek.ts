import { PointerEvent, useEffect, useRef, useState } from 'react';

/** How long a press lasts before it is a hold rather than a click. */
const HOLD_MS = 300;

export interface HoldPeek {
  peekRoot: number | null;
  startPress: (e: PointerEvent, pc: number) => void;
  wasHold: () => boolean;
}

/**
 * Press-and-hold on a note: `peekRoot` is the held note's pitch class from the
 * moment the press counts as a hold until it is released, else null.
 *
 * Releasing a hold still fires a click, and a long touch also fires a
 * contextmenu (while held or on release, depending on the system), so both
 * handlers must ask `wasHold()` and do nothing when it says yes.
 */
export function useHoldPeek(): HoldPeek {
  const [peekRoot, setPeekRoot] = useState<number | null>(null);
  const held = useRef(false);
  const endPress = useRef<(() => void) | null>(null);

  useEffect(() => () => endPress.current?.(), []);

  const startPress = (e: PointerEvent, pc: number) => {
    if (!e.isPrimary) return;
    endPress.current?.();
    held.current = false;
    if (e.button !== 0 || e.ctrlKey) return; // right-click (Ctrl+click on a Mac)

    const timer = setTimeout(() => {
      held.current = true;
      setPeekRoot(pc);
    }, HOLD_MS);
    // On the window: the release may land anywhere. A touch that turns into a
    // scroll arrives as pointercancel.
    const ends = ['pointerup', 'pointercancel', 'blur'];
    const end = () => {
      clearTimeout(timer);
      ends.forEach((type) => window.removeEventListener(type, end));
      endPress.current = null;
      setPeekRoot(null);
    };
    ends.forEach((type) => window.addEventListener(type, end));
    endPress.current = end;
  };

  return { peekRoot, startPress, wasHold: () => held.current };
}
