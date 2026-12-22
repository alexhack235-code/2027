import type { HandForceState } from '../vision/GestureClassifier.ts';
import {
  type AtmosphereTheme,
  type SpatialPersona,
  type UserProfile,
  UserProfileStore,
  sanitizePlainText,
} from './UserProfileStore.ts';

export interface AdaptivePreset {
  persona: SpatialPersona;
  personaLabel: string;
  baseStiffness: number;
  curlAmplitude: number;
  goldTintBias: number;
  themeMode: number;
  greetingLine: string;
}

const PERSONA_LABELS: Record<SpatialPersona, string> = {
  BALANCED_OBSERVATORY: 'BALANCED OBSERVATORY',
  HARMONIC_CRYSTAL: 'HARMONIC CRYSTAL',
  FLUID_VORTEX: 'FLUID VORTEX',
  KINETIC_RIBBON: 'KINETIC RIBBON',
};

const PERSONA_PHYSICS: Record<
  SpatialPersona,
  { baseStiffness: number; curlAmplitude: number; goldBias: number }
> = {
  BALANCED_OBSERVATORY: { baseStiffness: 7.5, curlAmplitude: 0.55, goldBias: 0.25 },
  HARMONIC_CRYSTAL: { baseStiffness: 9.8, curlAmplitude: 0.34, goldBias: 0.58 },
  FLUID_VORTEX: { baseStiffness: 6.2, curlAmplitude: 0.92, goldBias: 0.18 },
  KINETIC_RIBBON: { baseStiffness: 7.8, curlAmplitude: 0.68, goldBias: 0.36 },
};

const THEME_MODES: Record<AtmosphereTheme, { themeMode: number; goldBoost: number }> = {
  CYAN_OBSIDIAN: { themeMode: 0.0, goldBoost: 0.0 },
  CHAMPAGNE_GOLD: { themeMode: 0.25, goldBoost: 0.45 },
  DEEP_COBALT: { themeMode: 1.0, goldBoost: -0.08 },
};

/**
 * Lightweight on-device EMA behavioral preference algorithm.
 * Learns gesture affinities and atmospheric preferences without server telemetry.
 */
export class PreferenceLearner {
  private readonly store = new UserProfileStore();
  private profile: UserProfile;
  private isReturningUser: boolean;

  private dwellRepel = 0;
  private dwellConverge = 0;
  private dwellTrace = 0;
  private dwellTwoHand = 0;
  private dwellAccumSec = 0;

  constructor() {
    const loaded = this.store.load();
    this.profile = loaded.profile;
    this.isReturningUser = loaded.isReturningUser;
  }

  getProfile(): Readonly<UserProfile> {
    return this.profile;
  }

  hasReturningGreeting(): boolean {
    return this.isReturningUser && this.profile.visitCount > 1 && this.profile.callsign.length > 0;
  }

  /**
   * Accumulates active gesture dwell time in memory and updates EMA weights every ~3s.
   * Returns true when computedPersona changes so listeners can refresh HUD badges.
   */
  recordInteraction(force: HandForceState, dt: number): boolean {
    if (!force.active || force.gesture === 'NONE') return false;

    const safeDt = Math.min(dt, 0.05);
    this.dwellAccumSec += safeDt;

    switch (force.gesture) {
      case 'OPEN_PALM':
        this.dwellRepel += safeDt;
        break;
      case 'PINCH_CONVERGE':
      case 'FIST_CONVERGE':
        this.dwellConverge += safeDt;
        break;
      case 'INDEX_TRACE':
        this.dwellTrace += safeDt;
        break;
      case 'TWO_HAND_SPREAD':
        this.dwellTwoHand += safeDt;
        break;
    }

    if (this.dwellAccumSec < 3.0) {
      return false;
    }

    const total = Math.max(0.001, this.dwellAccumSec);
    const alpha = 0.08;
    const aff = this.profile.gestureAffinity;

    aff.repel = aff.repel * (1 - alpha) + (this.dwellRepel / total) * alpha;
    aff.converge = aff.converge * (1 - alpha) + (this.dwellConverge / total) * alpha;
    aff.trace = aff.trace * (1 - alpha) + (this.dwellTrace / total) * alpha;
    aff.twoHand = aff.twoHand * (1 - alpha) + (this.dwellTwoHand / total) * alpha;

    // Re-normalize weights so affinity scores stay interpretable
    const sum = aff.repel + aff.converge + aff.trace + aff.twoHand;
    if (sum > 0.001) {
      aff.repel /= sum;
      aff.converge /= sum;
      aff.trace /= sum;
      aff.twoHand /= sum;
    }

    this.dwellRepel = 0;
    this.dwellConverge = 0;
    this.dwellTrace = 0;
    this.dwellTwoHand = 0;
    this.dwellAccumSec = 0;

    const prevPersona = this.profile.computedPersona;
    this.profile.computedPersona = this.derivePersona(aff);
    this.store.scheduleSave(this.profile);

    return prevPersona !== this.profile.computedPersona;
  }

