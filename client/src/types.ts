export type MachineType = 'washer' | 'dryer';
export interface Machine {
  id: string;
  number: string | number;
  type: MachineType;
  status: 'available' | 'busy' | 'offline' | 'error';
  minutesRemaining: number | null;
}
export interface MachineSnapshot {
  source: 'live';
  updatedAt: string;
  machines: Machine[];
}
