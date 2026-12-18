import test from "node:test";
import assert from "node:assert/strict";
import { getAvailableMachines, getAvailableNumbers, groupMachines } from "../src/services/availability.ts";

const available = {
    type: "washer",
    stickerNumber: 417,
    inService: true,
    available: true,
    mode: "idle",
    notAvailableReason: null,
    timeRemaining: 0
};

const waitingToStart = {
    type: "washer",
    stickerNumber: 418,
    inService: true,
    available: false,
    mode: "pressStart",
    notAvailableReason: "in-use",
    timeRemaining: 0
};

const busy = {
    type: "washer",
    stickerNumber: 419,
    inService: true,
    available: false,
    mode: "running",
    notAvailableReason: "in-use",
    timeRemaining: 40
};

test("returns only the available washer's sticker number", () => {
    const machines = [available, waitingToStart, busy];
    const result = getAvailableNumbers(machines);
    assert.deepEqual(result, [417]);
});

test("returns an empty array for an empty room", () => {
    assert.deepEqual(getAvailableNumbers([]), []);
});

test("returns an empty array when every machine is busy", () => {
    assert.deepEqual(getAvailableNumbers([waitingToStart, busy]), []);
});

test("excludes unknown availability alongside true and false values", () => {
    const unknown = { ...available, stickerNumber: 420, available: null, timeRemaining: null };
    assert.deepEqual(getAvailableNumbers([unknown, available, busy]), [417]);
});

test("excludes offline machines even when their mode is idle", () => {
    const offline = { ...busy, mode: "idle", notAvailableReason: "offline", timeRemaining: null };
    assert.deepEqual(getAvailableNumbers([offline]), []);
});

test("zero minutes remaining does not make an occupied washer available", () => {
    const awaitingPickup = { ...busy, mode: "running", timeRemaining: 0 };
    assert.deepEqual(getAvailableNumbers([awaitingPickup]), []);
});

test("preserves input order when all machines are available", () => {
    const machines = [available, { ...available, stickerNumber: 412 }];
    assert.deepEqual(getAvailableNumbers(machines), [417, 412]);
});

test("returns available dryer numbers even when the first dryer is busy", () => {
    const machines = [
        { ...busy, type: "dryer", mode: "running" },
        { ...available, type: "dryer", stickerNumber: 503 },
        { ...available, type: "dryer", stickerNumber: 501 }
    ];
    assert.deepEqual(getAvailableNumbers(machines), [503, 501]);
});

test("leaves the original array and machine objects unchanged", () => {
    const machines = [busy, available, waitingToStart];
    const before = structuredClone(machines);
    getAvailableNumbers(machines);
    assert.deepEqual(machines, before);
});

test("available machines retain their full records, extra fields and input order", () => {
    const dryer = { ...available, type: "dryer", stickerNumber: 31, doorClosed: false };
    const result = getAvailableMachines([busy, dryer, available]);
    assert.deepEqual(result, [dryer, available]);
    assert.equal(result[0], dryer);
});

test("null service lets availability, mode and time determine the group", () => {
    const free = { ...available, inService: null };
    const waiting = { ...waitingToStart, inService: null };
    const running = { ...busy, inService: null };
    const machines = [free, waiting, running];
    assert.deepEqual(getAvailableMachines(machines), [free]);
    assert.deepEqual(groupMachines(machines), {
        available: [free], potentiallyAvailable: [waiting], inUse: [running], unverified: []
    });
});

test("offline, fault and unfamiliar signals still override a null service flag", () => {
    const machines = [
        { ...available, inService: null, mode: "offline" },
        { ...available, inService: null, notAvailableReason: "has-error" },
        { ...waitingToStart, inService: null, notAvailableReason: "offline" },
        { ...busy, inService: null, notAvailableReason: "offline" },
        { ...busy, inService: null, mode: "has-error" },
        { ...busy, inService: null, notAvailableReason: "unrecognized" }
    ];
    assert.deepEqual(groupMachines(machines).unverified, machines);
});

test("invalid timers and conflicting signals stay out of availability", () => {
    const machines = [
        ...[null, -1, 5, NaN, Infinity].map(timeRemaining => ({ ...available, timeRemaining })),
        { ...available, mode: "running" },
        { ...available, notAvailableReason: "in-use" },
        { ...available, notAvailableReason: "offline" }
    ];
    assert.deepEqual(groupMachines(machines).unverified, machines);
});

test("groups every full machine once, keeping zero-minute candidates separate from free machines", () => {
    const completed = { ...busy, stickerNumber: 420, timeRemaining: 0 };
    const offline = { ...busy, stickerNumber: 421, notAvailableReason: "offline" };
    const machines = [waitingToStart, busy, available, offline, completed];
    const before = structuredClone(machines);
    assert.deepEqual(groupMachines(machines), {
        available: [available],
        potentiallyAvailable: [waitingToStart, completed],
        inUse: [busy],
        unverified: [offline]
    });
    assert.deepEqual(machines, before);
});

test("missing or false service status overrides every other group", () => {
    for (const inService of [false, undefined]) {
        const machines = [available, waitingToStart, busy].map(machine => ({ ...machine, inService }));
        assert.deepEqual(groupMachines(machines), {
            available: [], potentiallyAvailable: [], inUse: [], unverified: machines
        });
    }
});

test("faults, unknown availability and ambiguous countdowns go to the catch-all", () => {
    const machines = [
        { ...available, available: null },
        { ...waitingToStart, mode: "offline" },
        { ...waitingToStart, notAvailableReason: "has-error" },
        { ...waitingToStart, notAvailableReason: "unknown" },
        { ...busy, notAvailableReason: "offline" },
        { ...busy, mode: "idle" },
        { ...busy, notAvailableReason: null },
        ...[null, -1, NaN, Infinity].map(timeRemaining => ({ ...busy, timeRemaining }))
    ];
    assert.deepEqual(groupMachines(machines).unverified, machines);
});

test("a serviced idle washer with unavailable and zero is only potentially available", () => {
    const machine = { ...available, available: false };
    assert.deepEqual(groupMachines([machine]).potentiallyAvailable, [machine]);
    assert.deepEqual(getAvailableMachines([machine]), []);
});
