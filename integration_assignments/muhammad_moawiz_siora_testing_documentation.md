# Testing Documentation and QA Assignment — Muhammad Moawiz Siora

## 1. Member and role

- **Name:** Muhammad Moawiz Siora
- **Student ID:** BSDSF24A036
- **Documented role:** Testing, quality assurance, verification (D1, D3, D4)
- **D3 requirements authored:** FR-08 (Track Scores and Persist Results), FR-10 (Restore Session and Handle Offline State), NFR-PERF-03, NFR-PORT-01, NFR-PORT-02
- **D6 contribution:** NFR-02 and Test 3.2 (account lockout reliability); NFR-05 and Test 3.6 (exactly-once result recording); classifications for Tests 3.2 and 3.6
- **Repository under test:** Group 05 Tic-Tac-Toe frontend (`https://github.com/abdullah2k05/se-fall2026-tictactoe-frontend`)

This file defines the tester's scope, test criteria, and reporting expectations for the Group 05 frontend and its integration with the Group 07 backend compatibility layer.

## 2. Objective

Independently verify that the delivered frontend meets D2/D3 requirements, preserves local-first/offline behavior, integrates correctly with the backend compatibility API, and remains accessible, responsive, and regression-safe. Testing must not rely on informal checks alone: every result should identify the exact test, input, environment, expected result, actual result, and evidence.

## 3. Current test baseline

Existing automated tests live under `src/` and use Vitest + jsdom:

- `src/domain/rules.test.ts` — board rules for 3x3/4x4, legal moves, win/draw detection
- `src/domain/statistics.test.ts` — filtering, statistics, win-rate formatting including empty history (0%)
- `src/ai/ai.test.ts` — legal AI moves, 3x3/4x4 behavior and timing
- `src/state/gameReducer.test.ts` — configuration, start/move/restart/cancel/newGame, stale AI token handling, result-record-once behavior
- `src/services/cache.test.ts` — cache validation, corruption reset, partial writes
- `src/services/apiClient.test.ts` — API calls, timeout, retry, idempotency, offline queue/flush, cache fallback

The frontend starts with 88 passing tests and an 80% branch coverage threshold for `domain`, `ai`, `state`, and `services`. The UI/entry point is currently missing, so the full build/test gate must be re-run after integration members add `src/main.tsx`, views, components, styles, and `useGamePersistence`.

Backend under `backend/` is a separate Next.js platform and must be tested only in its defined scope; do not assume it implements the frontend contract until the compatibility endpoints (`/api/v1/game-records`, `/api/v1/game-records/stats`, CORS) are present.

## 4. Test commands and environment

Run from the frontend repository root:

```bash
npm test
npm run test:coverage
npx tsc --noEmit
npm run build
npm run dev
```

Expected gates after integration:

- `npm test`: all existing and new tests pass
- `npm run test:coverage`: no regression below configured thresholds
- `npx tsc --noEmit`: strict TypeScript passes
- `npm run build`: production build succeeds
- `npm run dev`: app serves at the Vite local URL and mounts without runtime errors

Backend, only when dependencies are installed and coordinator approves:

```bash
cd backend
npm test
npm run typecheck
npm run lint
npm run build
```

Use synthetic test data only. Do not commit `.env.local`, real secrets, `node_modules`, `coverage/`, or `dist/`.

## 5. Functional test matrix

### 5.1 App shell and setup

| ID | Check | Expected |
|---|---|---|
| T-SETUP-01 | Load app with empty cache | Setup view renders; no crash; default config is friend, 3x3, X |
| T-SETUP-02 | Change mode friend → AI | AI complementary symbol is clearly displayed; config updates |
| T-SETUP-03 | Change board size 3x3 ↔ 4x4 | Preview changes to 9/16 cells; Start creates matching board |
| T-SETUP-04 | Change human symbol X ↔ O | Selected symbol reflected; start uses it |
| T-SETUP-05 | Start game | Session created with random first symbol; Game view opens |
| T-SETUP-06 | Active session exists | Setup config controls disabled with visible explanation |
| T-SETUP-07 | Navigate History/Statistics during active session | Session remains active; returning to Game works |
| T-SETUP-08 | Cache contains corrupt/outdated version | Cache resets; visible cache-reset notice appears |

