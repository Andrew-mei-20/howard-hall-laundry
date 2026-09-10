import { getMachineStatus } from '../src/services/machines.js';
import { saveSnapshot } from '../src/services/snapshots.js';

try {
  const snapshot = await getMachineStatus();
  const id = await saveSnapshot(snapshot);
  console.log(`Saved ${snapshot.machines.length} machines to laundrySnapshots/${id}`);
} catch (error) {
  console.error(`Snapshot failed: ${error.message}`);
  process.exitCode = 1;
}
