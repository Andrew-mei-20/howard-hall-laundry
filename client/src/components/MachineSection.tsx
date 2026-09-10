import type { Machine, MachineType } from '../types';

import MachineCard from './MachineCard';

export default function MachineSection({ title, type, machines }: { title: string; type: MachineType; machines: Machine[] }) {
  const ordered = [...machines].sort((a, b) =>
    Number(b.status === 'available') - Number(a.status === 'available') ||
    String(a.number).localeCompare(String(b.number), undefined, { numeric: true })
  );
  const available = machines.filter(machine => machine.status === 'available').length;

  return (
    <section className="machine-section" aria-labelledby={`${type}-heading`}>
      <div className="section-heading">
        <h2 id={`${type}-heading`}>{title}</h2>
        <span>{available}/{machines.length} available</span>
      </div>
      {machines.length ? (
        <div className="machine-strip" tabIndex={0} role="region" aria-label={`${title} machine cards`}>
          {ordered.map(machine => <MachineCard key={machine.id} machine={machine} />)}
        </div>
      ) : <p>No {title.toLowerCase()} reported.</p>}
    </section>
  );
}
