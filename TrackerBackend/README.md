# Tracker Backend

Express + TypeScript + MongoDB (Mongoose).

```
cp .env.example .env   # set MONGODB_URI
npm install
npm run dev
```

Endpoints: `GET /api/health`, `GET /api/data/:mode`, `PUT /api/data/:mode` (`mode` = `cycle` | `quarter`).

Frontend: set `VITE_API_URL=http://localhost:4000` in `TrackerFrontend/.env.local`.
localStorage stays as the local cache; the server copy is loaded on start (if newer) and saved after edits.
