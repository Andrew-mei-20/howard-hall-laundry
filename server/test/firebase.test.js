import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateLocalFirebase } from '../src/firebase.js';

test('permits only the local demo emulator', () => {
  assert.doesNotThrow(() => validateLocalFirebase({ FIREBASE_PROJECT_ID: 'demo-laundry-dashboard', FIRESTORE_EMULATOR_HOST: '127.0.0.1:8080' }));
  for (const env of [{}, { FIREBASE_PROJECT_ID: 'laundry-dashboard-d6005' },
    { FIREBASE_PROJECT_ID: 'demo-laundry-dashboard', FIRESTORE_EMULATOR_HOST: 'remote.example:8080' },
    { FIREBASE_PROJECT_ID: 'laundry-dashboard-d6005', FIRESTORE_EMULATOR_HOST: '127.0.0.1:8080' }]) {
    assert.throws(() => validateLocalFirebase(env), /Cloud Firestore is disabled/);
  }
});
