---
title: "Software Engineering – D5 Addendum"
subtitle: "Integration Plan: what changed during the real integration"
---

**Group:** 05 (frontend) · **Backend team:** Group 07 · **Course:** Software Engineering, Fall 2026 · **Instructor:** Prof. Shahid Manzoor

**Prepared by:** Muhammad Abdullah (BSDSF24A020), coordinator · **Date:** 2026-12-31

## 1. Why this addendum exists

D5 was written before we had worked with Group 07's backend code. It planned three endpoints (`POST /games`, `GET /games`, `GET /stats`) and a field mapping between our names and theirs.

When we actually did the integration, the plan didn't fit their backend. This addendum lists every point where the real integration is different from D5, and explains why. The original D5 PDF is not changed.

## 2. What we found in Group 07's backend

- Their backend is a full online platform: accounts, matchmaking, online games, chat, tournaments, leaderboard and admin.
- Their game model stores **3x3 online games only**, played through their own game engine.
- Our frontend also has **4x4 boards** and **local friend games**, and it has no login.

So there was no existing route that could store our finished games without changing how their platform works.

## 3. What we did instead

We **added** a small, separate set of routes to their backend. We did not change any of their existing routes, models, login code or settings.

The new routes accept our `GameRecord` exactly as the frontend creates it. Because the names are the same on both sides, the field mapping in D5 is no longer needed.

This kept the risk low for both groups:

- Group 07's existing features and tests are untouched. All 361 backend tests still pass.
- Our frontend only had to change its base URL and response parsing.

## 4. Differences from D5

| Topic | D5 planned | What we built |
| --- | --- | --- |
| Save a game | `POST /games` | `POST /api/v1/game-records` |
| Game history | `GET /games` | `GET /api/v1/game-records`, newest first |
| Statistics | `GET /stats` | `GET /api/v1/game-records/stats` exists, but the frontend calculates statistics itself from history |
| Field names | `idempotencyKey→request_id`, `boardSize→grid_size`, `mode→game_mode`, `result→outcome`, `winner→winner_symbol`, `completedAt→created_at` | No mapping. Backend stores `id`, `idempotencyKey`, `boardSize`, `mode`, `result`, `winner`, `humanSymbol`, `aiSymbol`, `completedAt`, `moves` |
| Duplicate save | Not specified beyond "no duplicates" | `Idempotency-Key` header is required and must match the record. New game → `201`, same key again → `200` with the saved record. `idempotencyKey` has a unique index in MongoDB |
| Response format | Plain JSON | Group 07's envelope: `{ "success": true, "data": … }`, errors as `{ "success": false, "error": { "code", "message" } }` |
| Cross-origin calls | Not covered | CORS on the new routes only, controlled by `CORS_ORIGIN` in the backend env |
| Login | None | None. The new routes are public, same as our D3 scope |

### Why statistics are calculated in the browser

The Statistics screen has to work offline and has to include games that are still waiting to be sent. If it called `GET /stats`, it would show wrong numbers whenever the backend is down or a game is still pending. So it uses the same history list as the History screen and the same `computeStatistics` function. The backend stats route gives the same numbers for saved games. It is there for other clients and for checking.

## 5. Changes to the D5 tasks

| D5 task | Status | Note |
| --- | --- | --- |
| I1. Finalize Component Integration Agreement | Done | Agreed on additive routes instead of changes to existing routes |
| I2. Review Backend Documentation | Done | Full backend audit in `integration_assignments/INTEGRATION_COORDINATION.md`, sections 2 and 3 |
| I3. Implement Frontend API Integration | Done, changed | Endpoints and envelope as in section 4. No field mapping layer |
| I4. Integrate Frontend and Backend | Done | `useGamePersistence` hook: restore, save, send once, offline queue, retry with backoff |
| I5. Deliver Frontend Component to Group 07 | Done | The frontend repository, README and code guide |
| I6. Verify Integration and Resolve Issues | Done | Live test with MongoDB by Muhammad Moawiz Sipra, final check by Muhammad Abdullah |

## 6. Issues found during integration, and fixes

1. **Backend came back, but pending games were not sent.** The browser only fires an `online` event when the network returns. If the network was fine and only the backend was down, nothing triggered a retry. Fixed by Muhammad Moawiz Sipra with a retry timer (PR #7).
2. **The retry timer could stack requests.** It retried every 2 s, while one request can take up to 5 s to time out, so requests overlapped against a dead backend. Fixed by Muhammad Abdullah: only one sync at a time, backoff from 2 s up to 30 s, and no retry while the browser is offline.
3. **"Pending sync" badge stayed on the History screen after the game was sent.** The screen loaded once and didn't know the sync had finished. Fixed by Muhammad Abdullah: History and Statistics now reload quietly when the pending count changes.

## 7. Evidence

- Live test with MongoDB (curl results, offline and backend-down flows): `integration_assignments/muhammad_moawiz_sipra_live_integration_report.md`
- Final verification on `main`: `final_tasks/FINAL_VERIFICATION.md`
- Backend route code: `backend/src/app/api/v1/game-records/`, `backend/src/lib/records/`, `backend/src/models/GameRecord.ts`, `backend/src/lib/api/cors.ts`
- Backend tests for these routes: `backend/tests/game-records.test.ts`

## Annex A. Changelog

| Version | Date | Change |
| --- | --- | --- |
| V1 | 2026-12-16 | Original D5 integration plan |
| V2 (this addendum) | 2026-12-31 | Endpoints changed to `/api/v1/game-records` and `/api/v1/game-records/stats`. Field mapping removed. Duplicate save returns `200`. Statistics calculated in the browser. Task status and integration issues added |
