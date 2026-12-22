# QA / Testing Report — Muhammad Moawiz Sipra (BSDSF24A036)

## 1. Scope and environment

- **Branch:** `sipra/testing` (created from `main` at `6a00f70 muhammad_moawiz_sipra_assignment _work`).
- **QA scope:** `integration_assignments/muhammad_moawiz_sipra_testing_documentation.md` (203 lines); Group 05 frontend + Group 07 compatibility API verification. No production code or existing tests were modified.
- **OS / runtime:** Windows (win32), Node `v22.18.0`, npm `10.9.3`, Vite `6.4.6`, Vitest `3.2.7` (frontend), Vitest `5.0.5` / Next.js `16.4.6` (backend).
- **Frontend URL:** `http://localhost:5173/` (dev server smoke test only).
- **Backend / config:** `VITE_API_URL=` (empty in `.env.example`, local-only mode); `backend/.env.example` sets `CORS_ORIGIN=http://localhost:5173`; local `next start -p 3000` with `CORS_ORIGIN=http://localhost:5173` and no `MONGODB_URI`.

## 2. Commands and exact results

| Command | Result | Evidence |
|---|---|---|
| `npm test` | **FAIL** — `Test Files 42 failed \| 7 passed (49)`, `Tests 103 passed (103)` | Vitest discovers `backend/tests/*.test.ts` from repository root and fails to resolve `@/` aliases, e.g. `Error: Failed to resolve import "@/lib/records/schema" from "backend/tests/game-records.test.ts". Does the file exist?` |
| `npm run test:coverage` | **FAIL** — same `42 failed \| 7 passed (49)`, `103 passed (103)`; coverage summary not reached | Same root Vitest discovery of `backend/tests/` without backend alias/exclusion |
| `npx vitest run src` | **PASS** — `Test Files 7 passed (7)`, `Tests 103 passed (103)` | `statistics.test.ts` (9), `rules.test.ts` (19), `cache.test.ts` (13), `gameReducer.test.ts` (22), `apiClient.test.ts` (23), `ai.test.ts` (9), `useGamePersistence.test.tsx` (8) |
| `npx vitest run src --coverage` | **PASS** — `103 passed (103)`, branch coverage `87.46%` (threshold `80%`) | All files `96.65%` stmts / `87.46%` branch; `ai` `88.33%`; `domain` `100%`; `services` `81.71%` (`apiClient.ts` `95.91%`, `cache.ts` `76.19%`); `state` `83.33%` |
| `npx tsc --noEmit` | **PASS** — no output | Strict TypeScript clean |
| `npm run build` | **FAIL** | `[vite:build-html] Failed to resolve /src/main.tsx from D:/pucit_semesters/semester 5/se/se-fall2026-tictactoe-frontend/index.html` |
| `npm run dev` (via `node node_modules/vite/bin/vite.js --port 5173 --strictPort`) | **FAIL (mount)** — `GET /` returns `HTTP 200` HTML, but entry fails | `10:21:11 PM [vite] Pre-transform error: Failed to load url /src/main.tsx (resolved id: /src/main.tsx). Does the file exist?`; `<div id="root"></div>` never mounts |
| Backend `npm test` (from `backend/`) | **PASS** — `Test Files 42 passed (42)`, `Tests 360 passed (360)` | Vitest `5.0.5`; only warning: `configLoader: 'native'` ESM/CommonJS warning for `vitest.config.ts` |
| Backend `npm run typecheck` | **PASS** | `next typegen` → `✓ Types generated successfully`, `tsc --noEmit` clean |
| Backend `npm run lint` | **PASS** | `eslint` clean, no output |
| Backend `npm run build` | **PASS** | `next build` compiled successfully, 53 static pages, `/api/v1/game-records` and `/api/v1/game-records/stats` listed as dynamic routes; warning: multiple lockfiles inferred root |
| `GET http://localhost:3000/api/v1/health` (live `next start`) | **PASS** | `HTTP 200`: `{"success":true,"data":{"status":"ok","environment":"development","version":"v1","commit":"local","database":"not_configured"}}` |
| `OPTIONS http://localhost:3000/api/v1/game-records` with `Origin: http://localhost:5173` | **PASS** | `HTTP 204`; `Access-Control-Allow-Origin: http://localhost:5173`, `Access-Control-Allow-Methods: GET,POST,OPTIONS`, `Access-Control-Allow-Headers: Content-Type, Idempotency-Key, Accept` |
| `POST /api/v1/game-records` invalid payload `{"id":"x"}` + `Idempotency-Key: x` | **PASS** | `HTTP 400` standard envelope `{success:false,error:{code:"VALIDATION_ERROR",message:"idempotencyKey is required. boardSize: Invalid input ...",details:[...]}}`; no record stored |
| `POST /api/v1/game-records` valid friend-mode O win (BUG-02 repro) | **FAIL (BUG-02 confirmed live)** | `HTTP 400`: `{"success":false,"error":{"code":"VALIDATION_ERROR","message":"winner: The winner must be a player symbol.","details":[{"code":"custom","path":["winner"],"message":"The winner must be a player symbol."}]}}`; control friend X win passes schema and reaches `MONGODB_URI is required` |
| `GET /api/v1/game-records` and `/stats` (live, no `MONGODB_URI`) | **BLOCKED** | `HTTP 400`: `{"success":false,"error":{"code":"VALIDATION_ERROR","message":"MONGODB_URI is required.",...}}` — database not configured locally |

