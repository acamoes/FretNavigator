import type { ReactNode } from 'react';
import { Metronome, playedBpm, Volumes } from '../audio/backing';
import { GuitarId, GUITARS } from '../audio/guitars';
import { Lead, LEADS, TARGETS } from '../music-theory';
import { useAudioSettings } from '../store/useAudioSettings';
import { setSpeed, speedOn, usePlayer } from '../store/usePlayer';
import { Progression, TargetId } from '../types';
import type { BackingStatus } from './useBackingTrack';

interface Props {
  progression: Progression;
  onChange: (progression: Progression) => void;
  /** The song's tempo. */
  bpm: number | undefined;
  /** The fretboard's last fret. */
  lastFret: number;
  /** The bars that play, and those of them that loop. */
  filled: number[];
  looped: number[];
  status: BackingStatus;
  /** Whether the less used settings are open. */
  more: boolean;
  onMore: (open: boolean) => void;
}

/** 50% to 100%, in steps of 5. */
const SPEEDS = Array.from({ length: 11 }, (_, i) => (50 + i * 5) / 100);
const SPEED_STEPS = [0.05, 0.1];
const SPEED_ROUNDS = [1, 2, 4, 8];

const METRONOMES: { id: Metronome; label: string }[] = [
  { id: 'off', label: 'Off' },
  { id: 'beats', label: 'Every beat' },
  { id: 'backbeat', label: 'On 2 and 4' },
];

const VOLUMES: { part: keyof Volumes; label: string }[] = [
  { part: 'guitar', label: 'Guitar' },
  { part: 'metronome', label: 'Metronome' },
  { part: 'drums', label: 'Drums' },
];

const percent = (fraction: number) => `${Math.round(fraction * 100)}%`;

