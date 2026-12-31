import { ensureTemporal, getTemporal, type TemporalApi } from './temporalLoader.ts';

export interface CountdownSnapshot {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  milliseconds: number;
  formattedDigits: string;
  humanReadable: string;
  isoDuration: string;
  timeZone: string;
  isReached: boolean;
  isSimulating: boolean;
  progressToMidnight: number;
}

export interface TimeZoneOption {
  id: string;
  label: string;
}

export const TARGET_DATE_2027 = '2027-01-01';
export const TARGET_TIME_MIDNIGHT = '00:00:00';

export const CURATED_TIMEZONES: readonly TimeZoneOption[] = [
  { id: 'LOCAL', label: 'Local Time' },
  { id: 'UTC', label: 'UTC' },
  { id: 'Africa/Lagos', label: 'West Africa (WAT)' },
  { id: 'America/New_York', label: 'New York (EST)' },
  { id: 'America/Los_Angeles', label: 'Los Angeles (PST)' },
  { id: 'Europe/London', label: 'London (GMT)' },
  { id: 'Europe/Paris', label: 'Paris (CET)' },
  { id: 'Asia/Dubai', label: 'Dubai (GST)' },
  { id: 'Asia/Kolkata', label: 'India (IST)' },
  { id: 'Asia/Tokyo', label: 'Tokyo (JST)' },
  { id: 'Australia/Sydney', label: 'Sydney (AEDT)' },
] as const;

function pad2(value: number): string {
  return String(Math.max(0, Math.floor(value))).padStart(2, '0');
}

export function resolveLocalTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

/**
 * DST-safe countdown engine targeting 2027-01-01T00:00:00 via the Temporal API.
 */
export class CountdownEngine {
  private temporal: TemporalApi | null = null;
  private timeZone: string;
  private simulationTarget: ReturnType<TemporalApi['ZonedDateTime']['from']> | null = null;
  private cachedTargetInstant: ReturnType<TemporalApi['ZonedDateTime']['from']> | null = null;
  private cachedFormattedKey = '';
  private cachedHumanReadable = '';
  private lastEpochSecond = -1;
  private cachedSnapshot: CountdownSnapshot | null = null;

  constructor(initialTimeZone?: string) {
    this.timeZone = initialTimeZone && initialTimeZone !== 'LOCAL'
      ? initialTimeZone
      : resolveLocalTimeZone();
  }

  async init(): Promise<void> {
    this.temporal = await ensureTemporal();
  }

  getTimeZone(): string {
    return this.timeZone;
  }

  setTimeZone(ianaZone: string): void {
    const resolved = ianaZone === 'LOCAL' ? resolveLocalTimeZone() : ianaZone;
    const api = this.temporal ?? getTemporal();
    // Validate IANA zone via Temporal before committing
    api.Now.zonedDateTimeISO(resolved);
    this.timeZone = resolved;
    this.cachedTargetInstant = null;
    this.cachedFormattedKey = '';
    this.lastEpochSecond = -1;
  }

  startSimulation(secondsFromZero = 60): void {
    const api = this.temporal ?? getTemporal();
    const now = api.Now.zonedDateTimeISO(this.timeZone);
    this.simulationTarget = now.add({ seconds: Math.max(1, secondsFromZero) });
    this.cachedTargetInstant = null;
    this.cachedFormattedKey = '';
    this.lastEpochSecond = -1;
  }

  resetToLive(): void {
    this.simulationTarget = null;
    this.cachedTargetInstant = null;
    this.cachedFormattedKey = '';
    this.lastEpochSecond = -1;
  }

  isSimulating(): boolean {
    return this.simulationTarget !== null;
  }

  getTargetInstant(api: TemporalApi): ReturnType<TemporalApi['ZonedDateTime']['from']> {
    if (this.simulationTarget) {
      return this.simulationTarget;
    }
    if (!this.cachedTargetInstant) {
      this.cachedTargetInstant = api.PlainDate.from(TARGET_DATE_2027)
        .toPlainDateTime(TARGET_TIME_MIDNIGHT)
        .toZonedDateTime(this.timeZone);
    }
    return this.cachedTargetInstant;
  }

  getSnapshot(): CountdownSnapshot {
    const nowEpochMs = Date.now();
    const nowEpochSec = Math.floor(nowEpochMs / 1000);
    if (this.cachedSnapshot && nowEpochSec === this.lastEpochSecond) {
      this.cachedSnapshot.milliseconds = nowEpochMs % 1000;
      this.cachedSnapshot.progressToMidnight = this.cachedSnapshot.isReached
        ? 0
        : (nowEpochMs % 1000) / 1000;
      return this.cachedSnapshot;
    }

    this.lastEpochSecond = nowEpochSec;
    const api = this.temporal ?? getTemporal();
    const now = api.Now.zonedDateTimeISO(this.timeZone);
    this.cachedSnapshot = this.computeSnapshotAt(now, api);
    return this.cachedSnapshot;
  }

  computeSnapshotAt(
    now: ReturnType<TemporalApi['ZonedDateTime']['from']>,
    apiOverride?: TemporalApi,
  ): CountdownSnapshot {
    const api = apiOverride ?? this.temporal ?? getTemporal();
    const target = this.getTargetInstant(api);
    const remaining = now.until(target, { largestUnit: 'day' });

    if (remaining.sign <= 0) {
      return {
        days: 0,
        hours: 0,
        minutes: 0,
        seconds: 0,
        milliseconds: 0,
        formattedDigits: '00:00:00:00',
        humanReadable: '2027 Reached',
        isoDuration: 'PT0S',
        timeZone: this.timeZone,
        isReached: true,
        isSimulating: this.simulationTarget !== null,
        progressToMidnight: 0,
      };
    }

    const days = remaining.days;
    const hours = remaining.hours;
    const minutes = remaining.minutes;
    const seconds = remaining.seconds;
    const milliseconds = remaining.milliseconds;
    const formattedDigits = `${pad2(days)}:${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}`;

    // Cache localized formatting per-second to prevent Intl allocations at 60 FPS
    if (formattedDigits !== this.cachedFormattedKey) {
      this.cachedFormattedKey = formattedDigits;
      this.cachedHumanReadable = this.formatHumanDuration(remaining);
    }

    return {
      days,
      hours,
      minutes,
      seconds,
      milliseconds,
      formattedDigits,
      humanReadable: this.cachedHumanReadable,
      isoDuration: remaining.toString(),
      timeZone: this.timeZone,
      isReached: false,
      isSimulating: this.simulationTarget !== null,
      progressToMidnight: milliseconds / 1000,
    };
  }

  private formatHumanDuration(
    remaining: ReturnType<ReturnType<TemporalApi['ZonedDateTime']['from']>['until']>,
  ): string {
    try {
      const rounded = remaining.round({
        largestUnit: 'day',
        smallestUnit: 'second',
        roundingMode: 'trunc',
      }) as unknown as {
        toLocaleString: (locales?: string, options?: { style?: string }) => string;
      };
      return rounded.toLocaleString(undefined, { style: 'long' });
    } catch {
      return `${remaining.days} days, ${remaining.hours} hours, ${remaining.minutes} minutes, ${remaining.seconds} seconds`;
    }
  }
}
