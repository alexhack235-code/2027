# Step 02 — Precision 2027 Countdown Engine (`Temporal` + Fallback)

**Goal:** Build a DST-safe, timezone-accurate countdown engine targeting `2027-01-01T00:00:00` in the user's local IANA timezone (or any selectable IANA timezone), with sub-second smooth timing and a **Preview 2027 Ignition** simulation mode.

---

## Prerequisites
- Step 01 complete.

---

## Files to Create

1. **`src/countdown/temporalLoader.ts`**
   - Feature-detect `typeof Temporal === 'undefined'`.
   - When missing (e.g., Safari or older runtimes), dynamically import `'temporal-polyfill'` and assign `globalThis.Temporal = module.Temporal`.
   - Never rely on legacy `Date.getTime()` subtraction for calendar/DST math.

2. **`src/countdown/CountdownEngine.ts`**
   - Export TypeScript interfaces:
     ```ts
     export interface CountdownSnapshot {
       days: number;
       hours: number;
       minutes: number;
       seconds: number;
       milliseconds: number;
       formattedDigits: string; // e.g. "09:15:46:52" (always zero-padded 2+ digits)
       humanReadable: string;   // formatted via Intl.DurationFormat / duration.toLocaleString()
       isoDuration: string;     // duration.toString() for <time datetime="...">
       timeZone: string;        // active IANA timezone
       isReached: boolean;      // true once target instant <= now (or simulated T-0)
       progressToMidnight: number; // 0..1 fractional second for pulse sync
     }
     ```
   - Target construction using `Temporal`:
     - Construct `2027-01-01` + `00:00:00` via `Temporal.PlainDate.from('2027-01-01').toPlainDateTime('00:00:00').toZonedDateTime(timeZone)`.
     - Compute `now = Temporal.Now.zonedDateTimeISO(timeZone)`.
     - Use `now.until(target, { largestUnit: 'day' })` (since `ZonedDateTime.until()` defaults to `'hour'`, explicitly pass `largestUnit: 'day'` so days, hours, minutes, seconds, milliseconds balance properly across DST).
     - Check `.sign <= 0` for `isReached`.
   - **Simulation / Preview Hook**:
     - `startSimulation(secondsFromZero = 5)`: lets the user/developer preview a 5-second countdown straight into `00:00:00:00` and trigger `isReached = true` without waiting for Jan 1!
     - `resetToLive()`: returns cleanly to real-time 2027 tracking.
   - **Timezone Support**:
     - Default to `Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'`.
     - Provide `setTimeZone(ianaZone: string)` + curated list of major global zones (`Local`, `UTC`, `America/New_York`, `Europe/London`, `Asia/Tokyo`, `Australia/Sydney`, `Asia/Dubai`, etc.).

3. **`src/countdown/CountdownEngine.test.ts`** (or lightweight verification script runnable via `tsx` / Node / Vite)
   - Verify:
     - Positive remaining duration before `2027-01-01T00:00:00`.
     - Exact zero-padded `DD:HH:MM:SS` output when `days >= 0` and `days >= 100` (if testing earlier years).
     - `isReached === true` when simulated timer hits `0`.
     - Changing timezone updates remaining hours accurately (e.g., `Asia/Tokyo` reaches 2027 hours before `America/New_York`).

---

## Implementation Notes
- Format `humanReadable` using `duration.toLocaleString(undefined, { style: 'long' })` (powered by `Intl.DurationFormat`) instead of hand-concatenated English strings.
- Store `isoDuration` with `duration.toString()` for semantic `<time datetime="...">` attributes in Step 07.
- Avoid allocating heavy objects every `requestAnimationFrame` if seconds haven't changed: emit a `secondChanged` flag or callback alongside continuous `progressToMidnight` (`0..1`).

---

## Acceptance Criteria
- [ ] `Temporal` loads natively or via `temporal-polyfill` seamlessly across Chromium/Firefox/Safari.
- [ ] `CountdownEngine` accurately computes remaining time to `2027-01-01T00:00:00` in any chosen IANA timezone.
- [ ] `startSimulation(5)` smoothly counts `00:00:00:05 -> ... -> 00:00:00:00` and flips `isReached = true`.
- [ ] `npm run typecheck` and verification checks pass with 0 errors.

## Verification Commands
```powershell
npm run typecheck
npm run build
```

When verified, mark Step 02 `[x]` in [`PROGRESS.md`](../../PROGRESS.md) and proceed to **Step 03**.