## 3. Functional test matrix (§5) and acceptance checks

UI-level items are **BLOCKED** because `src/main.tsx`, `src/App.tsx`, `src/views/`, `src/components/`, and `src/styles.css` do not exist. Automated logic/hook coverage is recorded beside each blocked row where applicable.

### 5.1 App shell and setup

| ID | Status | Evidence / reason |
|---|---|---|
| T-SETUP-01 | BLOCKED | No Setup view / `main.tsx`; cache validation covered by `cache.test.ts` |
| T-SETUP-02 | BLOCKED | No Setup view; `gameReducer.test.ts:36` covers AI complementary symbol |
| T-SETUP-03 | BLOCKED | No board preview / Setup view; `rules.test.ts` covers 9/16 cells |
| T-SETUP-04 | BLOCKED | No Setup view; `gameReducer.test.ts:42` covers partial config update |
| T-SETUP-05 | BLOCKED | No Game view; `gameReducer.test.ts:21` covers session creation |
| T-SETUP-06 | BLOCKED | No Setup view to disable controls |
| T-SETUP-07 | BLOCKED | No router / views |
| T-SETUP-08 | BLOCKED | No UI notice; `cache.test.ts` + `useGamePersistence.test.tsx:96` (`reports a corrupt cache reset`) cover reset logic |

### 5.2 Gameplay

| ID | Status | Evidence / reason |
|---|---|---|
| T-GAME-01 | BLOCKED | No board UI; `gameReducer.test.ts:50` alternation/move recording passes |
| T-GAME-02 | BLOCKED | No aria-live notice; `gameReducer.test.ts:58,66` reject occupied/out-of-range |
| T-GAME-03 | BLOCKED | No winning-line highlight/banner; `rules.test.ts` passes |
| T-GAME-04 | BLOCKED | No 4x4 UI; `rules.test.ts` + `gameReducer.test.ts:94` pass |
| T-GAME-05 | BLOCKED | No draw banner/read-only board; `gameReducer.test.ts:109` passes |
| T-GAME-06 | BLOCKED | No AI turn orchestration UI; `gameReducer.test.ts:78,130` pass |
| T-GAME-07 | BLOCKED | No AI-first UI; `ai.test.ts` + reducer tests pass |
| T-GAME-08 | BLOCKED | No confirmation dialog; `gameReducer.test.ts:141` stale AI result ignored |
| T-GAME-09 | BLOCKED | No Cancel/New Game controls; `gameReducer.test.ts:170,176` pass |
| T-GAME-10 | BLOCKED | No completed read-only board UI; `gameReducer.test.ts:107` enforces completion |

### 5.3 History and statistics

