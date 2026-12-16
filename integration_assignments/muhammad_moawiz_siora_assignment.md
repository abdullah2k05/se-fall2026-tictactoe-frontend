# Integration Assignment — Member 4

## 1. Assigned member

- **Name:** Muhammad Moawiz Siora
- **Student ID:** BSDSF24A036
- **Documented focus:** Testing and quality assurance, verification, backend/API concepts, debugging; FR-08 (Track Scores and Persist Results), FR-10 (Restore Session and Handle Offline State), NFR-PERF-03, NFR-PORT-01/02 in D3; QA role in D1.

## 2. Task title

**Backend compatibility layer, frontend API/persistence integration, and offline sync verification**

## 3. Objective

Make the existing frontend storage/API code compatible with a real deployed backend while preserving the local-first/offline behavior defined in D3. This means: (a) adapt the frontend API client to the backend's response envelope and a small, documented backend compatibility API for completed-game records, (b) implement the persistence hook that restores sessions, saves them, submits each finished game once, queues failures, and flushes when online, and (c) prepare/prove the minimal backend compatibility endpoints with tests. This task is the bridge between the existing `services`/`state` logic and the new UI.

## 4. Current situation

### Frontend (verified)

- `src/domain/types.ts` defines `GameRecord` with fields: `id`, `idempotencyKey`, `boardSize` (3 or 4), `mode` (`friend` or `ai`), `result` (`win` or `draw`), `winner` (`X`, `O`, or `null`), `humanSymbol`, `aiSymbol` (`X`/`O`/`null`), `completedAt` (ISO), `moves` (`{index,row,col,symbol}[]`), optional `pending`.
- `src/state/gameReducer.ts` exposes `GameState` and `GameAction`; `state.lastCompleted` is the one `GameRecord` produced when a session ends; `session.resultRecorded` prevents duplicate records on restore.
- `src/services/cache.ts` already validates/caches `{version:1, session, history, pending}` in `localStorage` key `ttt.cache.v1`, returns `{data, reset}` from `readCache()`, supports `writeCache(partial)`, `upsertRecord`, `removeRecord`, `mergeRecords`, `parseRecord`, `parseSession`. **Do not change the cache format/version.**
- `src/services/apiClient.ts` currently exports `DEFAULT_API_BASE`, `isBackendConfigured(base?)`, `fetchHistory(base?) => Promise<HistoryResult>`, `submitGame(record, base?) => Promise<SubmitResult>`, `flushPending(base?) => Promise<FlushResult>`, `browserOnline()`, `SubmitResult`, `FlushResult`.
- Current client expects raw JSON from `GET ${base}/games` (array or `{games|records}`) and `POST ${base}/games` with `Idempotency-Key`; it treats HTTP 409 as persisted, queues failures in `pending`, retries with 5 s `AbortSignal.timeout`, and falls back to cache. Existing tests in `src/services/apiClient.test.ts` assert those URLs/behaviors.
- There is **no `.env.example`** in the frontend repo and `VITE_API_URL` is undocumented in README.
- No hook exists yet to restore the cache on app load, persist active sessions, or submit `state.lastCompleted`. The UI members are building views against the hook contract below.

### Actual backend (`backend/`, Group 07 Next.js app; from `backend.zip`)

