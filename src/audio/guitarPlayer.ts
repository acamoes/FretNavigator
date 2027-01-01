/**
 * Plays the recorded guitars through Web Audio, the way a guitar sounds: a string
 * rings on after it is plucked, a new note on it cuts the old one, and different
 * strings ring together. There is one guitar for the whole app, plus the one playing
 * the backing track (`openBacking`): its strings are its own, so they don't cut yours.
 *
 * Nothing is created or downloaded until audio mode is first used.
 */
import type { Drum, Volumes } from './backing';
import { hitDrum } from './drums';
import { GuitarId, GUITARS, sampleFor } from './guitars';

const URLS = import.meta.glob<string>('./samples/*/*.mp3', { eager: true, query: '?url', import: 'default' });

interface Recording {
  buffer: AudioBuffer;
  /** Seconds to skip: some browsers keep the silence MP3 puts in front. */
  from: number;
}

interface Voice {
  source: AudioBufferSourceNode;
  gain: GainNode;
}

/** The note ringing on each string of a guitar. */
type Strings = Map<number, Voice>;

let rig: { ctx: AudioContext; input: GainNode } | null = null;
const banks = new Map<GuitarId, Map<number, Recording>>();
const loading = new Map<GuitarId, Promise<void>>();
const ringing: Strings = new Map();
let users = 0;
let suspending: ReturnType<typeof setTimeout> | undefined;

/** input → dry + a small room → limiter → speakers. */
function getRig() {
  if (rig) return rig;
  // iPhones otherwise mute Web Audio along with the ringer.
  const session = (navigator as { audioSession?: { type: string } }).audioSession;
  if (session) session.type = 'playback';

  const ctx = new AudioContext({ latencyHint: 'interactive' });
  const input = new GainNode(ctx, { gain: 1.3 });
  const room = new ConvolverNode(ctx, { buffer: roomResponse(ctx) });
  const limiter = new DynamicsCompressorNode(ctx, { threshold: -12, ratio: 10, attack: 0.002, release: 0.18 });
  input.connect(limiter);
  input.connect(room).connect(new GainNode(ctx, { gain: 0.32 })).connect(limiter);
  // The limiter adds make-up gain: without this trim, a six-string chord clips.
  limiter.connect(new GainNode(ctx, { gain: 0.62 })).connect(ctx.destination);
  rig = { ctx, input };
  return rig;
}

/** Decaying noise that darkens as it fades: a small, soft room. */
function roomResponse(ctx: AudioContext): AudioBuffer {
  const buffer = ctx.createBuffer(2, Math.floor(1.3 * ctx.sampleRate), ctx.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    let smooth = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / ctx.sampleRate;
      smooth += (0.55 - 0.4 * Math.min(1, t)) * (Math.random() * 2 - 1 - smooth);
      data[i] = t < 0.008 ? 0 : smooth * Math.exp(-t * 5.2);
    }
  }
  return buffer;
}

/** Browsers only start sound from a click or key press: call this in its handler. */
export function wakeAudio(): void {
  const { ctx } = getRig();
  if (ctx.state !== 'running') void ctx.resume().catch(() => {});
}

/** Keeps the audio device on until the returned function is called by every user. */
export function holdAudioDevice(): () => void {
  users++;
  wakeAudio();
  return () => {
    users--;
    if (users === 0) dampAll();
    // Once the room has gone quiet too: suspending freezes whatever is left of the
    // sound, and it would come out when audio is next turned on.
    clearTimeout(suspending);
    suspending = setTimeout(() => {
      if (users === 0) void rig?.ctx.suspend().catch(() => {});
    }, 1800);
  };
}

/** Download and decode a guitar, once. A failed load can be tried again. */
export function loadGuitar(id: GuitarId): Promise<void> {
  const started = loading.get(id);
  if (started) return started;
  const { ctx } = getRig();
  const { samples } = GUITARS.find((g) => g.id === id)!;
  const load = Promise.all(
    samples.map(async ([midi]): Promise<[number, Recording]> => {
      const response = await fetch(URLS[`./samples/${id}/${midi}.mp3`]);
      if (!response.ok) throw new Error(`Sound ${id}/${midi}: HTTP ${response.status}`);
      const buffer = await ctx.decodeAudioData(await response.arrayBuffer());
      const start = buffer.getChannelData(0).findIndex((v) => Math.abs(v) >= 0.012);
      return [midi, { buffer, from: Math.max(0, start / buffer.sampleRate - 0.002) }];
    }),
  ).then((recordings) => void banks.set(id, new Map(recordings)));
  loading.set(id, load);
  load.catch(() => loading.delete(id));
  return load;
}

/**
 * Pluck a string. `force` is 0..1; `delay` in seconds. Returns whether it sounds
 * (not while the guitar is still loading).
 */
