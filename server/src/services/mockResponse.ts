import type { MachineType } from "../schemas/laundry.ts";
import type { MockOptions, SimulatedMachine } from "./mock.ts";

// Synthetic metadata only. No local capture or upstream configuration is needed.
const locationId = "mock-campus";
const roomId = "mock-hall";
const price = { default: 0, appless: null, app: null, coin: null, webApp: null, creditCard: null };
const profile = {
    applyTransactionFee: false, vend: price, label: null, component: null,
    isDefault: true, isCustom: false, customName: null
};

function machineResponse({ type, number, phase, minutes }: SimulatedMachine) {
    const id = `mock-${type}-${number}`;
    const offline = phase === "offline";
    const available = phase === "available";
    const washer = type === "washer";

    return {
        opaqueId: id, controllerType: "QPRO", type, locationId, roomId,
        stickerNumber: number, licensePlate: id, nfcId: id, qrCodeId: id,
        doorClosed: phase === "running" || phase === "completed",
        available,
        notAvailableReason: offline ? "offline" : available ? null : "in-use",
        inService: offline ? false : null, freePlay: true,
        mode: offline || available ? "idle" : phase === "loading" ? "pressStart" : "running",
        display: null,
        // Completed laundry still occupies the machine until pickup.
        timeRemaining: offline ? null : phase === "running" ? minutes : 0,
        settings: {
            soil: washer ? "normal" : null, cycle: "normal",
            washerTemp: washer ? "cold" : null, dryerTemp: washer ? null : "medium"
        },
        capability: { showSettings: true, addTime: !washer, showAddTimeNotice: false },
        groupId: null, stackItems: null
    };
}

function summarize(machines: ReturnType<typeof machineResponse>[]) {
    const times = machines.map(machine => machine.timeRemaining)
        .filter((time): time is number => time !== null && time > 0);
    return {
        available: machines.filter(machine => machine.available === true).length,
        inUse: machines.filter(machine => machine.notAvailableReason === "in-use").length,
        temporarilyUnavailable: machines.filter(machine => machine.notAvailableReason === "offline").length,
        soonest: times.length ? Math.min(...times) : null
    };
}

export function roomResponse(type: MachineType, room: SimulatedMachine[], options: MockOptions) {
    const machines = room.filter(machine => machine.type === type).map(machineResponse);
    const washerCount = type === "washer" ? options.counts.washer : 0;
    const dryerCount = type === "dryer" ? options.counts.dryer : 0;
    const shared = {
        locationId, lifeCycleState: "active", hoursOfOperations: [],
        washerIsCountAccurate: true, dryerIsCountAccurate: true,
        washerCountLastChangedTime: "2026-01-01T00:00:00Z", dryerCountLastChangedTime: "2026-01-01T00:00:00Z"
    };
    const washerPricingProfile = {
        ...profile, profileId: "mock-wash",
        soil: { light: price, medium: price, heavy: price },
        cycle: { delicates: price, permPress: price, normal: price },
        water: { cold: price, warm: price, hot: price }
    };
    const dryerPricingProfile = {
        ...profile, profileId: "mock-dry", mainCycleDuration: options.cycles.dryer,
        additionalTimeDuration: 5, additionalTimePrice: price,
        cycle: { "low-temp": price, "medium-temp": price, "high-temp": price, delicates: price, "no-temp": price }
    };
    return {
        location: {
            ...shared, timezone: "America/New_York", label: "Demo campus", description: "Simulated laundry",
            machineCount: room.length, washerCount: options.counts.washer, dryerCount: options.counts.dryer,
            roomCount: 1, isTestLocation: true, as400Number: "mock", branchId: "mock", installationNotes: "",
            address: { address1: "", address2: "", city: "", state: "MD", zipcode: "", location: null },
            propertyClass: null, applyTransactionFee: false, notes: "", school: null, schoolServiceProvider: null,
            washerPricingProfile, dryerPricingProfile,
            washerPricingProfiles: [washerPricingProfile], dryerPricingProfiles: [dryerPricingProfile]
        },
        room: {
            ...shared, roomId, label: "Demo hall", description: "Simulated laundry room",
            machineCount: machines.length, washerCount, dryerCount, address: null, pockets: null,
            freePlay: true, aiHubId: "mock", installerComments: null,
            expectedWasherInstallationCount: null, expectedDryerInstallationCount: null
        },
        availabilitySummary: {
            washers: summarize(type === "washer" ? machines : []),
            dryers: summarize(type === "dryer" ? machines : [])
        },
        licensePlate: "mock", machines, balance: 0
    };
}
