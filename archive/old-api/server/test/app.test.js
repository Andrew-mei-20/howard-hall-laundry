import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';

async function withServer(options, check) {
  const server = createApp(options).listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  try {
    await check(`http://127.0.0.1:${server.address().port}`);
  } finally {
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
}

test('health and live status use the documented contract', async () => {
  await withServer({ getStatus: async () => ({ source: 'live', updatedAt: new Date().toISOString(), machines: [{ id: 'washer-1', type: 'washer', status: 'available', number: 1, minutesRemaining: null }] }) }, async base => {
    assert.deepEqual(await (await fetch(`${base}/api/health`)).json(), { status: 'ok' });
    const response = await fetch(`${base}/api/status`);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    const data = await response.json();
    assert.equal(data.source, 'live');
    assert.ok(data.machines.length > 0);
    assert.equal(new Set(data.machines.map(m => m.id)).size, data.machines.length);
    assert.ok(data.machines.every(m => ['available', 'busy', 'offline'].includes(m.status)));
  });
});

test('a future backend failure returns a safe 503 response', async () => {
  await withServer({ getStatus: async () => { throw new Error('Backend unavailable'); } }, async base => {
    const response = await fetch(`${base}/api/status`);
    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), { error: 'Unable to load machine status.' });
  });
});

test('unknown API routes return JSON 404', async () => {
  await withServer({}, async base => {
    const response = await fetch(`${base}/api/missing`);
    assert.equal(response.status, 404);
    assert.deepEqual(await response.json(), { error: 'API route not found.' });
  });
});
