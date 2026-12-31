/**
 * Optional, muted-by-default procedural Web Audio synthesizer.
 * Generates a warm harmonic pad plus final-10s tick chimes, sweep shimmers,
 * and a midnight Cmaj9 fanfare on 2027 // WELCOME TO AGI ERA ignition.
 */
export class AmbientSynth {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private shimmerGain: GainNode | null = null;
  private enabled = false;
  private lastWhooshMs = 0;

  isEnabled(): boolean {
    return this.enabled;
  }

  async enable(): Promise<void> {
    if (this.enabled) return;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) {
        throw new Error('Web Audio API is unavailable in this browser.');
      }

      const ctx = new AudioCtx();
      const master = ctx.createGain();
      master.gain.value = 0.0001;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 240;
      filter.Q.value = 0.85;

      const oscRoot = ctx.createOscillator();
      oscRoot.type = 'sine';
      oscRoot.frequency.value = 65.41; // C2
      const rootGain = ctx.createGain();
      rootGain.gain.value = 0.55;
      oscRoot.connect(rootGain).connect(filter);

      const oscFifth = ctx.createOscillator();
      oscFifth.type = 'triangle';
      oscFifth.frequency.value = 98.0; // G2
      const fifthGain = ctx.createGain();
      fifthGain.gain.value = 0.25;
      oscFifth.connect(fifthGain).connect(filter);

      const oscShimmer = ctx.createOscillator();
      oscShimmer.type = 'sine';
      oscShimmer.frequency.value = 293.66; // D4
      const shimmerGain = ctx.createGain();
      shimmerGain.gain.value = 0.03;
      oscShimmer.connect(shimmerGain).connect(filter);

      filter.connect(master).connect(ctx.destination);

      oscRoot.start();
      oscFifth.start();
      oscShimmer.start();

      this.ctx = ctx;
      this.masterGain = master;
      this.filter = filter;
      this.shimmerGain = shimmerGain;
    }

    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }

    const now = this.ctx.currentTime;
    this.masterGain?.gain.cancelScheduledValues(now);
    this.masterGain?.gain.setTargetAtTime(0.042, now, 0.35);
    this.enabled = true;
  }

  update(convergence: number, ignition: number): void {
    if (!this.enabled || !this.ctx || !this.filter || !this.shimmerGain) return;
    const now = this.ctx.currentTime;
    const energy = Math.min(1, convergence * 0.75 + ignition * 0.45);
    this.filter.frequency.setTargetAtTime(220 + energy * 760, now, 0.14);
    this.shimmerGain.gain.setTargetAtTime(0.025 + energy * 0.13, now, 0.14);
  }

  playTickPulse(secondsLeft: number): void {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    const clamped = Math.max(0, Math.min(60, secondsLeft));
    if (clamped <= 10) {
      // Final 10 seconds: climbing crystalline chimes from C5 (523Hz) -> G5 (784Hz)
      const step = 10 - clamped;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25 + step * 26.0, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.055, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);
    } else {
      // 60s -> 11s: subtle futuristic chronometer heartbeat tick
      const progress = (60 - clamped) / 50;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(310 + progress * 140, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.016 + progress * 0.016, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    }

    osc.connect(gain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  playSweepWhoosh(intensity = 0.7): void {
    if (!this.enabled || !this.ctx) return;
    const nowMs = performance.now();
    if (nowMs - this.lastWhooshMs < 460) return;
    this.lastWhooshMs = nowMs;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(480, now + 0.22);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.022 * Math.min(1, intensity), now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);

    osc.connect(gain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  playMidnightFanfare(): void {
    if (!this.enabled || !this.ctx) return;
    const notes = [261.63, 329.63, 392.0, 493.88, 587.33]; // Cmaj9 crystalline arpeggio
    const baseNow = this.ctx.currentTime;

    notes.forEach((freq, idx) => {
      if (!this.ctx) return;
      const t = baseNow + idx * 0.09;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.05, t + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 2.4);

      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 2.5);
    });
  }

  disable(): void {
    if (!this.enabled || !this.ctx || !this.masterGain) {
      this.enabled = false;
      return;
    }
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(0.0001, now, 0.18);
    this.enabled = false;
    window.setTimeout(() => {
      if (!this.enabled && this.ctx && this.ctx.state === 'running') {
        void this.ctx.suspend();
      }
    }, 350);
  }

  dispose(): void {
    this.enabled = false;
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
      this.masterGain = null;
      this.filter = null;
      this.shimmerGain = null;
    }
  }
}
