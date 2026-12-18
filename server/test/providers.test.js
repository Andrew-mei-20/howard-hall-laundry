import assert from "node:assert/strict";
import { once } from "node:events";
import { Socket } from "node:net";
import test from "node:test";
import { createMockProvider, demandAt, mockOptions } from "../src/services/mock.ts";
import { createProvider } from "../src/services/provider.ts";
import { classifyMachine, groupMachines } from "../src/services/availability.ts";

const urls = { WASHER_API_URL: "https://example.invalid/wash", DRYER_API_URL: "https://example.invalid/dry" };

function blockNetwork(t) {
    const blocked = () => { throw new Error("Unexpected outbound request"); };
    const fetchSpy = t.mock.method(globalThis, "fetch", blocked);
    const connect = Socket.prototype.connect;
    const socketSpy = t.mock.method(Socket.prototype, "connect", function (...args) {
        const options = Array.isArray(args[0]) ? args[0][0] : args[0];
        if (options.host !== "127.0.0.1") blocked();
        return connect.apply(this, args);
    });
    t.after(() => {
        assert.equal(fetchSpy.mock.callCount(), 0);
        for (const call of socketSpy.mock.calls) assert.ifError(call.error);
    });
}

test("missing, invalid and mock settings stay offline even with configured URLs", async t => {
    blockNetwork(t);
    for (const value of [undefined, "", "LIVE", " live ", "invalid", "mock"]) {
        const provider = createProvider({ ...urls, DATA_SOURCE: value });
        assert.equal(provider.source, "mock");
        for (const type of ["washer", "dryer"]) {
            const data = await provider.getMachines(type);
            assert.equal(data.machines.length, 24);
            assert.ok(data.machines.every(m => m.type === type && m.opaqueId.startsWith("mock-")));
            assert.equal(data.availabilitySummary[type + "s"].available,
                data.machines.filter(m => m.available === true).length);
        }
    }
});

test("startup, repeated HTTP reads and a simulated refresh failure never fetch upstream", async t => {
    const localFetch = globalThis.fetch;
    blockNetwork(t);
    const previous = process.env;
    process.env = { ...previous, ...urls, DATA_SOURCE: "mock", PORT: "0" };
    t.after(() => { process.env = previous; });
    let now = Date.parse("2026-12-17T18:00:00Z");
    t.mock.method(Date, "now", () => now);
    const { server } = await import("../src/index.ts");
    t.after(() => server.close());
    if (!server.listening) await once(server, "listening");
    const read = path => localFetch(`http://127.0.0.1:${server.address().port}/${path}`);
    const first = await read("washers");
    assert.equal(first.headers.get("X-Data-Source"), "mock");
    assert.deepEqual(await first.json(), await (await read("washers")).json());
    for (const path of ["washers", "dryers"]) {
        const raw = await (await read(path)).json();
        const response = await read(path + "?view=grouped");
        assert.equal(response.status, 200);
        assert.equal(response.headers.get("X-Data-Source"), "mock");
        const groups = await response.json();
        assert.deepEqual(groups, groupMachines(raw.machines));
        assert.equal(Object.values(groups).flat().length, raw.machines.length);
    }
    now += 300_000;
    const failure = t.mock.method(Intl.DateTimeFormat.prototype, "formatToParts", () => {
        throw new Error("simulation error");
    });
    t.mock.method(console, "error", () => {});
    assert.equal((await read("washers")).status, 503);
    failure.mock.restore();
    assert.equal((await read("washers")).status, 200);
});

