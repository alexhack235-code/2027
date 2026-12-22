export type SpatialPersona =
  | 'BALANCED_OBSERVATORY'
  | 'HARMONIC_CRYSTAL'
  | 'FLUID_VORTEX'
  | 'KINETIC_RIBBON';

export type AtmosphereTheme = 'CYAN_OBSIDIAN' | 'CHAMPAGNE_GOLD' | 'DEEP_COBALT';

export interface GestureAffinity {
  repel: number;
  converge: number;
  trace: number;
  twoHand: number;
}

export interface UserProfile {
  version: 1;
  callsign: string;
  intention2027: string;
  visitCount: number;
  lastVisitIso: string;
  preferredTimeZone: string | null;
  preferredTheme: AtmosphereTheme;
  prefersAudio: boolean;
  prefersHandTracking: boolean;
  manualPersonaOverride: SpatialPersona | null;
  gestureAffinity: GestureAffinity;
  computedPersona: SpatialPersona;
}

const STORAGE_KEY = 'chronos_2027_profile_v1';

const VALID_THEMES: readonly AtmosphereTheme[] = [
  'CYAN_OBSIDIAN',
  'CHAMPAGNE_GOLD',
  'DEEP_COBALT',
];

const VALID_PERSONAS: readonly SpatialPersona[] = [
  'BALANCED_OBSERVATORY',
  'HARMONIC_CRYSTAL',
  'FLUID_VORTEX',
  'KINETIC_RIBBON',
];

export function sanitizePlainText(input: unknown, maxLength: number): string {
  if (typeof input !== 'string') return '';
  return input.replace(/[\u0000-\u001F\u007F<>]/g, '').trim().slice(0, maxLength);
}

function clampUnit(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(1, value));
}

export function createDefaultProfile(): UserProfile {
  return {
    version: 1,
    callsign: '',
    intention2027: '',
    visitCount: 1,
    lastVisitIso: new Date().toISOString(),
    preferredTimeZone: null,
    preferredTheme: 'CYAN_OBSIDIAN',
    prefersAudio: false,
    prefersHandTracking: false,
    manualPersonaOverride: null,
    gestureAffinity: {
      repel: 0.25,
      converge: 0.25,
      trace: 0.25,
      twoHand: 0.25,
    },
    computedPersona: 'BALANCED_OBSERVATORY',
  };
}

/**
 * Safe on-device persistence store for user callsign, 2027 intention, and learned affinity weights.
 */
export class UserProfileStore {
  private saveTimer: number | null = null;
  private pendingProfile: UserProfile | null = null;

  load(): { profile: UserProfile; isReturningUser: boolean } {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const fresh = createDefaultProfile();
        this.writeImmediate(fresh);
        return { profile: fresh, isReturningUser: false };
      }

      const parsed = JSON.parse(raw) as Partial<UserProfile>;
      if (!parsed || parsed.version !== 1) {
        const fresh = createDefaultProfile();
        this.writeImmediate(fresh);
        return { profile: fresh, isReturningUser: false };
      }

      const theme = VALID_THEMES.includes(parsed.preferredTheme as AtmosphereTheme)
        ? (parsed.preferredTheme as AtmosphereTheme)
        : 'CYAN_OBSIDIAN';

      const persona = VALID_PERSONAS.includes(parsed.computedPersona as SpatialPersona)
        ? (parsed.computedPersona as SpatialPersona)
        : 'BALANCED_OBSERVATORY';

      const override =
        parsed.manualPersonaOverride &&
        VALID_PERSONAS.includes(parsed.manualPersonaOverride as SpatialPersona)
          ? (parsed.manualPersonaOverride as SpatialPersona)
          : null;

      const affinity = parsed.gestureAffinity ?? ({} as Partial<GestureAffinity>);

      const profile: UserProfile = {
        version: 1,
        callsign: sanitizePlainText(parsed.callsign, 24),
        intention2027: sanitizePlainText(parsed.intention2027, 80),
        visitCount:
          typeof parsed.visitCount === 'number' && parsed.visitCount >= 1
            ? Math.floor(parsed.visitCount) + 1
            : 2,
        lastVisitIso: new Date().toISOString(),
        preferredTimeZone:
          typeof parsed.preferredTimeZone === 'string' && parsed.preferredTimeZone.length <= 64
            ? parsed.preferredTimeZone
            : null,
        preferredTheme: theme,
        prefersAudio: Boolean(parsed.prefersAudio),
        prefersHandTracking: Boolean(parsed.prefersHandTracking),
        manualPersonaOverride: override,
        gestureAffinity: {
          repel: clampUnit(affinity.repel, 0.25),
          converge: clampUnit(affinity.converge, 0.25),
          trace: clampUnit(affinity.trace, 0.25),
          twoHand: clampUnit(affinity.twoHand, 0.25),
        },
        computedPersona: persona,
      };

      this.writeImmediate(profile);
      return { profile, isReturningUser: true };
    } catch {
      return { profile: createDefaultProfile(), isReturningUser: false };
    }
  }

  scheduleSave(profile: UserProfile): void {
    this.pendingProfile = profile;
    if (this.saveTimer !== null) return;

    this.saveTimer = window.setTimeout(() => {
      this.saveTimer = null;
      if (this.pendingProfile) {
        this.writeImmediate(this.pendingProfile);
        this.pendingProfile = null;
      }
    }, 1200);
  }

  flush(): void {
    if (this.saveTimer !== null) {
      window.clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    if (this.pendingProfile) {
      this.writeImmediate(this.pendingProfile);
      this.pendingProfile = null;
    }
  }

  reset(): UserProfile {
    if (this.saveTimer !== null) {
      window.clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    this.pendingProfile = null;
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage access errors in strict private modes
    }
    return createDefaultProfile();
  }

  private writeImmediate(profile: UserProfile): void {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // Ignore quota / private mode failures gracefully
    }
  }
}
