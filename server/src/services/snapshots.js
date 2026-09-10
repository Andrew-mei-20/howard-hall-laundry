import { Timestamp } from 'firebase-admin/firestore';
import { getDatabase } from '../firebase.js';

// One document per complete snapshot; reads of /api/status never write to Firestore.
export async function saveSnapshot(snapshot, database = getDatabase()) {
  if (snapshot?.source !== 'live' || !Array.isArray(snapshot.machines) ||
    !Number.isFinite(Date.parse(snapshot.updatedAt))) {
    throw new Error('Expected a complete live machine snapshot.');
  }
  const id = new Date(snapshot.updatedAt).toISOString();
  await database.collection('laundrySnapshots').doc(id).set({
    source: snapshot.source,
    capturedAt: Timestamp.fromDate(new Date(snapshot.updatedAt)),
    machines: snapshot.machines,
  });
  return id;
}
