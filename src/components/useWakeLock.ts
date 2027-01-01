import { useEffect } from 'react';

/**
 * Keeps the screen on while `on`: with both hands on the guitar, nobody touches it.
 * Where the browser can't, or won't (battery saver), the screen sleeps as usual.
 */
export function useWakeLock(on: boolean): void {
  useEffect(() => {
    if (!on || !('wakeLock' in navigator)) return;
    let current = true;
    let lock: WakeLockSentinel | undefined;
    const hold = () => {
      if (document.visibilityState !== 'visible') return;
      navigator.wakeLock.request('screen').then(
        (granted) => {
          if (current) lock = granted;
          else void granted.release();
        },
        () => {},
      );
    };
    hold();
    // The browser lets go whenever the page is hidden: take it again on the way back.
    document.addEventListener('visibilitychange', hold);
    return () => {
      current = false;
      document.removeEventListener('visibilitychange', hold);
      void lock?.release();
    };
  }, [on]);
}