- Next.js 16 App Router + TypeScript + MongoDB/Mongoose + Zod; API base `/api/v1`; success envelope `{ success: true, data }`; failure envelope `{ success: false, error: { code, message, details? } }` via `src/lib/api/response.ts` and `withApiHandler`; error codes/statuses in `src/lib/api/errors.ts`.
- Existing API is a full game platform: auth (`/auth/guest`, `/auth/login`, `/auth/register`, `/auth/2fa/verify`, etc.), games (`POST /games` creates an online/AI game; `POST /games/join`; `GET /games/{id}`; `POST /games/{id}/moves`; `POST /games/{id}/resign`), AI (`/ai/move`, `/ai/hint`), matchmaking, chat, tournaments, admin, `GET /users/me`, `GET /users/me/games`, `GET /leaderboard`.
- Most game/history routes require the signed `ttt_session` cookie (`requireUser` / `requireSessionUserId`). Calls from a separate Vite origin face cookie `SameSite=Lax` + no CORS headers/OPTIONS handling; the backend's own client uses `credentials: "same-origin"` against relative `/api/v1`.
- Backend rules/models are **3x3 only**: `src/lib/game/engine.ts` has 9-cell boards and 3-in-a-row lines; `src/models/Game.ts` stores mode `online|ai`, board 9 cells, moves `{cell,mark,at}`, result `X|O|draw`; `playMove` requires auth and enforces a 30 s turn clock. The model comment states same-screen/local games are never stored. Guests are excluded from stats (`recordGameResult` filters `isGuest`).
- Backend exposes **no** `GET /games` list, no generic `POST /games` completed-record endpoint (its POST creates a live game), no `GET /stats`, no idempotency-key handling for record submission, and no endpoint accepting the frontend `GameRecord` shape or 4x4/local games.
- Backend tests use Vitest with `@` alias; scripts `npm test`, `npm run typecheck`, `npm run lint`, `npm run build`. Backend `CONTRIBUTING.md` requires feature branches and PRs into protected `main` (never direct pushes) and release PRs to `production`.

### Integration decision for this task

Keep the frontend's D3 contract (`GameRecord`, `POST` completed game, `GET` history, `GET` stats, offline pending queue) and add a small, additive **backend compatibility API** under `/api/v1/game-records` plus `/api/v1/game-records/stats` for the frontend. Do not modify existing backend game/auth routes or their semantics. The frontend client must preserve full offline fallback if the compatibility API/deployment is unavailable. The coordinator must approve/deploy the backend patch (or submit it to the backend repository); the frontend work in our repository is mandatory.

## 5. Scope of work

### A. Frontend API client adaptation — `src/services/apiClient.ts`

Preserve all existing exported names, types, and return semantics (`fetchHistory`, `submitGame`, `flushPending`, `isBackendConfigured`, `browserOnline`, `DEFAULT_API_BASE`, `SubmitResult`, `FlushResult`) so UI code and existing callers remain compatible. Update internals:

1. **Base URL:** keep `VITE_API_URL` (trim trailing slashes). Document that it points at the compatibility API base, e.g. `http://localhost:3000/api/v1`; empty string means local-only mode (no fetch calls). Add root `.env.example` with commented `VITE_API_URL=http://localhost:3000/api/v1`. Do not commit `.env.local`.
2. **Endpoints:** use `${base}/game-records` for `GET` history and `POST` record submission (replace `${base}/games`).
3. **Envelope handling:** unwrap backend `{success:true,data}` responses. For list responses accept `data.records`, `data.games`, or an array (keep tolerant parsing used by tests). For `success:false`, treat as an error (throw or fall back according to existing history/submit logic). Keep `parseRecord` validation so malformed records are skipped/defaulted exactly as before.
4. **POST semantics:** send `Content-Type: application/json`, `Accept: application/json`, `Idempotency-Key: record.idempotencyKey`, body = record without client-only `pending` (or with `pending:false`; backend ignores unknown/derived fields). Treat HTTP 200/201 success; 409 duplicate also counts as persisted (existing behavior). Validate returned record with `parseRecord` and fall back to submitted record if response shape is unexpected. Continue queueing into `pending` on network/non-2xx errors and removing on success/409.
5. **GET semantics:** on success cache records (`writeCache({history: records})`) and merge still-pending records marked `pending:true`, returning `source:'server', complete:true`. On failure return cached+merged records with `source:'cache', complete:false`. Without base return `source:'local', complete:true`.
6. **Timeout/retry:** keep 5 s timeout; `flushPending` submits pending records in order, stops at first failure, and returns `{synced, remaining}`. Do not loop infinitely or hammer the backend.
7. **Tests:** update/extend `src/services/apiClient.test.ts` for new `/game-records` URLs, envelope unwrapping, `success:false`, 409 duplicate, malformed response fallback, offline queue/flush, and unchanged local-only behavior. Keep ≥80% branch coverage for `src/services/**` (Vitest coverage threshold).

### B. Persistence hook — `src/hooks/useGamePersistence.ts`

Create exactly this contract for Member 1's `App.tsx`:

