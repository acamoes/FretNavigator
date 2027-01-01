import { useEffect, useRef } from 'react';

/**
 * Space, from anywhere on the page that has no use for it. Fields and the tab editor
 * keep theirs, and so does a button reached with the Tab key; one just clicked with
 * the mouse doesn't, or Space would repaint the last note you clicked. Without an
 * action, Space does what it always did.
 */
export function useSpaceKey(action: (() => void) | null): void {
  const latest = useRef(action);
  latest.current = action;

  useEffect(() => {
    // Not `:focus-visible`: browsers turn it on for a clicked button as the key goes down.
    let tabbed = false;
    const onPointerDown = () => {
      tabbed = false;
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Tab') tabbed = true;
      const act = latest.current;
      if (!act || e.key !== ' ' || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
      const el = e.target instanceof Element ? e.target : document.body;
      const clicked = !tabbed && el.matches('button, [role="button"]');
      if (el !== document.body && !clicked && !el.matches('input[type="range"]')) return;
      e.preventDefault(); // or the page scrolls
      e.stopPropagation();
      // Firefox would still click the button when the key comes up.
      if (clicked) (el as HTMLElement | SVGElement).blur();
      if (!e.repeat) act();
    };
    // On the way down: the note under focus would otherwise get it first.
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('pointerdown', onPointerDown, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('pointerdown', onPointerDown, true);
    };
  }, []);
}
