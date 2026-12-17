import type { LaundryProvider } from "../schemas/laundry.ts";
import { createLiveProvider } from "./poller.ts";
import { createMockProvider, mockOptions } from "./mock.ts";

export function createProvider(env: NodeJS.ProcessEnv): LaundryProvider {
    if (env.DATA_SOURCE === "live") {
        return createLiveProvider(env);
    }
    return createMockProvider(mockOptions(env));
}