| ID | Status | Evidence / reason |
|---|---|---|
| T-HIST-01 | BLOCKED | No HistoryView loading state |
| T-HIST-02 | BLOCKED | No HistoryView; `apiClient.test.ts:139` envelope/history merge passes |
| T-HIST-03 | BLOCKED | No HistoryView empty state |
| T-HIST-04 | BLOCKED | No filter UI; `statistics.test.ts` filter tests pass |
| T-HIST-05 | BLOCKED | No cached/pending badge UI; `apiClient.test.ts:130,139` pass |
| T-HIST-06 | BLOCKED | No Retry UI; `apiClient.test.ts:213,221,229` fallback tests pass |
| T-STAT-01 | BLOCKED | No StatisticsView; `statistics.test.ts` + `backend/src/lib/records/stats.ts` reviewed |
| T-STAT-02 | BLOCKED | No StatisticsView; `statistics.test.ts` empty 0% win-rate passes |
| T-STAT-03 | BLOCKED | No cached/incomplete notice UI |
| T-STAT-04 | BLOCKED | No stats filter UI; `statistics.test.ts` passes |

### 5.4 Persistence and offline behavior

| ID | Status | Evidence / reason |
|---|---|---|
| T-PERS-01 | BLOCKED (logic PASS) | No UI refresh; `useGamePersistence.test.tsx:87` restores cached session |
| T-PERS-02 | BLOCKED (logic PASS) | `useGamePersistence.test.tsx:114` submits each completed record once; `gameReducer.test.ts:191` finalize-once |
| T-PERS-03 | BLOCKED (logic PASS) | `useGamePersistence.test.tsx:125` reports queued records on failure; no pending-count UI |
| T-PERS-04 | BLOCKED (logic PASS) | `useGamePersistence.test.tsx:134` flushes pending on online; `apiClient.test.ts:242` ordered flush |
| T-PERS-05 | BLOCKED (logic PASS) | `apiClient.test.ts:69,98` Idempotency-Key and 409-as-persisted; `gameReducer.test.ts:121` stable key |
| T-PERS-06 | PASS (service) / BLOCKED (UI) | `apiClient.test.ts:50,61,130` no-backend local-only passes; no app UI to verify visually |
| T-PERS-07 | BLOCKED (logic PASS) | `apiClient.test.ts:92,213,221,229` malformed/error fallback; `useGamePersistence.test.tsx:153` user-safe error |

### 5.5 Backend compatibility (when deployed)

Backend gates all pass (`42/42` files, `360/360` tests, typecheck, lint, build). Local `next start -p 3000` verified health, CORS preflight, and invalid-payload rejection live; database-backed checks remain blocked without `MONGODB_URI`.

| ID | Status | Evidence / reason |
|---|---|---|
| T-API-01 | PASS | Live `GET /api/v1/health` → `HTTP 200` `status:"ok"`, `database:"not_configured"` |
| T-API-02 | FAIL (BUG-02) | Live `POST /game-records` with valid friend-mode O win → `HTTP 400` `"winner: The winner must be a player symbol."` (`backend/src/lib/records/schema.ts:39-45`); DB-dependent 201 creation also blocked without `MONGODB_URI` |
| T-API-03 | BLOCKED | `createGameRecord` idempotency implemented in `backend/src/lib/records/service.ts:59-83` and covered by `backend/tests/game-records.test.ts`; live duplicate POST blocked without `MONGODB_URI` |
| T-API-04 | BLOCKED | `GET /game-records` returns `ok({ records })` sorted newest first (`service.ts:85-89`); live call returns `MONGODB_URI is required` |
| T-API-05 | BLOCKED | `computeRecordStats` matches frontend formula in `backend/src/lib/records/stats.ts`; live call returns `MONGODB_URI is required` |
| T-API-06 | PASS (live validation) | Live `POST /game-records` `{"id":"x"}` → `HTTP 400` standard envelope `{success:false,error:{code:"VALIDATION_ERROR",message:"...",details:[...]}}`; no stored record. Note BUG-02 causes a false rejection on one valid payload |
| T-API-07 | PASS | Live `OPTIONS /game-records` with `Origin: http://localhost:5173` → `HTTP 204`, `Access-Control-Allow-Origin: http://localhost:5173`, methods `GET,POST,OPTIONS`, headers `Content-Type, Idempotency-Key, Accept` |
| T-API-08 | BLOCKED (logic PASS) | `apiClient.test.ts:213,221,229` fallback tests pass; live outage test not run with frontend UI missing |

