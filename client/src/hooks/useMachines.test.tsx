// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { fetchMachines } from '../api/machines';
import { useMachines } from './useMachines';
import type { MachineSnapshot } from '../types';

vi.mock('../api/machines', () => ({ fetchMachines: vi.fn() }));
const fetchMock = vi.mocked(fetchMachines);
const snapshot: MachineSnapshot = {
  source: 'live', updatedAt: '2026-09-09T12:00:00Z',
  machines: [{ id: 'w1', type: 'washer', number: 1, status: 'available', minutesRemaining: null }],
};
beforeEach(() => { vi.useFakeTimers(); fetchMock.mockReset(); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

test('loads immediately, refreshes every 15 seconds, and recovers from failure', async () => {
  fetchMock.mockResolvedValueOnce(snapshot)
    .mockRejectedValueOnce(new Error('Connection failed'))
    .mockResolvedValueOnce({ ...snapshot, updatedAt: '2026-09-09T12:00:30Z' });
  const { result } = renderHook(() => useMachines());
  await act(async () => {});
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(result.current.data).toEqual(snapshot);
  await act(async () => { await vi.advanceTimersByTimeAsync(14999); });
  expect(fetchMock).toHaveBeenCalledTimes(1);
  await act(async () => { await vi.advanceTimersByTimeAsync(1); });
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(result.current.error).toBe('Connection failed');
  expect(result.current.data).toEqual(snapshot);
  await act(async () => { await vi.advanceTimersByTimeAsync(15000); });
  expect(result.current.error).toBe('');
  expect(result.current.data?.updatedAt).toBe('2026-09-09T12:00:30Z');
});

test('avoids overlapping requests and cancels polling on unmount', async () => {
  fetchMock.mockImplementation(() => new Promise(() => {}));
  const { unmount } = renderHook(() => useMachines());
  const signal = fetchMock.mock.calls[0][0];
  await act(async () => { await vi.advanceTimersByTimeAsync(30000); });
  expect(fetchMock).toHaveBeenCalledTimes(1);
  unmount();
  expect(signal.aborted).toBe(true);
  await act(async () => { await vi.advanceTimersByTimeAsync(30000); });
  expect(fetchMock).toHaveBeenCalledTimes(1);
});
