/**
 * The backing track's drums, made on the spot like the metronome's click: a kick is a
 * falling tone and the rest is mostly noise, so they need no recordings.
 */

import type { Drum } from './backing';

const noises = new WeakMap<BaseAudioContext, AudioBuffer>();

/** Half a second of white noise, made once. */
function noise(ctx: BaseAudioContext): AudioBuffer {
  let buffer = noises.get(ctx);
  if (!buffer) {
    buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate / 2), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noises.set(ctx, buffer);
  }
  return buffer;
}

/** Hit a drum at a moment of the audio clock. `force` is 0..1. */
export function hitDrum(ctx: BaseAudioContext, into: AudioNode, drum: Drum, force: number, at: number): void {
  /** A sound that starts at `peak` and dies away; `fade` is how fast, in seconds. */
  const strike = (source: AudioScheduledSourceNode, peak: number, fade: number, filter?: BiquadFilterNode) => {
    const gain = new GainNode(ctx, { gain: 0 });
    gain.gain.setValueAtTime(peak * force, at);
    gain.gain.setTargetAtTime(0, at + 0.003, fade);
    (filter ? source.connect(filter) : source).connect(gain).connect(into);
    source.start(at);
    source.stop(at + fade * 8);
    source.onended = () => gain.disconnect();
  };
  const hiss = () => new AudioBufferSourceNode(ctx, { buffer: noise(ctx) });

  switch (drum) {
    case 'kick': {
      const body = new OscillatorNode(ctx, { type: 'sine', frequency: 150 });
      body.frequency.setValueAtTime(150, at);
      body.frequency.exponentialRampToValueAtTime(48, at + 0.09);
      strike(body, 0.95, 0.085);
      // The beater: without it, small speakers hardly let the kick through.
      strike(hiss(), 0.25, 0.006, new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 3200 }));
      break;
    }
    case 'snare':
      strike(new OscillatorNode(ctx, { type: 'triangle', frequency: 190 }), 0.35, 0.035);
      strike(hiss(), 0.4, 0.05, new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 3400, Q: 0.5 }));
      break;
    case 'hat':
      strike(hiss(), 0.16, 0.014, new BiquadFilterNode(ctx, { type: 'highpass', frequency: 7500 }));
      break;
  }
}