### §6 Accessibility and responsive checks

- **BLOCKED (all):** no rendered UI at 360/768/1024/1920 px; no keyboard/focus/aria-live targets; no dialogs or filters to navigate.

### §7 Edge cases and regression focus

- **PASS (automated):** stale AI token after restart (`gameReducer.test.ts:141`); corrupt cache reset (`cache.test.ts`, `useGamePersistence.test.tsx:96`); 4x4 AI time budget (`ai.test.ts:41`); duplicate/idempotent submission (`apiClient.test.ts:69,98`, `gameReducer.test.ts:121`); StrictMode double effect (`useGamePersistence.test.tsx:144`); existing reducer/rules/cache tests unchanged and passing.
- **BLOCKED (browser/live):** X-start vs O-start UI paths, restart/cancel while AI computation pending in UI, quota/write failure in real browser, refresh immediately after offline completion, rapid click/double-submit in UI, invalid `completedAt` rendering in views, StrictMode effect replay in mounted app.

## 4. Defect reports

### BUG-01: Root `npm test` and `npm run test:coverage` fail by collecting `backend/tests`
- **Requirement:** §4 test commands, §9 exit criteria 1–2.
- **Severity:** blocker.
- **Environment:** win32, Node `v22.18.0`, npm `10.9.3`, branch `sipra/testing`, `vite.config.ts` has `test.environment: 'jsdom'` with no `include`/`exclude`.
- **Steps:** 1. From repository root run `npm test`. 2. Run `npm run test:coverage`.
- **Expected:** frontend suite passes and coverage is reported.
- **Actual:** `Test Files 42 failed | 7 passed (49)`, `Tests 103 passed (103)`; e.g. `Error: Failed to resolve import "@/lib/records/schema" from "backend/tests/game-records.test.ts". Does the file exist?` because root Vitest collects `backend/tests/` without backend `@/` alias. Workaround `npx vitest run src --coverage` passes 103 tests and 87.46% branches.
- **Evidence:** command outputs in §2; `vite.config.ts:6-17`; `backend/vitest.config.ts` defines separate backend config.
- **Owner:** coordinator / shared `vite.config.ts` (read-only for members).
- **Status:** open.

### BUG-02: Backend record schema rejects valid friend-mode win by O
- **Requirement:** FR-08, T-API-02, T-API-06.
- **Severity:** major.
- **Environment:** static review + live `next start -p 3000` repro; `src/state/gameReducer.ts:58-95`, `backend/src/lib/records/schema.ts:19-61`, `backend/tests/game-records.test.ts:30-79`.
- **Steps:** 1. Configure friend mode with `humanSymbol: "X"` (`aiSymbol: null`) and O moves first. 2. O wins. 3. `toRecord()` emits `{mode:"friend", winner:"O", humanSymbol:"X", aiSymbol:null}`. 4. Submit with `Idempotency-Key: qa-friend-o-win` to `POST /api/v1/game-records` (synthetic 3x3 O-winning moves).
- **Expected:** 201 created with frontend `GameRecord` shape (or `MONGODB_URI is required` only when DB unconfigured).
- **Actual:** `HTTP 400` `{"success":false,"error":{"code":"VALIDATION_ERROR","message":"winner: The winner must be a player symbol.","details":[{"code":"custom","path":["winner"],"message":"The winner must be a player symbol."}]}}`. Control request with friend-mode X win passed schema and reached `MONGODB_URI is required`. `backend/tests/game-records.test.ts:66-79` only tests friend mode with winner `"X"` and AI mode with `aiSymbol: "O"`; the false-rejection case is uncovered.
- **Evidence:** live POST output in §2; `src/state/gameReducer.ts:64` (`aiSymbol: config.mode === 'ai' ? opponentOf(config.humanSymbol) : null`), `src/state/gameReducer.ts:88-91`, `backend/src/lib/records/schema.ts:39-45`.
- **Owner:** Member 4 backend compatibility files (`backend/src/lib/records/schema.ts`) + coordinator deployment approval.
- **Status:** open.

