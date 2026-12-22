# Tracker Backend

Express + TypeScript + MongoDB (Mongoose).

```sh
cp .env.example .env   # set MONGODB_URI (API_TOKEN optional locally)
npm install
npm run dev
npm run check          # typecheck + tests + build
```

Endpoints (`mode` = `cycle` | `quarter`):

- `GET /api/health` — 200 when MongoDB is connected, 503 otherwise (no auth).
- `GET /api/data/:mode` → `{ data, version }` or 404.
- `PUT /api/data/:mode` with `{ data, version }` → `{ data, version }`; `version` must be the
  one last read (0 if none), otherwise 409 `{ current }` (optimistic locking).

`/api/data` requires `Authorization: Bearer <API_TOKEN>` when `API_TOKEN` is set (always in
production). On Render the token is generated automatically (see `render.yaml`); enter it once
in the app via the "Sync key" banner.

Frontend: set `VITE_API_URL=http://localhost:4000` in `TrackerFrontend/.env.local`.
localStorage stays as the local cache; the app syncs with the server on start, after edits and
when the tab becomes visible again.
