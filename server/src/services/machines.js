import { rooms, fetchRoom } from './csc.js';

export function normalizeMachine(machine, room) {
  // Observed by the project owner: some API "in-use" machines show "0 mins
  // remaining" in the official CSC GO app. A finished cycle awaiting reset is
  // a possible explanation, not yet confirmed. Keep treating these as busy
  // until investigated; zero remaining time alone does not establish availability.
  const flags = [machine.mode, machine.notAvailableReason].map(value => String(value || '').toLowerCase());
  const status = flags.includes('offline') ? 'offline'
    : flags.includes('has-error') ? 'error'
    : machine.available === true ? 'available' : 'busy';
  const minutes = Number(machine.timeRemaining);
  const number = machine.stickerNumber ?? '?';
  return {
    id: `${room.id}:${machine.id ?? machine.machineId ?? number}`,
    number,
    type: room.type,
    status,
    minutesRemaining: status === 'busy' && Number.isFinite(minutes) && minutes > 0 ? minutes : null,
  };
}

// Share concurrent refreshes; completed requests are not cached so each poll is fresh.
export function createStatusService(fetchImpl = fetch) {
  let pending;
  return function getStatus() {
    if (!pending) {
      pending = Promise.all(rooms.map(async room => {
        const data = await fetchRoom(room, fetchImpl);
        return data.machines.map(machine => normalizeMachine(machine, room));
      })).then(groups => ({
        source: 'live', updatedAt: new Date().toISOString(), machines: groups.flat(),
      })).finally(() => { pending = undefined; });
    }
    return pending;
  };
}
export const getMachineStatus = createStatusService();
