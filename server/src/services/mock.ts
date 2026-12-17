import type { LaundryProvider, MachineType } from "../schemas/laundry.ts";
import { roomResponse } from "./mockResponse.ts";

const minute = 60_000;
const localTime = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York", weekday: "short", hour: "numeric", hourCycle: "h23"
});

export function mockOptions(env: NodeJS.ProcessEnv) {
    function positive(value: string | undefined, fallback: number) {
        const n = Number(value);
        return Number.isInteger(n) && n > 0 && n <= 500 ? n : fallback;
    }
    return {
        counts: { washer: positive(env.MOCK_WASHERS, 24), dryer: positive(env.MOCK_DRYERS, 24) },
        cycles: { washer: positive(env.MOCK_WASH_MINUTES, 35), dryer: positive(env.MOCK_DRY_MINUTES, 45) },
        delayedPickupChance: 0.25,
        outageChance: 0.0002
    };
}

export type MockOptions = ReturnType<typeof mockOptions>;
export interface SimulatedMachine {
    type: MachineType;
    number: number;
    phase: "available" | "loading" | "running" | "completed" | "offline";
    minutes: number;
}

// Probability that someone claims a free machine during this minute.
export function demandAt(timestamp: number) {
    const parts = localTime.formatToParts(timestamp);
    const hour = Number(parts.find(part => part.type === "hour")?.value);
    const day = parts.find(part => part.type === "weekday")?.value;
    let demand = 0.002;
    if (hour >= 7) demand = 0.012;
    if (hour >= 12) demand = 0.025;
    if (hour >= 17) demand = 0.08;
    if (hour >= 23) demand = 0.018;
    return day === "Sat" || day === "Sun" ? demand * 1.5 : demand;
}

function advance(machine: SimulatedMachine, demand: number, options: MockOptions, random: () => number) {
    if (machine.minutes > 0) {
        machine.minutes--;
        if (machine.minutes > 0) return;
    }

    switch (machine.phase) {
        case "available":
            if (random() < options.outageChance) {
                machine.phase = "offline";
                machine.minutes = 120 + Math.floor(random() * 240);
            } else if (random() < demand) {
                machine.phase = "loading";
                machine.minutes = 1;
            }
            break;
        case "loading":
            machine.phase = "running";
            machine.minutes = options.cycles[machine.type];
            break;
        case "running":
            machine.phase = "completed";
            machine.minutes = random() < options.delayedPickupChance
                ? 10 + Math.floor(random() * 36)
                : 1 + Math.floor(random() * 4);
            break;
        case "completed":
        case "offline":
            machine.phase = "available";
            break;
    }
}

export function createMockProvider(options: MockOptions, now = Date.now, random = Math.random): LaundryProvider {
    const machines: SimulatedMachine[] = [];
    for (const type of ["washer", "dryer"] as const) {
        for (let number = 1; number <= options.counts[type]; number++) {
            machines.push({ type, number, phase: "available", minutes: 0 });
        }
    }

    // Simulate the preceding three hours so the room doesn't open completely empty.
    let simulatedThrough = now() - 180 * minute;
    return {
        source: "mock",
        async getMachines(type) {
            const currentTime = now();
            // Advance in full minutes so partial minutes carry over to the next read.
            while (currentTime - simulatedThrough >= minute) {
                const demand = demandAt(simulatedThrough + minute);
                for (const machine of machines) {
                    advance(machine, demand, options, random);
                }
                simulatedThrough += minute;
            }
            return roomResponse(type, machines, options);
        }
    };
}
