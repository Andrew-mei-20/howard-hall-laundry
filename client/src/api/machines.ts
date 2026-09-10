import type { Machine, MachineSnapshot } from '../types';

function isMachine(value: unknown): value is Machine {
  if (!value || typeof value !== 'object') return false;
  const m = value as Record<string, unknown>;
  return typeof m.id === 'string' &&
    (typeof m.number === 'string' || typeof m.number === 'number') &&
    (m.type === 'washer' || m.type === 'dryer') &&
    ['available', 'busy', 'offline', 'error'].includes(String(m.status)) &&
    (m.minutesRemaining === null || (typeof m.minutesRemaining === 'number' && Number.isFinite(m.minutesRemaining)));
}

export async function fetchMachines(signal: AbortSignal): Promise<MachineSnapshot> {
  const response = await fetch('/api/status', {
    signal: AbortSignal.any([signal, AbortSignal.timeout(12000)]),
    cache: 'no-store',
  });
  if (!response.ok) throw new Error('Unable to load machine status.');
  const data = await response.json();
  if (!data || data.source !== 'live' || typeof data.updatedAt !== 'string' ||
    !Number.isFinite(Date.parse(data.updatedAt)) ||
    !Array.isArray(data.machines) || !data.machines.every(isMachine)) {
    throw new Error('Unexpected machine data.');
  }
  return data;
}
