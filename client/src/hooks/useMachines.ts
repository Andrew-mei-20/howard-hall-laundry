import { useEffect, useState } from 'react';
import { fetchMachines } from '../api/machines';
import type { MachineSnapshot } from '../types';

export const REFRESH_INTERVAL_MS = 15000;

export function useMachines() {
  const [data, setData] = useState<MachineSnapshot | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    let inFlight = false;
    async function refresh() {
      if (inFlight) return;
      inFlight = true;
      try {
        const result = await fetchMachines(controller.signal);
        if (controller.signal.aborted) return;
        setData(result);
        setError('');
      } catch (error) {
        if (controller.signal.aborted) return;
        setError(error instanceof Error ? error.message : 'Unable to refresh statuses.');
      } finally {
        inFlight = false;
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void refresh();
    const timer = window.setInterval(() => void refresh(), REFRESH_INTERVAL_MS);
    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
  }, []);
  return { data, error, loading };
}
