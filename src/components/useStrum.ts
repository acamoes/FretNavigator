import { PointerEvent as ReactPointerEvent, useEffect, useRef } from 'react';
import { Cell, FretboardModel, strumPath } from './fretboardLayout';

/** Longest a strum is spread between two pointer events, in ms. */
const MAX_SPREAD = 40;

/**
 * Press a note to play it, drag to strum: every note the pointer passes over is
 * played. A fast strum jumps several strings between two pointer events, so the
 * path in between is walked and its notes spread over the time it took.
 */
export function useStrum(model: FretboardModel, play: (cell: Cell, force: number, delay: number) => void) {
  const end = useRef<(() => void) | null>(null);
  useEffect(() => () => end.current?.(), []);

  return (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!e.isPrimary || e.button !== 0 || e.ctrlKey) return;
    end.current?.();
    const svg = e.currentTarget;
    const toSvg = (p: { clientX: number; clientY: number }) =>
      new DOMPoint(p.clientX, p.clientY).matrixTransform(svg.getScreenCTM()!.inverse());

    let from = toSvg(e);
    let time = e.timeStamp;
    let { hits, last } = strumPath(model, from, from, null);
    for (const { cell } of hits) play(cell, 0.95, 0);

    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== e.pointerId) return;
      const to = toSvg(ev);
      const spread = Math.min(ev.timeStamp - time, MAX_SPREAD) / 1000;
      ({ hits, last } = strumPath(model, from, to, last));
      for (const { cell, at } of hits) play(cell, 0.8, at * spread);
      from = to;
      time = ev.timeStamp;
    };
    // On the window: the release may land anywhere.
    const ends = ['pointerup', 'pointercancel', 'blur'];
    const stop = (ev?: Event) => {
      // A quick strum's last stretch may only arrive with the release.
      if (ev?.type === 'pointerup') move(ev as PointerEvent);
      window.removeEventListener('pointermove', move);
      ends.forEach((type) => window.removeEventListener(type, stop));
      end.current = null;
    };
    window.addEventListener('pointermove', move);
    ends.forEach((type) => window.addEventListener(type, stop));
    end.current = stop;
  };
}
