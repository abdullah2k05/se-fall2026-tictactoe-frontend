# Live Integration Report — Muhammad Moawiz Sipra (BSDSF24A036)

**Date:** 2026-12-31
**Task:** D5 / I6 — Verify Integration and Resolve Issues (`final_tasks/moawiz_sipra.md`)
**Branch:** `sipra/live-integration` (created from `origin/main` at `0cb1a21`)

## Environment

- **Database:** MongoDB Atlas, database `tictactoe_dev` (`MONGODB_URI` hidden; `backend/.env.local` never committed).
- **Node:** `v22.18.0`; **npm:** `10.9.3`.
- **Backend:** Next.js `16.4.6` (Turbopack), `http://localhost:3000`, `APP_ENV=development`, `CORS_ORIGIN=http://localhost:5173`.
- **Frontend:** Vite `6.4.6`, `http://localhost:5173`, root `.env.local` with `VITE_API_URL=http://localhost:3000/api/v1`.
- **Backend source:** `backend.zip` extracted without overwriting committed compatibility files (`EXTRACTED=242 SKIPPED=1`; `git diff --stat -- backend/src backend/tests backend/.env.example` = empty).

## Step 3 — Backend checks with curl

All outputs below are from the live Atlas-backed backend; connection strings and secrets are omitted.

### `GET /api/v1/health`
```json
{"success":true,"data":{"status":"ok","environment":"development","version":"v1","commit":"local","database":"connected"}}
```

### `GET /api/v1/game-records` (before POST)
```json
{"success":true,"data":{"records":[]}}
```

### `GET /api/v1/game-records/stats` (before POST)
```json
{"success":true,"data":{"played":0,"wins":0,"losses":0,"draws":0,"winRate":0,"bySymbol":{"X":{"played":0,"wins":0,"losses":0,"draws":0,"winRate":0},"O":{"played":0,"wins":0,"losses":0,"draws":0,"winRate":0}}}}
```

### `POST /api/v1/game-records` (first, `Idempotency-Key: test-key-1`)
```text
HTTP 201 {"success":true,"data":{"id":"test-1","idempotencyKey":"test-key-1","boardSize":3,"mode":"friend","result":"win","winner":"X","humanSymbol":"X","aiSymbol":null,"completedAt":"2026-12-31T10:00:00.000Z","moves":[{"index":0,"row":0,"col":0,"symbol":"X"},{"index":3,"row":1,"col":0,"symbol":"O"},{"index":1,"row":0,"col":1,"symbol":"X"},{"index":4,"row":1,"col":1,"symbol":"O"},{"index":2,"row":0,"col":2,"symbol":"X"}]}}
```

### `POST /api/v1/game-records` (same key repeated)
```text
HTTP 200 {"success":true,"data":{"id":"test-1","idempotencyKey":"test-key-1","boardSize":3,"mode":"friend","result":"win","winner":"X","humanSymbol":"X","aiSymbol":null,"completedAt":"2026-12-31T10:00:00.000Z","moves":[{"index":0,"row":0,"col":0,"symbol":"X"},{"index":3,"row":1,"col":0,"symbol":"O"},{"index":1,"row":0,"col":1,"symbol":"X"},{"index":4,"row":1,"col":1,"symbol":"O"},{"index":2,"row":0,"col":2,"symbol":"X"}]}}
```

### `POST /api/v1/game-records` (broken body, `"boardSize":5`)
```text
HTTP 400 {"success":false,"error":{"code":"VALIDATION_ERROR","message":"boardSize: Invalid input","details":[{"code":"invalid_union","errors":[[{"code":"invalid_value","values":[3],"path":[],"message":"Invalid input: expected 3"}],[{"code":"invalid_value","values":[4],"path":[],"message":"Invalid input: expected 4"}]],"path":["boardSize"],"message":"Invalid input"}]}}
```

### `POST /api/v1/game-records` (missing `Idempotency-Key` header)
```text
HTTP 400 {"success":false,"error":{"code":"VALIDATION_ERROR","message":"Idempotency-Key header is required."}}
```

### `OPTIONS /api/v1/game-records` (CORS preflight)
```text
HTTP 204
access-control-allow-headers: Content-Type, Idempotency-Key, Accept
access-control-allow-methods: GET,POST,OPTIONS
access-control-allow-origin: http://localhost:5173
```

### `GET /api/v1/game-records` (after POSTs)
```json
{"success":true,"data":{"records":[{"id":"test-1","idempotencyKey":"test-key-1","boardSize":3,"mode":"friend","result":"win","winner":"X","humanSymbol":"X","aiSymbol":null,"completedAt":"2026-12-31T10:00:00.000Z","moves":[{"index":0,"row":0,"col":0,"symbol":"X"},{"index":3,"row":1,"col":0,"symbol":"O"},{"index":1,"row":0,"col":1,"symbol":"X"},{"index":4,"row":1,"col":1,"symbol":"O"},{"index":2,"row":0,"col":2,"symbol":"X"}]}]}}
```

### `GET /api/v1/game-records/stats` (after POSTs)
```json
{"success":true,"data":{"played":1,"wins":1,"losses":0,"draws":0,"winRate":100,"bySymbol":{"X":{"played":1,"wins":1,"losses":0,"draws":0,"winRate":100},"O":{"played":1,"wins":0,"losses":1,"draws":0,"winRate":0}}}}
```