```ts
import type { Dispatch } from 'react';
import type { GameState, GameAction } from '../state/gameReducer';

export interface PersistenceStatus {
  ready: boolean;          // true after initial cache read and restore dispatch have been initiated
  online: boolean;
  syncing: boolean;
  cacheReset: boolean;     // corrupt/outdated cache was reset on startup
  pendingCount: number;    // records still queued
  lastError: string | null;
}

export function useGamePersistence(
  state: GameState,
  dispatch: Dispatch<GameAction>,
  options?: { baseUrl?: string },
): PersistenceStatus;
```

Required behavior:

- On mount (once): read cache via `readCache()`; if `reset` true expose `cacheReset`; if cached `session` exists dispatch `{ type: 'restore', session }` (the reducer handles resultRecorded/idempotent record generation); call `fetchHistory()`/`flushPending()` as appropriate; update `pendingCount`; mark `ready` true after startup restore attempt. Be careful with React 19 StrictMode double effects and cleanup/unmount; do not duplicate restore/submission effects.
- Save active `state.session` to cache whenever it changes using `writeCache({ session })` (including `null` when cancelled/new game). Keep existing history/pending sections.
- When `state.lastCompleted` changes to a new non-null record, submit it with `submitGame(record, baseUrl)` **once per record id**. If submission returns `persisted:false`, the record must remain in cache `pending` and `lastError`/pending state should reflect it; on success update pending count. Idempotency key + server uniqueness must protect duplicates across refresh/retry. Do not submit incomplete/non-record sessions.
- Listen to browser `online`/`offline` events; when online, flush pending records and refresh history as appropriate; update `online` from `browserOnline()` and actual listen availability (jsdom-safe guards for `window`). Avoid state updates after unmount.
- Expose `syncing` while flush/submission is in progress, `lastError` as a short user-safe message (never secrets/payload dumps), `pendingCount` from cache.
- Do not call `submitGame` inside views; this hook is the single persistence/submission controller used by `App.tsx`.
- Add `src/hooks/useGamePersistence.test.tsx` (or `.test.ts` + renderHook) covering: restore session + cacheReset; writes session; submits `lastCompleted` once; offline queue + pendingCount; flush on online; duplicate restore/effect safety; error message. Use mocked fetch/service or real cache in jsdom with cleanup.

### C. Backend compatibility patch (additive; coordinate before deployment)

The backend snapshot is in the repository folder `backend/` (extract from committed `backend.zip` if not present; never commit `node_modules`, `.env.local`, or the whole extracted snapshot accidentally without coordinator instruction). Add new files only, following backend conventions (Zod, `withApiHandler`, `ok`, `ApiError`, Mongoose model):

1. `backend/src/models/GameRecord.ts` — Mongoose schema matching frontend `GameRecord` persisted fields:
   `id` (string, required/unique maybe), `idempotencyKey` (string required unique index), `boardSize` (enum 3|4), `mode` (enum friend|ai), `result` (enum win|draw), `winner` (enum X|O or null), `humanSymbol` (X|O), `aiSymbol` (X|O or null), `completedAt` (Date/ISO string required), `moves` array of `{index:number,row:number,col:number,symbol:'X'|'O'}` with `_id:false`, timestamps optional. Validate consistency in schema/service.
