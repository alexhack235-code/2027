/**
 * Optional, muted-by-default procedural Web Audio synthesizer.
 * Generates a subtle warm harmonic pad whose filter & fifth shimmer swell
 * organically during particle convergence ("all come together").
 */
export class AmbientSynth {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private shimmerGain: GainNode | null = null;
  private enabled = false;

  isEnabled(): boolean {
    return this.enabled;
  }

  async enable(): Promise<void> {
    if (this.enabled) return;

    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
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

      // C2 fundamental sine
      const oscRoot = ctx.createOscillator();
      oscRoot.type = 'sine';
      oscRoot.frequency.value = 65.41;
      const rootGain = ctx.createGain();
      rootGain.gain.value = 0.55;
      oscRoot.connect(rootGain).connect(filter);

      // G2 warm fifth triangle
      const oscFifth = ctx.createOscillator();
      oscFifth.type = 'triangle';
      oscFifth.frequency.value = 98.0;
      const fifthGain = ctx.createGain();
      fifthGain.gain.value = 0.25;
      oscFifth.connect(fifthGain).connect(filter);

      // D4 crystalline convergence shimmer sine
      const oscShimmer = ctx.createOscillator();
      oscShimmer.type = 'sine';
      oscShimmer.frequency.value = 293.66;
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
    this.filter.frequency.setTargetAtTime(220 + energy * 720, now, 0.14);
    this.shimmerGain.gain.setTargetAtTime(0.025 + energy * 0.12, now, 0.14);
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
