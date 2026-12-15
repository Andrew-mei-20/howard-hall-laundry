// Fetch a single live snapshot. No Express server or extra packages needed.
import { rooms, fetchRoom } from '../src/services/csc.js';
const raw = process.argv.includes('--json');

function status(machine) {
  const offline = [machine.mode, machine.notAvailableReason]
    .some(value => String(value || '').toLowerCase() === 'offline');
  if (offline) return 'Offline';
  if (machine.available === true) return 'Available';
  const minutes = Number(machine.timeRemaining);
  if (Number.isFinite(minutes) && minutes > 0) return `${minutes} min remaining`;
  return machine.notAvailableReason || 'Busy';
}

const results = [];
for (const room of rooms) {
  try {
    const data = await fetchRoom(room);

    results.push({ room: room.name, roomId: room.id, data });
    if (!raw) {
      console.log(`\n${room.name} (${data.machines.length} machines)`);
      console.table([...data.machines]
        .sort((a, b) => String(a.stickerNumber ?? '').localeCompare(
          String(b.stickerNumber ?? ''), undefined, { numeric: true },
        ))
        .map(machine => ({
          Number: machine.stickerNumber ?? '?',
          Type: machine.type ?? 'Unknown',
          Status: status(machine),
        })));
    }
  } catch (error) {
    console.error(`${room.name}: ${error.message}`);
    results.push({ room: room.name, roomId: room.id, error: error.message });
    process.exitCode = 1;
  }
}

if (raw) console.log(JSON.stringify(results, null, 2));
