import assert from 'node:assert/strict';
import { CountdownEngine } from './CountdownEngine.ts';
import { ensureTemporal } from './temporalLoader.ts';

async function runVerification(): Promise<void> {
  const Temporal = await ensureTemporal();
  const engine = new CountdownEngine('UTC');
  await engine.init();

  // 1. Verify exact pre-midnight differential
  const before = Temporal.PlainDate.from('2026-12-22')
    .toPlainDateTime('12:00:00')
    .toZonedDateTime('UTC');
  const snap1 = engine.computeSnapshotAt(before, Temporal);
  assert.equal(snap1.isReached, false);
  assert.equal(snap1.days, 9);
  assert.equal(snap1.hours, 12);
  assert.equal(snap1.formattedDigits, '09:12:00:00');

  // 2. Verify Tokyo reaches 2027 9 hours earlier than UTC
  const instant = before.toInstant();
  engine.setTimeZone('Asia/Tokyo');
  const tokyoNow = instant.toZonedDateTimeISO('Asia/Tokyo');
  const snapTokyo = engine.computeSnapshotAt(tokyoNow, Temporal);
  assert.equal(snapTokyo.days, 9);
  assert.equal(snapTokyo.hours, 3);

  // 3. Verify T-0 reached detection
  const atMidnight = Temporal.PlainDate.from('2027-01-01')
    .toPlainDateTime('00:00:00')
    .toZonedDateTime('Asia/Tokyo');
  const snapReached = engine.computeSnapshotAt(atMidnight, Temporal);
  assert.equal(snapReached.isReached, true);
  assert.equal(snapReached.formattedDigits, '00:00:00:00');

  // 4. Verify simulation hook
  engine.startSimulation(5);
  assert.equal(engine.isSimulating(), true);
  const simSnap = engine.getSnapshot();
  assert.equal(simSnap.isReached, false);
  assert.ok(simSnap.seconds <= 5);
  engine.resetToLive();
  assert.equal(engine.isSimulating(), false);

  console.info('[VERIFY] CountdownEngine tests passed (4/4).');
}

void runVerification();
