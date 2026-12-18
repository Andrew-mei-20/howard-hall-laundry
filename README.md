# Laundry Dashboard

A React and Express dashboard for a single residence hall laundry room. Development uses synthetic machines by default. No credentials, database, captured response, or CSC GO access are needed. Use Node.js 24 (tested on 24.11.1) and npm.

## Run locally

From the project root, open two PowerShell terminals. On a fresh checkout run `npm.cmd ci` once in each directory before starting it.

**Backend**

```powershell
cd server
$env:DATA_SOURCE = "mock"
npm.cmd run dev
```

Check for `data source: mock` in the startup log. The server reads the optional `server/.env` file. Shell variables take precedence. You can set `DATA_SOURCE=mock` in that file for future sessions. Keep existing settings private and use `server/.env.example` as a reference.

**Frontend**

```powershell
cd frontend
npm.cmd run dev
```

Open the local URL printed by Vite, normally [localhost:5173](http://localhost:5173). Look for **Simulated data** next to the title. Pick a machine with at least two minutes left. After 60 seconds, refresh and check that its countdown has dropped by one. The simulator carries partial minutes forward between requests.

## How a request works

1. `server/src/index.ts` calls `createProvider` once, then asks that provider for washers at startup. The same object serves `GET /washers` and `GET /dryers`. The existing `GET /status` health check is independent.
2. Both providers implement `getMachines(type)` from `server/src/schemas/laundry.ts`. The Promise resolves to a room response with a `machines` array. The shared types describe the fields the UI uses. The wire response also includes room and location metadata, availability summaries, a license plate and a balance. Each group has its own summary, with the other group's counts zeroed as in the washer sample.
3. Vite proxies the dashboard's `/api/washers?view=grouped` and `/api/dryers?view=grouped` requests to Express on port 3000. React refreshes once per minute. Only the small label reads the `X-Data-Source` response header. Machine rendering is identical for either source.

## Availability rules

`GET /washers?view=grouped` and `GET /dryers?view=grouped` return four arrays of complete machine records. Each record goes into exactly one array. Omit the query parameter for the original provider response and its raw summary.

| Group | Required signals |
| --- | --- |
| `available` | Available, zero minutes, idle and no blocking reason |
| `potentiallyAvailable` | Unavailable, zero minutes, mode idle, running or pressStart, and reason absent (null) or in-use |
| `inUse` | Unavailable, running, reason in-use and positive time left |
| `unverified` | Everything else, including offline machines, faults, missing service fields and conflicting signals |

The first three groups accept `inService: true` or `inService: null`. An explicit null is neutral, so the other fields determine the group. A missing service field, `inService: false`, an offline status or a fault always sends the machine to `unverified`. The UI distinguishes unknown readings from reported faults.

The dashboard and mock history count only `available`. A zero-minute timer can occur before a cycle starts or while laundry awaits pickup. The potentially available category is a hypothesis for future evaluation. Even an available reading describes a snapshot, and cached readings can be stale.

## Tune the simulation

Edit `server/.env` and restart the backend. Each numeric setting accepts integers from 1 to 500. Invalid values use the defaults.

| Setting | Default | Basis |
| --- | ---: | --- |
| `MOCK_WASHERS` | 24 | Existing washer sample |
| `MOCK_DRYERS` | 24 | Assumed equal count, no hall dryer count was available |
| `MOCK_WASH_MINUTES` | 35 | Assumed cycle length |
| `MOCK_DRY_MINUTES` | 45 | Dryer profile in the existing sample |

`services/mock.ts` keeps one array of machines and the last simulated minute in memory. The first read plays through three hours of activity. Later reads advance both groups only by elapsed minutes. Closing the browser doesn't pause the simulated clock. Restarting Node resets the room. No background task, upstream request or fallback to live data runs in mock mode.

Each free machine has a chance of a new load every minute. `demandAt` uses America/New_York local time, with quiet early mornings, busier afternoons, peak evenings and a 1.5× weekend multiplier. These are assumptions for exercising graphs. Change the probabilities in `mockOptions` or `demandAt` to experiment.

A load takes one minute to start. After the cycle, pickup usually takes 1–4 minutes. One quarter of loads wait 10–45 minutes. A completed load still reports `in-use` with zero minutes remaining. An occasional offline machine returns after 2–6 hours. `services/mockResponse.ts` converts those internal states to the sample's JSON format with synthetic identifiers.

## Generate mock history

From `server`, run the following PowerShell command with a new output filename.

```powershell
npm.cmd run --silent history:mock -- 7 | Out-File -Encoding utf8 -NoClobber mock-history.ndjson
```

The optional argument is 1–365 days (default 7). Each line is a JSON snapshot with `source` set to `mock`, UTC `recordedAt`, available counts and total counts. Seven days produce 2,016 rows at five-minute intervals. Convert timestamps to America/New_York for local graphs. This script advances an independent mock clock even if the backend is configured for live data. It only writes to stdout.

The PostgreSQL files are empty placeholders. No database writes occur. When adding persistence, keep a separate development database for synthetic snapshots, preserve the source on every row, and reject mock rows in the production writer. A future scheduled collector can call the same provider and store the counts with a timestamp.

## Authorized live use

Keep mock mode until authorization covers the intended endpoints and request frequency. Only the exact value `live` selects the upstream provider. Missing, empty or unrecognized values choose mock even when URLs exist.

After authorization, set `WASHER_API_URL` and `DRYER_API_URL` in the private `server/.env`, set `DATA_SOURCE=live`, clear any shell override with `Remove-Item Env:DATA_SOURCE -ErrorAction SilentlyContinue`, and restart. Startup immediately requests washers. Dryers are requested when first read. Missing URLs cause an error for that group. Switch back to `mock` and restart to resume offline work.

`services/poller.ts` caches each group for five minutes. HTTP errors and invalid payloads preserve the previous good response if present. A rejected network request or JSON parse reaches the route's 503 handler. Concurrent requests and failed refreshes can trigger additional attempts. The cache does not enforce a strict rate limit.

## Checks

From the repository root with both sets of dependencies installed, run

```powershell
npm.cmd --prefix server test
.\server\node_modules\.bin\tsc.cmd -p server --noEmit
.\server\node_modules\.bin\tsc.cmd -p frontend --noEmit
npm.cmd --prefix frontend run build
```

Backend tests use a controlled clock, local HTTP and stubbed live responses. The previous implementation in `archive/old-api` is reference material only.