### 5.2 Gameplay

| ID | Check | Expected |
|---|---|---|
| T-GAME-01 | Make legal moves in friend mode | Turns alternate; marks render; move count/status updates |
| T-GAME-02 | Click occupied cell or move out of turn | Board unchanged; visible aria-live notice explains rejection |
| T-GAME-03 | Win horizontally, vertically, diagonally on 3x3 | Winning line highlighted with non-colour cue; winner banner announced |
| T-GAME-04 | Win on 4x4 (4 in a row) | Winning line highlighted; result recorded as win |
| T-GAME-05 | Fill board with no winner | Draw banner shown; game becomes read-only |
| T-GAME-06 | AI mode, human moves then AI turn | AI makes one legal move; human input blocked while AI thinks |
| T-GAME-07 | AI moves first (AI starts as X or O) | AI turn triggers automatically without human input |
| T-GAME-08 | Restart during/after moves | Confirmation shown when moves exist; no confirmation when empty; stale AI result cannot apply |
| T-GAME-09 | Cancel/new game after completion | Session clears appropriately without submitting incomplete game |
| T-GAME-10 | Completed game | Board read-only; restart/new game controls remain usable |

### 5.3 History and statistics

| ID | Check | Expected |
|---|---|---|
| T-HIST-01 | Loading history | Visible loading state before data resolves |
| T-HIST-02 | Server history response | Completed games render newest first with mode, board size, result, date |
| T-HIST-03 | Empty history | Explicit empty state, not blank area |
| T-HIST-04 | Filter by mode and board size | List updates using existing filters; empty filtered result has clear message |
| T-HIST-05 | Cached/offline history | Cached notice shown; pending records marked and not hidden |
| T-HIST-06 | History request fails | Error shown with Retry; no crash |
| T-STAT-01 | Statistics with records | Played, wins, losses, draws, win rate match records; per-symbol breakdown if present |
| T-STAT-02 | Empty statistics | 0% win rate with zeroed/empty-state labels |
| T-STAT-03 | Cached/incomplete statistics | Incomplete/cached notice shown, not presented as complete server data |
| T-STAT-04 | Filters in statistics | Counters/win rate recompute for filtered records |

### 5.4 Persistence and offline behavior

| ID | Check | Expected |
|---|---|---|
| T-PERS-01 | Refresh during active game | Session restored from `ttt.cache.v1`; game continues |
| T-PERS-02 | Complete game then refresh | Record restored and submitted once; not duplicated in history |
| T-PERS-03 | Go offline, complete game | Record queued in pending; count/status visible; UI remains usable |
| T-PERS-04 | Return online | Pending record flushes in order; pending count decreases; no duplicate |
| T-PERS-05 | Retry/submit duplicate | Same `Idempotency-Key`; duplicate 409/200 treated as persisted; no duplicate history |
| T-PERS-06 | `VITE_API_URL` empty | App works local-only with no network requests |
| T-PERS-07 | Malformed response or network error | Fallback cache behavior; user-safe error message; no secret/payload dump |

### 5.5 Backend compatibility (when deployed)

Use curl or a small script against `VITE_API_URL` (base like `http://localhost:3000/api/v1`):

| ID | Check | Expected |
|---|---|---|
| T-API-01 | `GET /health` | 200 healthy status |
| T-API-02 | `POST /game-records` valid record | 201 with frontend `GameRecord` shape; stored |
| T-API-03 | Repeat same POST/idempotency key | 200/409 idempotent result; exactly one record |
| T-API-04 | `GET /game-records` | Full records list newest first, matching schema |
| T-API-05 | `GET /game-records/stats` | Totals/winRate/bySymbol match frontend computation |
| T-API-06 | Invalid payload (bad board size, missing id, invalid moves, inconsistent winner) | Standard error envelope `{success:false,error:{code,message}}`; no stored record |
| T-API-07 | Cross-origin preflight OPTIONS | Correct `Access-Control-Allow-Origin`, methods, and `Idempotency-Key` header |
| T-API-08 | Backend unavailable | Frontend falls back to cache/local state with no crash |

