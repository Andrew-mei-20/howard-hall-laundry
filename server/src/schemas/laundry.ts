export type MachineType = "washer" | "dryer";

// The fields the dashboard consumes. Keep the rest of the original response intact.
export interface Machine {
    type: MachineType;
    stickerNumber: number;
    available: boolean | null;
    mode: string;
    notAvailableReason: string | null;
    timeRemaining: number | null;
}

export interface RoomResponse {
    machines: Machine[];
}

export interface LaundryProvider {
    source: "mock" | "live";
    getMachines(type: MachineType): Promise<RoomResponse>;
}
