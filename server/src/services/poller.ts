import type { LaundryProvider, MachineType, RoomResponse } from "../schemas/laundry.ts";

function isRoomResponse(data: unknown): data is RoomResponse {
    return data != null && typeof data === "object"
        && "machines" in data && Array.isArray(data.machines)
        && data.machines.every(machine =>
            machine != null && (machine.type === "washer" || machine.type === "dryer")
            && typeof machine.stickerNumber === "number"
            && (machine.available === null || typeof machine.available === "boolean")
            && (machine.inService == null || typeof machine.inService === "boolean")
            && typeof machine.mode === "string"
            && (machine.notAvailableReason === null || typeof machine.notAvailableReason === "string")
            && (machine.timeRemaining === null || typeof machine.timeRemaining === "number")
        );
}

export function createLiveProvider(env: NodeJS.ProcessEnv): LaundryProvider {
    const urls = { washer: env.WASHER_API_URL, dryer: env.DRYER_API_URL };
    const cache = new Map<MachineType, { data: RoomResponse, lastRequestTime: number }>();

    async function getMachines(type: MachineType) {
        const latest = cache.get(type);
        if (latest && Date.now() - latest.lastRequestTime < 300_000) {
            return latest.data;
        }

        const url = urls[type];
        if (!url?.trim()) {
            throw new Error(`missing ${type} api url`);
        }
        const response = await fetch(url);
        if (response.ok) {
            const data: unknown = await response.json();
            if (isRoomResponse(data)) {
                cache.set(type, { data, lastRequestTime: Date.now() });
                return data;
            }
        }
        // An HTTP error or invalid payload must not overwrite the last good response.
        if (!latest) {
            throw new Error("null response from API");
        }
        return latest.data;
    }

    return { source: "live", getMachines };
}
