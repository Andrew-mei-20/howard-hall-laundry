import { getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

// Cloud access is deliberately disabled during free local development.
export function validateLocalFirebase(env = process.env) {
  if (env.FIREBASE_PROJECT_ID !== 'demo-laundry-dashboard' ||
      env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8080') {
    throw new Error('Cloud Firestore is disabled. Use server/.env.example and start npm run firebase:emulators.');
  }
}

export function getDatabase() {
  validateLocalFirebase();
  const app = getApps().find(app => app.name === 'laundry') ||
    initializeApp({ projectId: 'demo-laundry-dashboard' }, 'laundry');
  return getFirestore(app);
}