/** What to practise on one line; how the backing track sounds, and the rest, under More. */
export function PlayerSettings(props: Props) {
  const { progression, onChange, bpm, lastFret, filled, looped, status, more, onMore } = props;
  const { guitar, setGuitar, volumes, setVolume } = useAudioSettings();
  const player = usePlayer();
  const { speed, speedUp, metronome, lead, follow, highlight, frets } = player;
  const speedNow = speedOn(player);
  const patch = (change: Partial<Progression>) => onChange({ ...progression, ...change });

  return (
    <div className="player__settings">
      <div className="player__line">
        <label className="field">
          <span>Target note</span>
          <select
            value={progression.target}
            title={TARGETS.find((t) => t.id === progression.target)!.hint}
            onChange={(e) => patch({ target: e.target.value as TargetId })}
          >
            {TARGETS.map((t) => (
              <option key={t.id} value={t.id} title={t.hint}>
                {t.label}
              </option>
            ))}
          </select>
        </label>

        <RangeField
          label="Frets"
          hint="Frets to show the notes on"
          values={Array.from({ length: lastFret + 1 }, (_, fret) => fret)}
          from={Math.min(frets?.from ?? 0, lastFret)}
          to={Math.min(frets?.to ?? lastFret, lastFret)}
          onChange={(range) => usePlayer.setState({ frets: range })}
        />

        {filled.length > 1 && (
          <RangeField
            label="Loop bars"
            hint="Bars to repeat"
            values={filled.map((bar) => bar + 1)}
            from={looped[0] + 1}
            to={looped[looped.length - 1] + 1}
            onChange={(range) =>
              usePlayer.setState({ loop: range && { from: range.from - 1, to: range.to - 1 } })
            }
          />
        )}

        <label className="field">
          <span>Speed</span>
          <select value={speed} onChange={(e) => setSpeed({ speed: Number(e.target.value) })}>
            {SPEEDS.map((s) => (
              <option key={s} value={s}>
                {percent(s)} · {Math.round(playedBpm(bpm, s))} BPM
              </option>
            ))}
          </select>
          {speedNow !== speed && (
            <span className="player__now">
              now {Math.round(playedBpm(bpm, speedNow))} BPM
            </span>
          )}
        </label>

        <div className="player__checks" role="group" aria-label="Chord sounding">
          <Check
            label="Follow chord"
            title="Show the notes of the chord sounding on the fretboard"
            checked={follow}
            onChange={(on) => usePlayer.setState({ follow: on })}
          />
          <Check
            label="Highlight notes"
            title="Only outline the notes of the chord sounding, over whatever the fretboard shows"
            checked={highlight}
            onChange={(on) => usePlayer.setState({ highlight: on })}
          />
        </div>

        <button
          type="button"
          className="btn btn--ghost btn--sm player__more"
          aria-expanded={more}
          onClick={() => onMore(!more)}
        >
          {more ? 'Less' : 'More'}
        </button>

        {(status === 'loading' || status === 'error') && (
          <span className="player__status" role="status">
            {status === 'loading'
              ? 'Loading the guitar…'
              : "Couldn't load the guitar. Check your connection and play again."}
          </span>
        )}
      </div>

      {more && (
        <div className="player__line player__line--more">
          <label className="field">
            <span>Show targets</span>
            <select value={lead} onChange={(e) => usePlayer.setState({ lead: Number(e.target.value) as Lead })}>
              {LEADS.map((beats) => (
                <option key={beats} value={beats}>
                  {beats} {beats === 1 ? 'beat' : 'beats'} before
                </option>
              ))}
            </select>
          </label>

          <div
            className="field"
            role="group"
            aria-label="Speed up as it loops"
            title={speed < 1 ? "Up to the song's tempo" : 'Choose a speed under 100% first: it climbs from there'}
          >
            <span>Speed up</span>
            <div className="player__pair">
              <select
                aria-label="By how much"
                disabled={speed >= 1}
                value={speedUp?.step ?? 0}
                onChange={(e) => {
                  const step = Number(e.target.value);
                  setSpeed({ speedUp: step ? { step, every: speedUp?.every ?? 2 } : null });
                }}
              >
                <option value={0}>Off</option>
                {SPEED_STEPS.map((s) => (
                  <option key={s} value={s}>
                    +{percent(s)}
                  </option>
                ))}
              </select>
              {speedUp && (
                <select
                  aria-label="How often"
                  disabled={speed >= 1}
                  value={speedUp.every}
                  onChange={(e) => setSpeed({ speedUp: { ...speedUp, every: Number(e.target.value) } })}
                >
                  {SPEED_ROUNDS.map((n) => (
                    <option key={n} value={n}>
                      {n === 1 ? 'every loop' : `every ${n} loops`}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          <label className="field">
            <span>Metronome</span>
            <select
              value={metronome}
              onChange={(e) => usePlayer.setState({ metronome: e.target.value as Metronome })}
            >
              {METRONOMES.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </label>

          <label className="field">
            <span>Guitar</span>
            <select value={guitar} onChange={(e) => setGuitar(e.target.value as GuitarId)}>
              {GUITARS.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </label>

          <Check
            label="Drums"
            title="Add a drum beat"
            checked={progression.drums === true}
            onChange={(on) => patch({ drums: on || undefined })}
          />
          <Check
            label="Swing"
            title="Play the eighths long-short, as in blues and jazz"
            checked={progression.swing === true}
            onChange={(on) => patch({ swing: on || undefined })}
          />

          <div className="player__volumes" role="group" aria-label="Volume">
            <span>Volume</span>
            {VOLUMES.map(({ part, label }) => (
              <label key={part} className="player__volume">
                <span>{label}</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(volumes[part] * 100)}
                  onChange={(e) => setVolume(part, Number(e.target.value) / 100)}
                />
              </label>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

interface CheckProps {
  label: ReactNode;
  title: string;
  checked: boolean;
  onChange: (on: boolean) => void;
}

function Check({ label, title, checked, onChange }: CheckProps) {
  return (
    <label className="field field--check" title={title}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}</span>
    </label>
  );
}

interface RangeFieldProps {
  label: string;
  hint: string;
  /** Every one there is, in order. */
  values: number[];
  from: number;
  to: number;
  /** In order whichever end was moved; null = everything. */
  onChange: (range: { from: number; to: number } | null) => void;
}

/** A stretch of frets or bars, both ends included. */
function RangeField({ label, hint, values, from, to, onChange }: RangeFieldProps) {
  const choose = (a: number, b: number) => {
    const range = { from: Math.min(a, b), to: Math.max(a, b) };
    onChange(range.from === values[0] && range.to === values[values.length - 1] ? null : range);
  };
  const options = values.map((value) => (
    <option key={value} value={value}>
      {value}
    </option>
  ));
  return (
    <div className="field" role="group" aria-label={hint} title={hint}>
      <span>{label}</span>
      <div className="player__pair">
        <select aria-label="From" value={from} onChange={(e) => choose(Number(e.target.value), to)}>
          {options}
        </select>
        –
        <select aria-label="To" value={to} onChange={(e) => choose(from, Number(e.target.value))}>
          {options}
        </select>
      </div>
    </div>
  );
}
