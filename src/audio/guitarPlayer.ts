/**
 * Plays the recorded guitars through Web Audio, the way a guitar sounds: a string
 * rings on after it is plucked, a new note on it cuts the old one, and different
 * strings ring together. There is one guitar for the whole app.
 *
 * Nothing is created or downloaded until audio mode is first used.
 */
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

let rig: { ctx: AudioContext; input: GainNode } | null = null;
const banks = new Map<GuitarId, Map<number, Recording>>();
const loading = new Map<GuitarId, Promise<void>>();
/** The note ringing on each string. */
const ringing = new Map<number, Voice>();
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
    dampAll();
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
  const bank = banks.get(id);
  if (!bank) return false;
  wakeAudio();
  const { ctx, input } = getRig();
  const at = ctx.currentTime + delay;
  damp(stringIndex, at);

  const { midi: recorded, rate } = sampleFor(id, midi);
  const { buffer, from } = bank.get(recorded)!;
  // No two plucks are quite alike: vary tuning (±2 cents), tone and loudness a hair.
  const vary = Math.random();
  const source = new AudioBufferSourceNode(ctx, { buffer, playbackRate: rate * 2 ** ((vary - 0.5) / 300) });
  // A softer pluck is also a duller one.
  const tone = new BiquadFilterNode(ctx, { type: 'lowpass', Q: 0.3, frequency: 2500 + force * 11000 + vary * 1500 });
  const gain = new GainNode(ctx, { gain: force * (0.94 + vary * 0.1) });
  source.connect(tone).connect(gain).connect(input);
  source.start(at, from);

  const voice = { source, gain };
  ringing.set(stringIndex, voice);
  source.onended = () => {
    gain.disconnect();
    if (ringing.get(stringIndex) === voice) ringing.delete(stringIndex);
  };
  return true;
}

function damp(stringIndex: number, at: number, fade = 0.018): void {
  const voice = ringing.get(stringIndex);
  if (!voice) return;
  voice.gain.gain.setTargetAtTime(0, at, fade); // a quick fade: a hard stop clicks
  voice.source.stop(at + fade * 9);
  ringing.delete(stringIndex);
}

/** Lay a hand across the strings. */
export function dampAll(): void {
  if (!rig) return;
  for (const stringIndex of [...ringing.keys()]) damp(stringIndex, rig.ctx.currentTime, 0.04);
}
