# Previous API reference

Saved before clearing the application. These files are reference material; no app is configured at the project root.

- `server/src/app.js`: Express routes `GET /api/health` and `GET /api/status`.
- `server/src/services/`: upstream laundry requests, machine formatting, and snapshots.
- `server/src/firebase.js`: Firebase connection code.
- `server/scripts/` and `server/test/`: scripts and tests for the previous API.
- `app.py`: older Flask routes `GET /` and `GET /api/status`.
- `laundry.py`: older Python laundry client.
- `client/src/api/machines.ts`: previous frontend API client.
- `functions/`: previous Firebase Functions scaffold.

Environment files stay at their original project paths, outside this archive, and are ignored by Git. Dependency folders are not archived.
