type AmbientPreset = 'acoustic' | 'rain' | 'piano' | 'night';

export class AmbientSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private timerId: number | null = null;
  private activeNodes: AudioNode[] = [];
  private currentVolume = 0.65;
  private isMuted = false;

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (!this.masterGain) {
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.isMuted ? 0 : this.currentVolume * 0.45;
      this.masterGain.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  public setVolume(volume: number, muted: boolean): void {
    this.currentVolume = Math.min(Math.max(volume, 0), 1);
    this.isMuted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.isMuted ? 0 : this.currentVolume * 0.45,
        this.ctx.currentTime,
        0.08,
      );
    }
  }

  public start(preset: AmbientPreset): void {
    this.stop();
    const ctx = this.ensureContext();
    if (!this.masterGain) return;

    if (preset === 'rain') {
      this.startRain(ctx, this.masterGain);
      return;
    }

    const chordSets: Record<Exclude<AmbientPreset, 'rain'>, number[][]> = {
      acoustic: [
        [220, 277.18, 329.63, 440],
        [196, 246.94, 293.66, 392],
        [174.61, 220, 261.63, 349.23],
        [164.81, 220, 246.94, 329.63],
      ],
      piano: [
        [261.63, 329.63, 392, 493.88],
        [220, 261.63, 329.63, 440],
        [174.61, 220, 261.63, 349.23],
        [196, 246.94, 293.66, 392],
      ],
      night: [
        [146.83, 220, 293.66, 349.23],
        [130.81, 196, 261.63, 329.63],
        [116.54, 174.61, 233.08, 293.66],
        [130.81, 196, 246.94, 293.66],
      ],
    };

    const chords = chordSets[preset];
    let step = 0;

    const triggerChord = () => {
      if (!this.ctx || !this.masterGain) return;
      const now = this.ctx.currentTime;
      const notes = chords[step % chords.length];
      step += 1;

      notes.forEach((freq, idx) => {
        if (!this.ctx || !this.masterGain) return;
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const env = this.ctx.createGain();

        osc.type = preset === 'piano' ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.14);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(preset === 'night' ? 680 : 1200, now);

        const startAt = now + idx * 0.14;
        env.gain.setValueAtTime(0.0001, startAt);
        env.gain.linearRampToValueAtTime(0.14 / notes.length, startAt + 0.45);
        env.gain.exponentialRampToValueAtTime(0.0001, startAt + 4.4);

        osc.connect(filter);
        filter.connect(env);
        env.connect(this.masterGain);

        osc.start(startAt);
        osc.stop(startAt + 4.5);
        this.activeNodes.push(osc, filter, env);
      });
    };

    triggerChord();
    this.timerId = window.setInterval(triggerChord, 4200);
  }

  private startRain(ctx: AudioContext, destination: AudioNode): void {
    const bufferSize = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i += 1) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.03 * white) / 1.03;
      lastOut = data[i];
      data[i] *= 2.4;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const bandpass = ctx.createBiquadFilter();
    bandpass.type = 'lowpass';
    bandpass.frequency.value = 900;

    const gain = ctx.createGain();
    gain.gain.value = 0.45;

    noise.connect(bandpass);
    bandpass.connect(gain);
    gain.connect(destination);
    noise.start();
    this.activeNodes.push(noise, bandpass, gain);
  }

  public stop(): void {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    this.activeNodes.forEach((node) => {
      try {
        if ('stop' in node && typeof (node as OscillatorNode).stop === 'function') {
          (node as OscillatorNode).stop();
        }
        node.disconnect();
      } catch {
        // ignore already stopped nodes
      }
    });
    this.activeNodes = [];
  }
}