test("timers, pickup delay and repair advance only with elapsed minutes", async t => {
    blockNetwork(t);
    // Start half a second before the wall clock rolls over.
    let time = 59_500;
    let roll = 0.99;
    const options = mockOptions({ MOCK_WASHERS: "1", MOCK_DRYERS: "1" });
    options.outageChance = 0;
    const provider = createMockProvider(options, () => time, () => roll);
    async function washerAfter(minutes) {
        time += minutes * 60_000;
        return (await provider.getMachines("washer")).machines[0];
    }
    const idle = await washerAfter(0);
    assert.equal(idle.available, true);
    assert.equal(classifyMachine(idle), "available");
    roll = 0;
    assert.equal((await washerAfter(1)).mode, "pressStart");
    const running = await washerAfter(1);
    assert.equal(running.timeRemaining, 35);
    assert.equal(classifyMachine(running), "inUse");
    assert.equal((await provider.getMachines("dryer")).machines[0].timeRemaining, 45);
    assert.deepEqual(await washerAfter(0), running);
    time += 500;
    assert.equal((await washerAfter(0)).timeRemaining, 35);
    time += 59_499;
    assert.equal((await washerAfter(0)).timeRemaining, 35);
    time += 1;
    assert.equal((await washerAfter(0)).timeRemaining, 34);
    assert.equal((await washerAfter(4)).timeRemaining, 30);
    assert.equal((await provider.getMachines("dryer")).machines[0].timeRemaining, 40);
    assert.equal(running.timeRemaining, 35);
    const done = await washerAfter(30);
    assert.equal(done.timeRemaining, 0);
    assert.equal(done.notAvailableReason, "in-use");
    assert.equal(done.available, false);
    assert.equal(classifyMachine(done), "potentiallyAvailable");
    assert.equal((await washerAfter(9)).available, false);
    assert.equal((await washerAfter(1)).available, true);
    options.outageChance = 1;
    const offline = await washerAfter(1);
    assert.equal(offline.notAvailableReason, "offline");
    assert.equal(offline.timeRemaining, null);
    assert.equal(classifyMachine(offline), "unverified");
    assert.equal((await washerAfter(120)).available, true);
});

test("demand follows New York hours, daylight saving time and weekends", () => {
    const at = iso => demandAt(Date.parse(iso));
    const morning = at("2026-12-17T08:00:00Z");
    const afternoon = at("2026-12-17T19:00:00Z");
    const evening = at("2026-12-18T00:00:00Z");
    assert.ok(morning < afternoon && afternoon < evening);
    assert.ok(at("2026-12-19T19:00:00Z") > afternoon);
    assert.equal(at("2026-07-16T21:00:00Z"), evening);
    assert.equal(at("2026-12-17T21:00:00Z"), afternoon);
});

test("mock history ignores live settings and produces isolated five-minute rows", async t => {
    blockNetwork(t);
    const previous = process.env;
    const argv = process.argv;
    process.env = { ...previous, ...urls, DATA_SOURCE: "live", MOCK_WASHERS: "5" };
    process.argv = ["node", "mockHistory.ts", "1"];
    t.after(() => { process.env = previous; process.argv = argv; });
    const rows = [];
    t.mock.method(console, "log", line => rows.push(JSON.parse(line)));
    await import("../src/mockHistory.ts");
    assert.equal(rows.length, 288);
    assert.ok(rows.every(row => row.source === "mock" && row.totalWashers === 5));
    assert.equal(Date.parse(rows[1].recordedAt) - Date.parse(rows[0].recordedAt), 300_000);
});

test("live provider uses separate five-minute caches and keeps good data after HTTP errors", async t => {
    let now = 0;
    t.mock.method(Date, "now", () => now);
    const payload = await createMockProvider(mockOptions({})).getMachines("washer");
    const stub = t.mock.method(globalThis, "fetch", async url => {
        if (now >= 300_000) return new Response(null, { status: 503 });
        return Response.json(url === urls.WASHER_API_URL ? payload : { machines: [] });
    });
    const live = createProvider({ DATA_SOURCE: "live", ...urls });
    assert.equal(live.source, "live");
    assert.deepEqual(await live.getMachines("washer"), payload);
    assert.deepEqual(await live.getMachines("dryer"), { machines: [] });
    now = 299_999;
    await live.getMachines("washer");
    assert.equal(stub.mock.callCount(), 2);
    now++;
    assert.deepEqual(await live.getMachines("washer"), payload);
    assert.equal(stub.mock.callCount(), 3);
    await assert.rejects(createProvider({ DATA_SOURCE: "live" }).getMachines("washer"), /missing/);
    assert.equal(stub.mock.callCount(), 3);
});
