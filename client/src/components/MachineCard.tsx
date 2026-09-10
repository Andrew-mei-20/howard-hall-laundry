import type { Machine } from '../types';

export default function MachineCard({ machine }: { machine: Machine }) {
  const label = machine.status === 'available' ? 'Available'
    : machine.status === 'offline' ? 'Offline'
    : machine.status === 'error' ? 'Out of service'
    : machine.minutesRemaining !== null && Number.isFinite(machine.minutesRemaining) && machine.minutesRemaining > 0
      ? `${machine.minutesRemaining} min remaining` : 'Busy';

  return (
    <article className={`machine-card ${machine.status}`}>
      <span className="machine-type">{machine.type}</span>
      <h3>#{machine.number}</h3>
      <p>{label}</p>
    </article>
  );
}