  private derivePersona(aff: UserProfile['gestureAffinity']): SpatialPersona {
    if (aff.converge > 0.38 && aff.converge >= aff.repel && aff.converge >= aff.trace) {
      return 'HARMONIC_CRYSTAL';
    }
    if (aff.repel > 0.38 && aff.repel >= aff.trace) {
      return 'FLUID_VORTEX';
    }
    if (aff.trace > 0.36) {
      return 'KINETIC_RIBBON';
    }
    return 'BALANCED_OBSERVATORY';
  }

  getActivePersona(): SpatialPersona {
    return this.profile.manualPersonaOverride ?? this.profile.computedPersona;
  }

  getAdaptivePreset(): AdaptivePreset {
    const persona = this.getActivePersona();
    const personaLabel = PERSONA_LABELS[persona];
    const physics = PERSONA_PHYSICS[persona];
    const theme = THEME_MODES[this.profile.preferredTheme];

    const callsign = this.profile.callsign;
    const greetingLine = callsign
      ? this.profile.visitCount > 1
        ? `WELCOME BACK, ${callsign.toUpperCase()} · ${personaLabel}`
        : `${callsign.toUpperCase()} · ${personaLabel}`
      : `PERSONALIZE · ${personaLabel}`;

    return {
      persona,
      personaLabel,
      baseStiffness: physics.baseStiffness,
      curlAmplitude: physics.curlAmplitude,
      goldTintBias: Math.max(0, Math.min(1, physics.goldBias + theme.goldBoost)),
      themeMode: theme.themeMode,
      greetingLine,
    };
  }

  setCallsign(name: string): void {
    this.profile.callsign = sanitizePlainText(name, 24);
    this.store.scheduleSave(this.profile);
  }

  setIntention(intention: string): void {
    this.profile.intention2027 = sanitizePlainText(intention, 80);
    this.store.scheduleSave(this.profile);
  }

  setTheme(theme: AtmosphereTheme): void {
    this.profile.preferredTheme = theme;
    this.store.scheduleSave(this.profile);
  }

  setTimeZonePreference(zone: string): void {
    this.profile.preferredTimeZone = zone;
    this.store.scheduleSave(this.profile);
  }

  setAudioPreference(enabled: boolean): void {
    this.profile.prefersAudio = enabled;
    this.store.scheduleSave(this.profile);
  }

  setPersonaOverride(persona: SpatialPersona | null): void {
    this.profile.manualPersonaOverride = persona;
    this.store.scheduleSave(this.profile);
  }

  forgetProfile(): void {
    this.dwellRepel = 0;
    this.dwellConverge = 0;
    this.dwellTrace = 0;
    this.dwellTwoHand = 0;
    this.dwellAccumSec = 0;
    this.isReturningUser = false;
    this.profile = this.store.reset();
  }

  flush(): void {
    this.store.flush();
  }
}
