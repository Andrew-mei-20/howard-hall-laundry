import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStatusService, normalizeMachine } from '../src/services/machines.js';
import { rooms } from '../src/services/csc.js';

const response = machines => ({ ok: true, json: async () => ({ machines }) });

test('normalizes availability, offline, errors, and remaining time', () => {
  const normalize = fields => normalizeMachine({ stickerNumber: 380, ...fields }, rooms[0]);
  assert.equal(normalize({ available: true }).status, 'available');
  assert.equal(normalize({ available: true, mode: 'OFFLINE' }).status, 'offline');
  assert.equal(normalize({ available: true, notAvailableReason: 'has-error' }).status, 'error');
  assert.equal(normalize({ timeRemaining: '12' }).minutesRemaining, 12);
  assert.equal(normalize({ timeRemaining: 0 }).minutesRemaining, null);
  assert.equal(normalize({ timeRemaining: 'invalid' }).minutesRemaining, null);
  assert.equal(normalize({ mode: 'offline', timeRemaining: 10 }).minutesRemaining, null);
  assert.equal(normalize({}).type, 'washer');
});

test('shares in-flight requests but fetches fresh data on the next poll', async () => {
  let calls = 0;
  const service = createStatusService(async () => {
    calls++;
    return response([{ stickerNumber: calls, available: true }]);
  });
  const [first, shared] = await Promise.all([service(), service()]);
  assert.equal(calls, 2);
  assert.deepEqual(first, shared);
  assert.equal(first.source, 'live');
  assert.equal(first.machines.length, 2);
  assert.deepEqual(first.machines.map(m => m.type), ['washer', 'dryer']);
  assert.ok(Number.isFinite(Date.parse(first.updatedAt)));
  await service();
  assert.equal(calls, 4);
});

test('rejects partial snapshots and recovers on the next request', async () => {
  let fail = true;
  const service = createStatusService(async url => {
    if (fail && url.endsWith(rooms[1].id)) return { ok: false, status: 503 };
    return response([]);
  });
  await assert.rejects(service(), /HTTP 503/);
  fail = false;
  assert.deepEqual((await service()).machines, []);
});

test('rejects invalid JSON shapes and network failures', async () => {
  for (const payload of [null, {}, { machines: [null] }, { machines: 'bad' }]) {
    const service = createStatusService(async () => ({ ok: true, json: async () => payload }));
    await assert.rejects(service(), /unexpected machine response/);
  }
  await assert.rejects(createStatusService(async () => { throw new Error('Network failed'); })(), /Network failed/);
});