### BUG-03: Missing frontend entry point / views / styles
- **Requirement:** §4 build/dev gates; §5 functional matrix; §6 accessibility/responsive; §9 criteria 2–5.
- **Severity:** blocker.
- **Environment:** win32, Node `v22.18.0`, branch `sipra/testing`, `index.html` references `/src/main.tsx`.
- **Steps:** 1. Run `npm run build`. 2. Run `npm run dev` and open `http://localhost:5173/`.
- **Expected:** production build succeeds; app mounts with setup screen and no runtime errors.
- **Actual:** `npm run build` fails `[vite:build-html] Failed to resolve /src/main.tsx`; dev server logs `Pre-transform error: Failed to load url /src/main.tsx (resolved id: /src/main.tsx). Does the file exist?` and `<div id="root"></div>` stays empty.
- **Evidence:** command outputs in §2; `glob src/**/*` shows only domain/ai/state/services/hooks/test modules, no `main.tsx`, `App.tsx`, `views/`, `components/`, or `styles.css`.
- **Owner:** Member 1 (`src/main.tsx`, `App.tsx`, `SetupView`, styles), Member 2 (`GameView`), Member 3 (`HistoryView`, `StatisticsView`).
- **Status:** open (known incomplete integration work).

### BUG-04: No database configured for live backend persistence checks
- **Requirement:** §5.5 T-API-02…05, §9 criterion 6.
- **Severity:** blocker (for live DB-backed integration only).
- **Environment:** win32, local `next start -p 3000`, `CORS_ORIGIN=http://localhost:5173`, no `MONGODB_URI`, `VITE_API_URL=` local-only.
- **Steps:** 1. Start backend locally with `next start -p 3000`. 2. Call `GET /api/v1/game-records`, `GET /api/v1/game-records/stats`, and valid `POST /api/v1/game-records`.
- **Expected:** 201 on valid POST, 200 with full records/stats on GET.
- **Actual:** Backend health/CORS/validation pass, but DB-backed routes return `HTTP 400` `{"success":false,"error":{"code":"VALIDATION_ERROR","message":"MONGODB_URI is required.",...}}`; no deployed staging URL or Mongo credentials supplied.
- **Evidence:** command outputs in §2; `backend/src/lib/env.ts:3-7`, `backend/src/lib/db/mongodb.ts:23-35`.
- **Owner:** coordinator / Group 07 backend deployment path.
- **Status:** open / blocked pending `MONGODB_URI` and deployment.

### Observation (non-code): documentation drift
- `README.md:46,56,95`, `PHASES.md:44`, and `INTEGRATION_COORDINATION.md` still describe 88 tests, `POST/GET /games`, and "UI not started"; current branch has 103 frontend tests and `/game-records`. `d3/d3.md` remains the requirements source. Owner: coordinator.

## 5. Release recommendation

**NO-GO for final integration release.** Frontend logic (103/103 tests, 87.46% branches, strict `tsc`) and backend gates (42/42 files, 360/360 tests, typecheck, lint, build, live health/CORS/validation) are green, but the root test gate is broken by backend test discovery (BUG-01), the app has no UI entry point (BUG-03), DB-backed live API checks are blocked without `MONGODB_URI` (BUG-04), and BUG-02 must be fixed before friend-mode O wins can sync. Retest full §4 gates, §5 matrix, §6 accessibility/responsive, and §7 browser edge cases after UI merge and backend deployment with DB.

## 6. Scope audit