### Step 3 checklist

- [x] health returns `success: true` (`database: "connected"`).
- [x] first POST returns **201**.
- [x] same POST again returns **200** with the same record; no duplicate in the DB.
- [x] broken body (`"boardSize":5`) returns 400 with `VALIDATION_ERROR`.
- [x] POST without the `Idempotency-Key` header is rejected (400 `VALIDATION_ERROR`).
- [x] GET lists records newest first; `/stats` counts match (verified again after all UI flows: 6 records, `played: 6, wins: 2, losses: 3, draws: 1, winRate: 33.3`).
- [x] CORS preflight works: 204 with `Access-Control-Allow-Origin: http://localhost:5173`.

## Step 4 — Frontend pointed at the backend

- [x] **Friend 3x3 + AI 4x4**: finished one friend 3x3 game (win) and one AI 4x4 game (draw). Both appeared in History, in MongoDB `GET /game-records`, and in Statistics. Final DB (newest first): `f9b00d30...#result` (friend 3x3, win X), `86473526...#result` (friend 3x3, win O), `6ed6f532...#result` (friend 3x3, win O), `97945df2...#result` (ai 4x4, draw), `cba304fa...#result` (friend 3x3, win O), `test-1` (curl seed, friend 3x3, win X). Final `/stats`: `played=6, wins=2, losses=3, draws=1, winRate=33.3`.
- [x] **Exactly one POST per finished game**: friend game emitted 1 POST (`cba304fa...#result`); AI game emitted 1 POST (`97945df2...#result`). React StrictMode did not duplicate submissions.
- [x] **Refresh mid-game / after win**: 4x4 AI game restored with the same session ID and 4 moves after mid-game reload; after finishing, a second reload kept the POST count at 1 (no second POST).
- [x] **Offline flow**: With DevTools-style network offline (`context.setOffline(true)`), header showed `Offline` and `Pending sync: 1`, and History showed `Pending sync` on the queued record. Switching back online flushed the record once to the server, `pending` went to 0, and there was no duplicate in MongoDB (2 POST attempts in Network: 1 failed with `net::ERR_INTERNET_DISCONNECTED` while offline, 1 successful 201 on reconnect). Short note in place of an attached screenshot: the offline pending state was verified via accessibility snapshot and `ttt.cache.v1` (`pending.length === 1`); a local screenshot was saved outside the repo at `C:\Users\User\AppData\Local\Temp\opencode\offline_pending.png` and is not committed.
- [x] **Backend down**: With the backend process stopped, History showed `Showing locally cached history.`, the app remained playable, and a finished friend game queued with header `Pending sync: 1`. **Found bug:** restarting the backend did **not** auto-sync while the browser stayed `Online` (no `online` event fires). **Fixed** in `src/hooks/useGamePersistence.ts` with a 2-second retry interval while pending records exist; test added in `src/hooks/useGamePersistence.test.tsx`. Re-verified live: pending went `1 → 0` automatically after restart, error banner cleared, and DB contained exactly one `f9b00d30...#result`.
- [x] **Local-only mode**: With `VITE_API_URL=` (empty) and Vite restarted, the app worked, History showed `Showing locally stored history.`, and the Network tab recorded **0** calls to `localhost:3000`.

### Out-of-scope UI note (reported, not modified)

After reconnecting from Offline, `src/views/HistoryView.tsx` can keep showing the stale `Pending sync` badge on the just-synced record until **Refresh history** is clicked or the view is remounted, because `useGamePersistence.sync()` writes the refreshed cache without notifying `HistoryView`'s local state. The header pending count goes to 0 immediately and MongoDB has no duplicate. `HistoryView.tsx` is outside the allowed files, so it was not changed.

## Bugs found and fixed

1. **Backend restart did not auto-sync pending records** (`src/hooks/useGamePersistence.ts`): added `SYNC_RETRY_MS = 2000` and an effect that calls `sync()` every 2 seconds while `count > 0`, clearing the timer when pending reaches 0. Added test `retries pending records automatically when the backend recovers` in `src/hooks/useGamePersistence.test.tsx`. Verified live in the backend-down/restart flow.
2. **Reported to coordinator (out of scope):** stale `Pending sync` badge in `src/views/HistoryView.tsx` after offline→online sync until manual refresh/remount.

## Verification commands

| Command | Result |
| --- | --- |
| `npm test` (root) | **PASS** — 12 files, 152 tests (includes new retry test) |
| `npx tsc --noEmit` (root) | **PASS** — exit 0 |
| `npm run build` (root) | **PASS** — built in 2.01s |
| `npm test` (`backend/`) | **PASS** — 42 files, 361 tests |

## Security and scope audit

- `git check-ignore -v .env.local` → `.git/info/exclude:8:.env.local`; `git check-ignore -v backend/.env.local` → `backend/.gitignore:34:.env*`.
- No `.env.local`, `MONGODB_URI`, password, or `SESSION_SECRET` is tracked, staged, or written in this report.
- Root `.gitignore` does not cover `.env.local`; it was not modified (scope lock). Local-only protection was added in `.git/info/exclude`.
- Tracked source changes are limited to `src/hooks/useGamePersistence.ts` and `src/hooks/useGamePersistence.test.tsx`, plus this report. The 242 files extracted from `backend.zip` remain untracked and are not committed.
