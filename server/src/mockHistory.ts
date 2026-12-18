import { createMockProvider, mockOptions } from "./services/mock.ts";
import { getAvailableMachines } from "./services/availability.ts";

const days = Number(process.argv[2] ?? 7);
if (!Number.isInteger(days) || days < 1 || days > 365) {
    throw new Error("Choose a whole number of days from 1 to 365.");
}

const interval = 5 * 60_000;
const end = Math.floor(Date.now() / interval) * interval;
let timestamp = end - days * 24 * 60 * 60_000;
const options = mockOptions(process.env);
// Never use the server's selected provider or connect to a database here.
const simulation = createMockProvider(options, () => timestamp);

while (timestamp < end) {
    const washers = await simulation.getMachines("washer");
    const dryers = await simulation.getMachines("dryer");
    console.log(JSON.stringify({
        source: simulation.source,
        recordedAt: new Date(timestamp).toISOString(),
        washersAvailable: getAvailableMachines(washers.machines).length,
        dryersAvailable: getAvailableMachines(dryers.machines).length,
        totalWashers: options.counts.washer,
        totalDryers: options.counts.dryer
    }));
    timestamp += interval;
}