## 6. Accessibility and responsive checks

- Keyboard-only navigation reaches every action: setup controls, Start, all board cells, Restart/New Game, History/Statistics filters, Back, Retry.
- Visible focus indicator on all interactive controls.
- Board cells have accessible names including position and current mark/empty state; status/notices use `aria-live`.
- Active player, winning line, pending/offline states, and errors are conveyed with text/labels/icons, not colour alone.
- At 360px, 768px, 1024px, and 1920px widths: no horizontal scroll, no clipped controls, usable board on 3x3/4x4.
- Tab order is logical and dialogs/confirmations trap or return focus appropriately.

## 7. Edge cases and regression focus

- Random first symbol: test both X-start and O-start paths when possible, including AI-first.
- Restart/cancel while AI computation is pending; stale token must not modify new session.
- Cache corruption, wrong version, malformed records, full quota/write failure if feasible.
- Refresh immediately after game completion while offline, then reconnect.
- Rapid repeated clicks/Enter on cells; double-submit protection.
- Very old/new `completedAt` values and invalid dates do not crash views.
- 4x4 AI response time remains acceptable; no UI freeze or indefinite "thinking" state.
- Ensure no duplicate history entry after refresh, offline retry, or StrictMode effect replay.
- Confirm existing reducer/rules/cache tests are unchanged and still pass.

## 8. Defect reporting format

Every failure report must include:

- **ID/title:** concise description (e.g. `BUG-01: 4x4 AI move duplicated after refresh`)
- **Requirement:** FR/NFR ID or test ID (e.g. FR-10, T-PERS-04)
- **Severity:** blocker / major / minor / cosmetic
- **Environment:** OS, browser, Node/npm versions, frontend URL, backend configured or local-only
- **Steps to reproduce:** numbered, minimal, deterministic where possible
- **Expected result:** based on D3/test matrix
- **Actual result:** observed behavior and exact error text if any
- **Evidence:** console/network excerpt (redact secrets), screenshot or test output
- **Status:** open / retest / verified / closed

Do not silently fix another member's files. Report defects to the coordinator and the responsible file owner (see `INTEGRATION_COORDINATION.md`).

## 9. Exit / acceptance criteria

Testing is complete when:

1. All existing 88 tests plus new view/hook/service tests pass.
2. `npm run test:coverage`, `npx tsc --noEmit`, and `npm run build` pass with no new warnings/errors.
3. Every item in the functional matrix above has been executed or explicitly marked blocked with a reason; blockers are reported to the coordinator.
4. Persistence/offline/idempotency scenarios are verified, including refresh during active game and pending queue retry.
5. Accessibility keyboard/focus/aria checks and 360–1920px responsive checks pass.
6. Backend compatibility tests pass if the compatibility endpoints are deployed; otherwise status is documented as blocked/pending deployment.
7. Defects are logged with reproduction details and retested until resolved or accepted by the coordinator.

## 10. Tester workflow (coding/testing agent instructions)

### Before starting

- Read `README.md`, `PHASES.md`, `docs/CODE_GUIDE.md`, `d3/d3.md` (FR-08/FR-10 and relevant NFRs), `INTEGRATION_COORDINATION.md`, and the four member assignment files.
- Inspect `package.json`, `vite.config.ts`, `src/domain/**`, `src/ai/**`, `src/state/**`, `src/services/**`, and existing test files.
- Check `git status`, `git branch -a`, and current `main`; do not overwrite untracked deliverables, `backend/`, `backend.zip`, or members' work.

### During testing

- Add test files only within your scope, or run tests written by members and record results. Do not alter production code or existing tests without coordinator approval.
- Automate repeatable checks where practical (UI tests, API scripts, persistence scenarios) and run manual checks where automation is not feasible.
- Capture exact command output and evidence for pass/fail; verify fixes by rerunning the original failing scenario.
- Follow repository Git workflow: work on a feature branch if adding tests/docs, push the branch, and open a PR into `main`; never push directly to protected branches without coordinator instruction.

### After testing

- Report: branch/commit/PR (if any), commands run, test results (passed/failed/skipped), defects with severity and owner, blockers (such as undeployed backend compatibility routes), and a clear release recommendation.
