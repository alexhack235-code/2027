import { DIGIT_PARTICLE_COUNT, HALO_PARTICLE_COUNT } from './ParticleField.ts';

const DIGIT_SLOT_CAPACITY = 1820; // 8 digits * 1820 = 14,560
const COLON_SLOT_CAPACITY = 810;  // 3 colons * 810 = 2,430 (Total = 16,990 <= 17,000)

interface GlyphCacheEntry {
  /** Normalized centered points [x, y, z, ...] in [-0.5..0.5] glyph box */
  points: Float32Array;
  count: number;
}

/**
 * Rasterizes crisp digits and '2027' emblems onto an offscreen canvas once,
 * caching normalized 3D point clouds per glyph for sub-millisecond second ticks.
 */
export class TextTargetSampler {
  private readonly glyphCache = new Map<string, GlyphCacheEntry>();
  private monumentCache: GlyphCacheEntry | null = null;
  private finalSecondCache = new Map<number, GlyphCacheEntry>();
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;

  constructor() {
    this.canvas = document.createElement('canvas');
    const ctx = this.canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      throw new Error('[CHRONOS] Failed to create offscreen 2D context for TextTargetSampler.');
    }
    this.ctx = ctx;
  }

  /**
   * Builds initial glyph clouds synchronously for zero-block first paint, then
   * refreshes the glyph cache asynchronously if webfonts finish loading after boot.
   */
  warmupSync(onFontsReady?: () => void): void {
    this.buildAllCachedGlyphs();

    if ('fonts' in document && document.fonts.status !== 'loaded') {
      void document.fonts.ready.then(() => {
        this.glyphCache.clear();
        this.monumentCache = null;
        this.finalSecondCache.clear();
        this.buildAllCachedGlyphs();
        onFontsReady?.();
      });
    }
  }

  private buildAllCachedGlyphs(): void {
    const chars = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', ':'];
    for (const ch of chars) {
      this.getOrBuildGlyph(ch, ch === ':' ? COLON_SLOT_CAPACITY : DIGIT_SLOT_CAPACITY);
    }
    this.getOrBuildMonument();
  }

  private getOrBuildGlyph(char: string, targetCount: number): GlyphCacheEntry {
    const existing = this.glyphCache.get(char);
    if (existing) return existing;

    const w = char === ':' ? 96 : 160;
    const h = 220;
    this.canvas.width = w;
    this.canvas.height = h;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 176px 'JetBrains Mono', 'Space Grotesk', ui-monospace, monospace`;
    ctx.fillText(char, w / 2, h / 2 + 6);

    const entry = this.sampleCanvasToPoints(w, h, targetCount, 0.12);
    this.glyphCache.set(char, entry);
    return entry;
  }

  private getOrBuildMonument(): GlyphCacheEntry {
    if (this.monumentCache) return this.monumentCache;

    const w = 1280;
    const h = 440;
    this.canvas.width = w;
    this.canvas.height = h;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Monumental 2027 headline + Welcome To AGI Era subtitle
    ctx.font = `700 220px 'Space Grotesk', 'JetBrains Mono', system-ui, sans-serif`;
    ctx.fillText('2027', w / 2, h * 0.36);

    ctx.font = `700 68px 'Space Grotesk', 'JetBrains Mono', system-ui, sans-serif`;
    ctx.fillText('WELCOME TO AGI ERA', w / 2, h * 0.77);

    this.monumentCache = this.sampleCanvasToPoints(w, h, DIGIT_PARTICLE_COUNT, 0.22);
    return this.monumentCache;
  }

  private sampleCanvasToPoints(
    width: number,
    height: number,
    targetCount: number,
    zThickness: number,
  ): GlyphCacheEntry {
    const img = this.ctx.getImageData(0, 0, width, height).data;
    const rawCoords: number[] = [];

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const alpha = img[(y * width + x) * 4 + 3];
        if (alpha > 96) {
          rawCoords.push(x / width - 0.5, -(y / height - 0.5));
        }
      }
    }

    const available = rawCoords.length / 2;
    const points = new Float32Array(targetCount * 3);

    if (available === 0) {
      return { points, count: targetCount };
    }

    // Deterministic stratified sampling + mild jitter so strokes look crisp and volumetric
    const stride = available / targetCount;
    for (let i = 0; i < targetCount; i++) {
      const srcIdx = Math.floor((i * stride + ((i * 7919) % 13) * 0.03) % available) * 2;
      const jitterX = (Math.sin(i * 12.9898) * 0.5) * (1 / width);
      const jitterY = (Math.cos(i * 78.233) * 0.5) * (1 / height);
      const z = Math.sin(i * 45.164) * zThickness;

      const i3 = i * 3;
      points[i3] = rawCoords[srcIdx] + jitterX;
      points[i3 + 1] = rawCoords[srcIdx + 1] + jitterY;
      points[i3 + 2] = z;
    }

    return { points, count: targetCount };
  }

  /**
   * Writes countdown digit targets ("DD:HH:MM:SS") directly into `targets`
   * using fixed per-character slot ranges so unchanged digits never flicker.
   */
  applyCountdownTargets(
    formattedDigits: string,
    previousDigits: string,
    targets: Float32Array,
    energies: Float32Array,
    worldWidth: number,
    worldHeight: number,
  ): void {
    const tokens = formattedDigits.slice(0, 11).split('');
    const prevTokens = previousDigits.slice(0, 11).split('');
    const isPortrait = worldWidth / worldHeight < 1.15;

    let particleOffset = 0;

    if (!isPortrait) {
      // Single wide row: DD : HH : MM : SS
      const maxSpan = Math.min(worldWidth * 0.78, 10.6);
      const digitW = maxSpan / 9.8;
      const digitH = digitW * 1.42;
      const colonW = digitW * 0.55;

      let totalW = 0;
      for (const ch of tokens) {
        totalW += ch === ':' ? colonW : digitW;
      }

      let cursorX = -totalW / 2;
      for (let slot = 0; slot < tokens.length; slot++) {
        const ch = tokens[slot];
        const isColon = ch === ':';
        const slotW = isColon ? colonW : digitW;
        const centerX = cursorX + slotW / 2;
        cursorX += slotW;

        const capacity = isColon ? COLON_SLOT_CAPACITY : DIGIT_SLOT_CAPACITY;
        const changed = prevTokens[slot] !== ch;
        const entry = this.getOrBuildGlyph(ch, capacity);

        this.writeSlot(
          entry,
          targets,
          energies,
          particleOffset,
          capacity,
          centerX,
          0.12,
          slotW * 1.04,
          digitH,
          changed,
        );
        particleOffset += capacity;
      }
    } else {
      // Two stacked rows on mobile portrait: DD:HH over MM:SS
      const rowTokens = [tokens.slice(0, 5), tokens.slice(6, 11)];
      const prevRowTokens = [prevTokens.slice(0, 5), prevTokens.slice(6, 11)];
      const maxRowSpan = worldWidth * 0.84;
      const digitW = maxRowSpan / 4.8;
      const digitH = digitW * 1.4;
      const colonW = digitW * 0.55;
      const rowGap = digitH * 0.68;

      for (let r = 0; r < 2; r++) {
        const row = rowTokens[r];
        const prevRow = prevRowTokens[r];
        let totalW = 0;
        for (const ch of row) totalW += ch === ':' ? colonW : digitW;

        let cursorX = -totalW / 2;
        const centerY = r === 0 ? rowGap : -rowGap;

        for (let s = 0; s < row.length; s++) {
          const ch = row[s];
          const isColon = ch === ':';
          const slotW = isColon ? colonW : digitW;
          const centerX = cursorX + slotW / 2;
          cursorX += slotW;

          const capacity = isColon ? COLON_SLOT_CAPACITY : DIGIT_SLOT_CAPACITY;
          const changed = prevRow[s] !== ch;
          const entry = this.getOrBuildGlyph(ch, capacity);

          this.writeSlot(
            entry,
            targets,
            energies,
            particleOffset,
            capacity,
            centerX,
            centerY,
            slotW * 1.04,
            digitH,
            changed,
          );
          particleOffset += capacity;
        }
      }
    }

    // Tuck any remaining few padding particles in the digit budget quietly onto the center ring
    for (let i = particleOffset; i < DIGIT_PARTICLE_COUNT; i++) {
      const i3 = i * 3;
      const angle = (i / DIGIT_PARTICLE_COUNT) * Math.PI * 2;
      targets[i3] = Math.cos(angle) * 2.5;
      targets[i3 + 1] = Math.sin(angle) * 1.2;
      targets[i3 + 2] = -0.5;
    }
  }

  /**
   * Builds monumental center-stage single/double digit clouds for final 10 seconds (10 -> 01).
   */
  applyFinalSecondsTargets(
    secondsLeft: number,
    targets: Float32Array,
    energies: Float32Array,
    worldWidth: number,
    worldHeight: number,
  ): void {
    const clamped = Math.max(1, Math.min(10, Math.floor(secondsLeft)));
    let entry = this.finalSecondCache.get(clamped);
    if (!entry) {
      const label = String(clamped).padStart(2, '0');
      const w = 520;
      const h = 340;
      this.canvas.width = w;
      this.canvas.height = h;
      const ctx = this.ctx;
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `700 280px 'JetBrains Mono', 'Space Grotesk', monospace`;
      ctx.fillText(label, w / 2, h / 2 + 8);
      entry = this.sampleCanvasToPoints(w, h, DIGIT_PARTICLE_COUNT, 0.22);
      this.finalSecondCache.set(clamped, entry);
    }

    const isPortrait = worldWidth / worldHeight < 1.05;
    const spanW = isPortrait ? worldWidth * 0.72 : Math.min(worldWidth * 0.44, 5.4);
    const spanH = spanW * 0.68;

    this.writeSlot(
      entry,
      targets,
      energies,
      0,
      DIGIT_PARTICLE_COUNT,
      0,
      0.1,
      spanW,
      spanH,
      true,
    );
  }

  /**
   * Populates targets with the monumental "2027" + "WELCOME TO AGI ERA" sculpture.
   */
  applyYearMonumentTargets(
    targets: Float32Array,
    energies: Float32Array,
    worldWidth: number,
    worldHeight: number,
  ): void {
    const entry = this.getOrBuildMonument();
    const isPortrait = worldWidth / worldHeight < 1.05;
    const spanW = isPortrait ? worldWidth * 0.9 : Math.min(worldWidth * 0.84, 10.2);
    const spanH = isPortrait ? spanW * 0.42 : Math.min(worldHeight * 0.56, spanW * 0.36);

    this.writeSlot(
      entry,
      targets,
      energies,
      0,
      DIGIT_PARTICLE_COUNT,
      0,
      0.1,
      spanW,
      spanH,
      true,
    );
  }

  /**
   * Maps ambient halo particles onto subtle concentric elliptical rings + deep starfield.
   */
  applyOrbitalHaloTargets(
    targets: Float32Array,
    startIndex: number,
    haloCount: number = HALO_PARTICLE_COUNT,
    worldWidth: number,
    worldHeight: number,
  ): void {
    const baseRadiusX = Math.min(worldWidth * 0.44, 6.4);
    const baseRadiusY = Math.min(worldHeight * 0.36, 3.2);

    for (let k = 0; k < haloCount; k++) {
      const i3 = (startIndex + k) * 3;
      const ratio = k / haloCount;

      if (ratio < 0.55) {
        // Concentric orbital rings framing the countdown
        const ringIndex = k % 3;
        const ringScale = 0.72 + ringIndex * 0.2;
        const angle = (k / (haloCount * 0.55)) * Math.PI * 2 * (ringIndex + 1);
        const jitter = (Math.sin(k * 91.7) * 0.5) * 0.18;
        targets[i3] = Math.cos(angle) * (baseRadiusX * ringScale + jitter);
        targets[i3 + 1] = Math.sin(angle) * (baseRadiusY * ringScale + jitter) + 0.1;
        targets[i3 + 2] = Math.sin(angle * 2.0 + ringIndex) * 0.45 - 0.35;
      } else {
        // Deep-space surrounding dust
        const a = k * 2.3999632; // Golden-angle spiral distribution
        const r = 1.6 + Math.sqrt((ratio - 0.55) / 0.45) * Math.max(baseRadiusX, 5.8) * 1.15;
        targets[i3] = Math.cos(a) * r;
        targets[i3 + 1] = Math.sin(a) * r * 0.58;
        targets[i3 + 2] = (Math.sin(k * 17.13) - 0.2) * 2.8;
      }
    }
  }

  private writeSlot(
    entry: GlyphCacheEntry,
    targets: Float32Array,
    energies: Float32Array,
    particleOffset: number,
    capacity: number,
    centerX: number,
    centerY: number,
    scaleX: number,
    scaleY: number,
    pulseEnergy: boolean,
  ): void {
    const pts = entry.points;
    const count = Math.min(capacity, entry.count);

    for (let k = 0; k < count; k++) {
      const k3 = k * 3;
      const out3 = (particleOffset + k) * 3;
      targets[out3] = centerX + pts[k3] * scaleX;
      targets[out3 + 1] = centerY + pts[k3 + 1] * scaleY;
      targets[out3 + 2] = pts[k3 + 2];

      if (pulseEnergy) {
        energies[particleOffset + k] = Math.min(1.0, energies[particleOffset + k] + 0.42);
      }
    }
  }
}
