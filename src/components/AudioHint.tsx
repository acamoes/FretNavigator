import { SoundStatus } from './useGuitarSound';

/** Takes the interval legend's place in audio mode: how to play, or why it can't yet. */
export function AudioHint({ status, onRetry }: { status: SoundStatus; onRetry: () => void }) {
  return (
    <div className="legend" role="status">
      {status === 'loading' && 'Loading the guitar…'}
      {status === 'ready' && 'Click a note to hear it, or drag across the strings to strum'}
      {status === 'error' && (
        <>
          Couldn't load the guitar. Check your connection.
          <button type="button" className="legend__retry" onClick={onRetry}>
            Try again
          </button>
        </>
      )}
    </div>
  );
}
