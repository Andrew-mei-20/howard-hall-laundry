import MachineSection from './components/MachineSection';
import { useMachines } from './hooks/useMachines';

export default function App() {
  const { data, error, loading } = useMachines();

  return (
    <main className="dashboard">
      <header>
        <p className="eyebrow">Howard Hall</p>
        <h1>Laundry dashboard</h1>
        <p>Find a free washer or dryer.</p>
      </header>
      <p className="refresh-status">Refreshes every 15 seconds{data && <> | Last updated: <time dateTime={data.updatedAt}>{new Date(data.updatedAt).toLocaleTimeString()}</time></>}</p>
      <div role="status" aria-live="polite">
        {loading && <p>Loading machines...</p>}
        {error && <p className="error">{error} {data && 'Displayed statuses may be out of date.'} Retrying automatically.</p>}
      </div>
      {data && <>
        <MachineSection title="Washers" type="washer" machines={data.machines.filter(m => m.type === 'washer')} />
        <MachineSection title="Dryers" type="dryer" machines={data.machines.filter(m => m.type === 'dryer')} />
      </>}
    </main>
  );
}