- `git status --short`: clean except this report (ignored `coverage/` and `backend/.next/` generated locally by test/build commands).
- `git branch -a`: `main`, `* sipra/testing`, `sipra_work`, `remotes/origin/main`, `remotes/origin/sipra_work`.
- `git log --oneline -5`: HEAD `6a00f70 muhammad_moawiz_sipra_assignment _work`.
- No production code, existing tests, config files, `package*.json`, `backend/`, or teammate deliverables were edited. No secrets, `.env.local`, `node_modules`, `coverage/`, or `dist/` were committed.
- Branch/workflow note: per §10, pushing `sipra/testing` and opening a PR into `main` is left to the coordinator's explicit instruction (no push/PR/commit performed by QA).

## 7. Backend QA Report (Group 07 compatibility layer, `backend/`)

Backend checked from `backend/` on win32, Node `v22.18.0`, npm `10.9.3`, Next.js `16.4.6`, Vitest `5.0.5`, `CORS_ORIGIN=http://localhost:5173`, no `MONGODB_URI`. One line per check:

- Backend `npm test` — PASS: `Test Files 42 passed (42)`, `Tests 360 passed (360)` in 9.71s; only non-fatal `configLoader: 'native'` ESM/CommonJS warning for `backend/vitest.config.ts`.
- Backend `npm run typecheck` — PASS: `next typegen` → `✓ Types generated successfully`, `tsc --noEmit` clean.
- Backend `npm run lint` — PASS: `eslint` clean, no output.
- Backend `npm run build` — PASS: `next build` compiled in 11.4s, 53 static pages, `/api/v1/game-records` and `/api/v1/game-records/stats` present as dynamic routes; warning about multiple lockfiles (root vs `backend/package-lock.json`).
- `GET http://localhost:3000/api/v1/health` — PASS: `HTTP 200` `{"success":true,"data":{"status":"ok","environment":"development","version":"v1","commit":"local","database":"not_configured"}}`.
- `OPTIONS http://localhost:3000/api/v1/game-records` (`Origin: http://localhost:5173`) — PASS: `HTTP 204`, `Access-Control-Allow-Origin: http://localhost:5173`, `Access-Control-Allow-Methods: GET,POST,OPTIONS`, `Access-Control-Allow-Headers: Content-Type, Idempotency-Key, Accept`.
- `POST /api/v1/game-records` invalid payload `{"id":"x"}` + `Idempotency-Key: x` — PASS: `HTTP 400` standard envelope `{success:false,error:{code:"VALIDATION_ERROR",message:"idempotencyKey is required. boardSize: Invalid input ...",details:[...]}}`; no record stored.
- `POST /api/v1/game-records` valid friend-mode O win (`qa-friend-o-win`) — FAIL: `HTTP 400` `{"success":false,"error":{"code":"VALIDATION_ERROR","message":"winner: The winner must be a player symbol."}}` (BUG-02 live reproduction; `backend/src/lib/records/schema.ts:39-45`).
- `POST /api/v1/game-records` control friend-mode X win (`qa-friend-x-win`) — BLOCKED (schema PASS): passes validation and reaches `HTTP 400 "MONGODB_URI is required."` (DB unconfigured).
- `GET /api/v1/game-records` — BLOCKED: `HTTP 400` `{"success":false,"error":{"code":"VALIDATION_ERROR","message":"MONGODB_URI is required.",...}}`; `service.ts:85-89` sorting logic verified by unit tests.
- `GET /api/v1/game-records/stats` — BLOCKED: `HTTP 400` `MONGODB_URI is required.`; `computeRecordStats` formula in `backend/src/lib/records/stats.ts` verified by unit tests.
- `POST /api/v1/game-records` duplicate `Idempotency-Key` (T-API-03) — BLOCKED: requires `MONGODB_URI`; idempotency logic in `backend/src/lib/records/service.ts:59-83` verified by `backend/tests/game-records.test.ts`.

Backend defects carried into §4: **BUG-02** (major, open — friend-mode O win falsely rejected by schema) and **BUG-04** (blocker for DB-backed live integration, open — missing `MONGODB_URI`/deployment). Backend release status: code gates green, static/live unit+contract verification green except BUG-02, live persistence pending DB.
