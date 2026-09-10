# Howard Hall Laundry Dashboard

React + TypeScript dashboard with a Node.js / Express API that fetches live machine statuses from both CSC GO laundry rooms. Washer and dryer sections show available, busy, offline, and out-of-service machines, with available machines first.

## Live Dashboard

Existing deployed dashboard: [Dorm Laundry Tracker](https://howard-hall-laundry.onrender.com/).
The local TypeScript migration is separate from that deployment.

## Run locally

Use Node.js 22.12+ (Node 24 works). From the repo root:

```sh
npm install
npm run dev
```

Open http://localhost:5173. This runs Vite on port 5173 and Express on port 3001. Vite forwards `/api` requests to Express. Ctrl+C stops both.

On Windows PowerShell, use `npm.cmd install` and `npm.cmd run dev` if execution policy blocks `npm`.

The page loads immediately and requests updated statuses every **15 seconds**, without a full page reload. Requests do not overlap, and polling is cleaned up on unmount. A timestamp shows the last successful snapshot. Browser timers may be throttled in background tabs.

Express requests both rooms concurrently with 10-second timeouts. Concurrent callers share the in-flight fetch; completed snapshots are not cached. The browser times out at 12 seconds. If either room fails, the API returns HTTP 503; the dashboard preserves the last snapshot and marks it as potentially out of date while retrying on the next tick.

## Project structure

- `client/src/App.tsx`: dashboard composition and update timestamp.
- `client/src/components/`: typed machine cards and washer/dryer sections.
- `client/src/hooks/useMachines.ts`: 15-second polling, loading, and errors.
- `client/src/api/machines.ts`: HTTP client and response validation.
- `client/src/types.ts`: shared frontend machine and snapshot types.
- `client/tsconfig.json`: strict TypeScript configuration.
- `server/src/app.js`: Express routes and compiled frontend hosting.
- `server/src/services/csc.js`: room IDs and upstream HTTP requests, also used by the CLI.
- `server/src/services/machines.js`: live data normalization and concurrent request sharing.
- `server/test/`: offline tests with mocked upstream data.

## API

`GET /api/health` reports server health. `GET /api/status` returns:

```json
{
  "source": "live",
  "updatedAt": "2026-09-09T12:00:00.000Z",
  "machines": [
    { "id": "room-id:machine-id", "number": 380, "type": "washer", "status": "available", "minutesRemaining": null }
  ]
}
```

Types are `washer` or `dryer`; statuses are `available`, `busy`, `offline`, or `error`. Remaining minutes are numeric or null. Offline and error states take precedence over availability.

**Status observation (pending investigation):** The project owner cross-checked some machines reported as `in-use` by the API against the official CSC GO app, which displayed **0 mins remaining**. These may be completed cycles awaiting a reset, but that explanation is not yet confirmed. Current behavior remains unchanged: these machines are shown as busy, with zero remaining minutes normalized to null. Do not infer availability from zero minutes alone; this ambiguity should also be considered before interpreting busy statuses as active usage in future historical graphs.

Firestore integration is available for manual snapshots; scheduled history collection is not enabled. You can connect your future backend through `server/src/services/machines.js` while keeping this response contract.

## Terminal script

```sh
npm run laundry:check
node server/scripts/check-laundry.js --json
```

The first command prints one live snapshot in tables; the second prints complete upstream JSON payloads. Neither needs a running web server. Failed rooms produce errors and a nonzero exit code while the other room is still checked.

## Verify and build

```sh
npm test
npm run typecheck --workspace client
npm run build
npm start
```

The build runs TypeScript checks before Vite compilation. After building, Express serves the compiled dashboard at http://127.0.0.1:3001. `PORT` changes the Express port; also update `client/vite.config.js` when changing it in development.

## Legacy Flask reference

The Python app remains available independently on port 5000:

```sh
python -m pip install -r requirements.txt
python app.py
python -m unittest discover -s tests -v
```

## Firebase / Firestore: local development only

Firestore currently runs only on your computer using the Firebase emulator and
`demo-laundry-dashboard`. No cloud database is created, billing is not enabled,
and the server rejects cloud project IDs and nonlocal emulator addresses. The
existing cloud project alias is retained for future setup but is not used by the app.

`server/.env` is configured locally; `server/.env.example` has the same nonsecret
settings. Firebase Admin runs only on the server. Firestore rules deny direct
client reads and writes; the React app communicates with Express. The emulator
binds to localhost and is a development tool, not a production security boundary
against other programs on your own computer.

With the Firebase CLI and Java 21+ installed, run:

```powershell
npm.cmd run firebase:emulators
```

In a second terminal:

```powershell
npm.cmd run firebase:check
npm.cmd run snapshot:save
```

The check reads the database. The save command fetches both laundry rooms and
writes one document to `laundrySnapshots`, containing a `capturedAt` timestamp
and normalized machines. There are no writes on dashboard refresh and no
scheduled collector yet. Emulator data is temporary and disappears on shutdown.
The existing zero-minute/in-use ambiguity also applies to saved snapshots;
raw API fields are not stored yet.

The emulator UI is at http://127.0.0.1:4000. See the
[Firebase emulator documentation](https://firebase.google.com/docs/emulator-suite/connect_firestore).
Cloud deployment and the existing `functions/` scaffold are not enabled.

Dependency note: npm reports six moderate advisories in Firebase Admin's
transitive dependencies. Its suggested full fix downgrades Firebase Admin to an
older major version, so no forced downgrade has been applied.
