import { test } from 'node:test';
import assert from 'node:assert/strict';
import { saveSnapshot } from '../src/services/snapshots.js';

test('saves a timestamped snapshot with a stable document ID', async () => {
  const calls = {};
  const database = { collection(name) {
    calls.collection = name;
    return { doc(id) { calls.id = id; return { async set(data) { calls.data = data; } }; } };
  } };
  const snapshot = { source: 'live', updatedAt: '2026-09-10T03:00:00Z', machines: [{ id: 'w1', status: 'busy', minutesRemaining: null }] };
  await saveSnapshot(snapshot, database);
  assert.equal(calls.collection, 'laundrySnapshots');
  assert.equal(calls.id, '2026-09-10T03:00:00.000Z');
  assert.equal(calls.data.capturedAt.toDate().toISOString(), calls.id);
  assert.deepEqual(calls.data.machines, snapshot.machines);
});

test('invalid snapshots are not written and storage failures propagate', async () => {
  await assert.rejects(saveSnapshot({ source: 'demo' }, {}), /complete live/);
  const database = { collection() { throw new Error('Storage unavailable'); } };
  await assert.rejects(saveSnapshot({ source: 'live', updatedAt: new Date().toISOString(), machines: [] }, database), /Storage unavailable/);
});
