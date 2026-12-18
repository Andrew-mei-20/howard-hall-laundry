import type { Machine, MachineGroups } from "../schemas/laundry.ts";

export function classifyMachine(machine: Machine): keyof MachineGroups {
    const { available, inService, mode, timeRemaining, notAvailableReason } = machine;
    // A reported null is common and neutral. A missing field still needs verification.
    if (inService !== true && inService !== null) {
        return "unverified";
    }
    if (timeRemaining === null || !Number.isFinite(timeRemaining)) {
        return "unverified";
    }

    if (available === true && timeRemaining === 0 && mode === "idle" && notAvailableReason === null) {
        return "available";
    }

    // An offline machine can still report time. Reject faults and unfamiliar reasons first.
    if (available !== false || (notAvailableReason !== "in-use" && notAvailableReason !== null)) {
        return "unverified";
    }

    if (timeRemaining === 0 && ["idle", "running", "pressStart"].includes(mode)) {
        return "potentiallyAvailable";
    }
    if (timeRemaining > 0 && mode === "running" && notAvailableReason === "in-use") {
        return "inUse";
    }
    return "unverified";
}

export function groupMachines(machines: Machine[]): MachineGroups {
    const groups: MachineGroups = { available: [], potentiallyAvailable: [], inUse: [], unverified: [] };
    for (const machine of machines) {
        groups[classifyMachine(machine)].push(machine);
    }
    return groups;
}

export function getAvailableMachines(machines: Machine[]): Machine[] {
    return machines.filter(machine => classifyMachine(machine) === "available");
}

export function getAvailableNumbers(machines: Machine[]): number[] {
    return getAvailableMachines(machines).map(machine => machine.stickerNumber);
}