2. `backend/src/lib/records/schema.ts` — Zod schema validating the frontend GameRecord body/`Idempotency-Key` shape: nonempty id/idempotencyKey, boardSize 3|4, mode friend|ai, result win|draw, `winner` is null for draw and X/O for win (and must be a valid symbol), `humanSymbol`, optional/null `aiSymbol`, valid ISO `completedAt`, moves array bounded by board size, index/row/col nonnegative integers in board range and consistent with boardSize, symbol X/O, no duplicate cells/overlong move sequences if reasonable. Reject malformed payloads with `VALIDATION_ERROR` via existing `ApiError`/response handling.
3. `backend/src/lib/records/service.ts` — create record idempotently, list records newest first (`completedAt` desc, fallback `createdAt`), map stored doc to exact frontend `GameRecord` JSON (no extra incompatible fields, no `pending`). Duplicate `idempotencyKey` returns existing record (idempotent) rather than failing; handle Mongo duplicate-key race (`E11000`) by fetching existing. List response `ok({ records: [...] })`.
4. `backend/src/lib/records/stats.ts` — pure `computeRecordStats(records)` matching frontend `computeStatistics`: `played`, `wins` (winner === humanSymbol), `losses` (winner non-null and !== humanSymbol), `draws` (winner null), `winRate` percent rounded to one decimal (0 when empty), `bySymbol: { X: {...}, O: {...} }` with same fields per symbol. Unit test it.
5. `backend/src/lib/api/cors.ts` — small helper for the new records routes only: read `CORS_ORIGIN` env (comma-separated allowlist, or `*`), set `Access-Control-Allow-Origin` for matching request Origin, `Access-Control-Allow-Methods: GET,POST,OPTIONS`, `Access-Control-Allow-Headers: Content-Type, Idempotency-Key, Accept`, `Vary: Origin`; `OPTIONS` returns 204. Do not weaken auth/cookie behavior or add CORS to existing routes.
6. `backend/src/app/api/v1/game-records/route.ts`:
   - `POST` — no auth cookie required (matches D3 no-auth FR-08/FR-10 contract); require/validate `Idempotency-Key` header (fallback to body `idempotencyKey` if absent? Prefer require header and validate equality; keep contract clear); create or return existing record; `ok(record, 201)` for new, `ok(existing, 200)` for duplicate; wrap with `withApiHandler`; call `connection()` if needed for request-time.
   - `GET` — no auth; return `ok({ records })` newest first; `connection()` at request time; support optional pagination only if kept simple/compatible (frontend expects full list or records; document shape in completion report). Use CORS helper including `OPTIONS`.
   - Add `OPTIONS` export if needed with 204 + CORS headers.
7. `backend/src/app/api/v1/game-records/stats/route.ts` — `GET` returns `ok(computeRecordStats(records))`; CORS helper; no auth.
8. `backend/.env.example` — add documented `CORS_ORIGIN=http://localhost:5173` (and mention comma-separated origins / `*` for public local dev); do not commit real secrets.
9. `backend/tests/game-records.test.ts` — unit tests for schema validation (valid 3x3/4x4/friend/ai records, malformed fields, win/draw winner consistency, move bounds), stats aggregation including empty/0% and bySymbol, idempotent mapping/service pure functions if separable; follow existing backend Vitest/node conventions. Do not require a live MongoDB for unit tests. If backend dependencies are not installed in `backend/`, report that instead of silently modifying lockfiles.
10. Coordinate with coordinator before committing backend files to the frontend repo or submitting a PR/ fork to the Group 07 backend repository. Do not modify existing backend routes, models, auth code, or configs beyond the `.env.example` addition. If the backend cannot be deployed for verification, provide the exact patch/commit and document the limitation; the frontend code and mocked/unit tests must still be complete.

## 6. Relevant files

Inspect:

- `src/domain/types.ts`, `src/services/cache.ts`, `src/services/apiClient.ts`, `src/services/apiClient.test.ts`
- `src/state/gameReducer.ts` (`GameState`, `lastCompleted`, `restore`, `resultRecorded`)
- `src/services/cache.test.ts`, `src/state/gameReducer.test.ts`
- `vite.config.ts`, `tsconfig.json`, `.gitignore`, `README.md`
- `backend/README.md`, `backend/package.json`, `backend/src/lib/api/{errors,response,client,endpoints}.ts`, `backend/src/lib/env.ts`, `backend/src/lib/db/mongodb.ts`, `backend/src/models/Game.ts`, `backend/src/lib/game/engine.ts`, `backend/src/lib/games/service.ts`, `backend/src/lib/games/types.ts`, `backend/src/lib/stats/record.ts`, `backend/src/app/api/v1/games/route.ts`, `backend/tests/*` examples, `backend/CONTRIBUTING.md`

Create/modify (frontend, mandatory commits in our repo):

- `src/services/apiClient.ts`
- `src/services/apiClient.test.ts`
- `src/hooks/useGamePersistence.ts` (new)
- `src/hooks/useGamePersistence.test.tsx` (new)
- `.env.example` (new root file)

Backend patch (in `backend/` working copy for coordinator/backend PR, not mixed with frontend files):

