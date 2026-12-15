import { getDatabase } from '../src/firebase.js';

try {
  // Read-only check, including authentication and database availability.
  const snapshot = await getDatabase().collection('laundrySnapshots').limit(1).get();
  console.log(`Firestore connected (${snapshot.empty ? 'no snapshots yet' : 'snapshot collection available'}).`);
} catch (error) {
  console.error(`Firestore connection failed: ${error.message}`);
  process.exitCode = 1;
}