export function pluck(id: GuitarId, stringIndex: number, midi: number, force: number, delay = 0): boolean {
  if (!banks.has(id)) return false;
  wakeAudio();
  const { ctx, input } = getRig();
  sound(ringing, input, id, { stringIndex, midi, force, at: ctx.currentTime + delay });
  return true;
}

interface Note {
  stringIndex: number;
  midi: number;
  /** 0..1 */
  force: number;
  /** When, on the audio clock. */
  at: number;
  /** Struck with the strings damped: a percussive hit, hardly any pitch. */
  muted?: boolean;
}

/** Sound a note of a loaded guitar, cutting the one before it on the same string. */
function sound(strings: Strings, into: AudioNode, id: GuitarId, { stringIndex, midi, force, at, muted }: Note): void {
  const bank = banks.get(id);
  if (!bank) return;
  const { ctx } = getRig();
  damp(strings, stringIndex, at);

  const { midi: recorded, rate } = sampleFor(id, midi);
  const { buffer, from } = bank.get(recorded)!;
  // No two plucks are quite alike: vary tuning (±2 cents), tone and loudness a hair.
  const vary = Math.random();
  const source = new AudioBufferSourceNode(ctx, { buffer, playbackRate: rate * 2 ** ((vary - 0.5) / 300) });
  // A softer pluck is also a duller one.
  const frequency = muted ? 1800 : 2500 + force * 11000 + vary * 1500;
  const tone = new BiquadFilterNode(ctx, { type: 'lowpass', Q: 0.3, frequency });
  const gain = new GainNode(ctx, { gain: force * (0.94 + vary * 0.1) });
  source.connect(tone).connect(gain).connect(into);
  source.start(at, from);

  const voice = { source, gain };
  strings.set(stringIndex, voice);
  source.onended = () => {
    gain.disconnect();
    if (strings.get(stringIndex) === voice) strings.delete(stringIndex);
  };
  if (muted) damp(strings, stringIndex, at + 0.012);
}

function damp(strings: Strings, stringIndex: number, at: number, fade = 0.018): void {
  const voice = strings.get(stringIndex);
  if (!voice) return;
  voice.gain.gain.setTargetAtTime(0, at, fade); // a quick fade: a hard stop clicks
  voice.source.stop(at + fade * 9);
  strings.delete(stringIndex);
}

/** Lay a hand across the strings. */
export function dampAll(): void {
  if (!rig) return;
  for (const stringIndex of [...ringing.keys()]) damp(ringing, stringIndex, rig.ctx.currentTime, 0.04);
}

/** The guitar, metronome and drums of a backing track, played ahead of time on the audio clock. */
export interface Backing {
  /** The audio clock, in seconds: what notes are scheduled on. */
  now: () => number;
  /** The moment coming out of the speakers, a little behind `now` (more on Bluetooth). */
  heard: () => number;
  play: (id: GuitarId, note: Note) => void;
  /** Stop every string at a moment. */
  dampAt: (at: number) => void;
  click: (at: number, strong: boolean) => void;
  drum: (drum: Drum, force: number, at: number) => void;
  /** How loud each part is from now on. */
  setVolumes: (volumes: Volumes) => void;
  /** Silence it, whatever is still scheduled included. */
  close: () => void;
}

export function openBacking(volumes: Volumes): Backing {
  const { ctx, input } = getRig();
  const level = new GainNode(ctx);
  level.connect(input);
  const part = (gain: number) => {
    const node = new GainNode(ctx, { gain });
    node.connect(level);
    return node;
  };
  const parts = { guitar: part(volumes.guitar), metronome: part(volumes.metronome), drums: part(volumes.drums) };
  const strings: Strings = new Map();
  return {
    now: () => ctx.currentTime,
    heard: () => ctx.currentTime - (ctx.outputLatency || 0),
    play: (id, note) => sound(strings, parts.guitar, id, note),
    dampAt: (at) => {
      for (const stringIndex of [...strings.keys()]) damp(strings, stringIndex, at, 0.03);
    },
    click: (at, strong) => {
      const tick = new OscillatorNode(ctx, { type: 'triangle', frequency: strong ? 1760 : 1175 });
      const gain = new GainNode(ctx, { gain: 0 });
      gain.gain.setValueAtTime(strong ? 0.5 : 0.3, at);
      gain.gain.setTargetAtTime(0, at + 0.004, 0.012);
      tick.connect(gain).connect(parts.metronome);
      tick.start(at);
      tick.stop(at + 0.12);
      tick.onended = () => gain.disconnect();
    },
    drum: (drum, force, at) => hitDrum(ctx, parts.drums, drum, force, at),
    setVolumes: (next) => {
      for (const name of Object.keys(parts) as (keyof Volumes)[]) {
        if (next[name] === volumes[name]) continue;
        parts[name].gain.setTargetAtTime(next[name], ctx.currentTime, 0.02); // a jump would click
      }
      volumes = next;
    },
    close: () => {
      level.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
      setTimeout(() => level.disconnect(), 400);
    },
  };
}