- `backend/src/models/GameRecord.ts` (new)
- `backend/src/lib/records/schema.ts`, `service.ts`, `stats.ts` (new)
- `backend/src/lib/api/cors.ts` (new)
- `backend/src/app/api/v1/game-records/route.ts` (new)
- `backend/src/app/api/v1/game-records/stats/route.ts` (new)
- `backend/tests/game-records.test.ts` (new)
- `backend/.env.example` (add CORS_ORIGIN documentation only)

## 7. Expected changes

- Frontend `apiClient.ts` uses the new `/game-records` compatibility endpoints and backend envelope while preserving all existing offline/local fallback behavior, public exported API, and cache format.
- Frontend `useGamePersistence` restores session on startup, saves session changes, submits completed records exactly once/idempotently, queues offline records, flushes on reconnect, exposes status, and is tested.
- Root `.env.example` documents `VITE_API_URL`.
- Backend compatibility API (new files only) accepts/validates/stores/lists `GameRecord` and computes stats, with CORS for cross-origin Vite dev; unit tests cover validation/stats/idempotency and follow backend conventions.
- Existing 88 tests remain passing; new service/hook tests pass. Backend test results reported if runnable.

## 8. Dependencies

- **No hard blocker to start:** you can implement frontend `apiClient.ts`, `useGamePersistence.ts`, tests, and `.env.example` immediately.
- **Member 1** depends on your exact hook contract/signatures above for `src/App.tsx` wiring; do not change the contract without notifying the coordinator and Member 1.
- **Member 2/3** depend on the existing exported function signatures/types of `apiClient.ts` (`fetchHistory`, `submitGame`, `flushPending`, `HistoryResult`, etc.) staying stable; preserve them.
- **Backend deployment:** the backend compatibility endpoints must be accepted/deployed by the coordinator/Group 07 backend before live cross-origin integration can be verified. Do not block frontend commits on deployment; report the patch/PR and test results clearly.
- **Member 1** owns `.env` usage in the app shell; only add `.env.example`, not `.env.local`.

## 9. Restrictions

- Do **not** modify `src/domain/**`, `src/ai/**`, `src/state/**`, `src/services/cache.ts`, views, `App.tsx`, `main.tsx`, global styles, `package.json`, `package-lock.json`, `vite.config.ts`, or `tsconfig.json` without coordinator approval.
- Do **not** change the cache schema/version or delete existing cache migration/validation logic.
- Do **not** add dependencies; use existing fetch/AbortSignal, Mongoose, Zod, Vitest.
- Do **not** use mock data in production paths; tests may mock fetch/service behavior. Preserve real offline queue/fallback.
- Do **not** modify existing backend routes/models/auth/config files; only add the new compatibility files and `.env.example` line described above.
- Do **not** commit secrets (`SESSION_SECRET`, Mongo URI, etc.), `.env.local`, `node_modules`, or the whole unzipped backend snapshot without coordinator instruction.
- Do **not** edit existing tests except `src/services/apiClient.test.ts` which you own for the changed URLs/envelope; add new tests otherwise.
- Do **not** push directly to protected `main`/`production` in either repository; use feature branches and PRs.

## 10. Acceptance criteria

1. `npm test` passes all existing 88 tests plus new `apiClient`/hook tests; services coverage remains at/above the 80% branch threshold; `npx tsc --noEmit` passes (full build once UI exists).
2. With `VITE_API_URL` empty, all operations stay local (`source:'local'`), no fetch occurs, history/pending flows unchanged.
3. With a configured backend base, `fetchHistory` sends `GET <base>/game-records`, unwraps `{success:true,data}`/`{records}`/array, caches parsed records, merges pending, returns server/cache/local result correctly; failures fall back to cached history with `complete:false`.
4. `submitGame` sends `POST <base>/game-records` with `Idempotency-Key`, accepts 200/201/409, validates returned record, updates cache, and queues failed submissions in `pending`; `flushPending` resends in order and stops on first failure.
5. `useGamePersistence` restores a cached session on mount and reports `ready`/`cacheReset`, persists session changes, submits each completed `lastCompleted` record once with offline queueing, flushes pending on reconnect, tracks pending count/syncing/lastError, and cleans up listeners/effects safely under StrictMode/unmount.
6. Backend compatibility patch includes validated `POST/GET /api/v1/game-records` and `GET /api/v1/game-records/stats`, idempotent create/list mapping exactly matching frontend `GameRecord`, CORS/OPTIONS support configured by `CORS_ORIGIN`, no auth requirement for these record endpoints, and unit tests for validation/stats/idempotency. Existing backend tests unaffected.
7. `.env.example` documents `VITE_API_URL` and backend `.env.example` documents `CORS_ORIGIN`; no secrets committed.
8. No unrelated files or existing functionality changed; no new dependencies.

## 11. GitHub contribution

- Inspect current branch/working tree first (`git status`, `git branch -a`, `git log --oneline -5`).
- Create a feature branch from up-to-date `main`, for example `feature/backend-integration`:
  ```bash
  git checkout main && git pull
  git checkout -b feature/backend-integration
  ```
- Commit frontend files with a Conventional Commit message, e.g.:
  `feat(services): integrate backend records API and persistence hook`
- Add backend patch files in a separate commit (or separate backend fork/branch/PR as coordinator directs) with a clear message; do not mix backend snapshot noise.
- Push feature branch(es) and open PRs into `main` according to each repository's workflow. Do not merge directly or push to protected `main`/`production`.
- Provide the coordinator with the exact commands/tests and deployment prerequisites (env vars `VITE_API_URL`, `CORS_ORIGIN`, backend compatibility route deployment).

## 12. Completion report

Report to coordinator:

- branch(es), commit hash(es), PR link(s); separate frontend vs backend patch,
- files changed/added,
- API contract implemented (URLs, request/response envelope, 409/idempotency behavior, CORS config),
- hook behavior and edge cases covered,
- commands run and results (`npm test`, `npm run test:coverage`, `npx tsc --noEmit`, backend `npm test` if dependencies available, curl/manual verification if backend deployed),
- backend deployment prerequisites/blockers and any mismatch discovered,
- remaining issues/limitations.

## Coding-agent instructions

### Before coding

- Inspect the project structure and read `src/domain/types.ts`, `src/services/cache.ts`, `src/services/apiClient.ts`, `src/services/apiClient.test.ts`, `src/state/gameReducer.ts`, `src/state/gameReducer.test.ts`, `backend/README.md`, `backend/src/lib/api/*`, `backend/src/lib/games/types.ts`, `backend/src/lib/games/service.ts`, `backend/src/models/Game.ts`, `backend/src/lib/game/engine.ts`, `backend/src/lib/api/response.ts`, `backend/CONTRIBUTING.md`, and `backend/package.json`.
- Read this entire assignment file and confirm the actual frontend/backend contracts from source; do not assume the docs match code.
- Check Git branch and working tree (`git status`, `git branch -a`, `git log --oneline -5`); do not overwrite existing or untracked work (`backend/`, `backend.zip`, deliverables, docs).
- If `backend/` is missing, extract `backend.zip` using `unzip`/`python3 -m zipfile` into a working location; do not commit the entire extracted snapshot unless the coordinator explicitly asks.

### During implementation

- Work only in the assigned frontend files and the new backend compatibility files.
- Follow existing coding conventions and architecture: strict TypeScript, Zod validation at trust boundaries, small pure functions, existing cache/response/error utilities; no unnecessary dependencies.
- Preserve all existing exported service function names/types/semantics and cache format; preserve offline fallback and idempotency.
- Do not modify existing backend routes/models/auth; do not weaken security/validation; no secrets in code or env examples.
- Do not use mock data as a substitute for real integration; tests may mock fetch but production code must perform real API calls when configured.
- Handle loading/pending/syncing/error/offline/online and malformed payload states; keep error messages user-safe.
- Do not modify another member's UI files; coordinate shared contracts through the coordinator.

### After implementation

- Run relevant tests, typecheck, coverage, and build (`npm test`, `npm run test:coverage`, `npx tsc --noEmit`, `npm run build` where possible; backend tests in `backend/` if deps available). Fix issues introduced by your changes.
- Review `git diff` and ensure only intentional files are staged; do not commit unrelated modifications, secrets, generated artifacts, or `node_modules`.
- Commit with meaningful Conventional Commit messages and push feature branch(es)/open PRs per repository workflow (no direct protected-branch pushes).
- Report modified files, implemented functionality, checks performed, and any remaining blockers/deployment requirements.
