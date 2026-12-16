# Integration Coordination Document — Group 05 Tic-Tac-Toe Frontend

**Prepared:** 2026-12-16  
**Coordinator:** Muhammad Abdullah (BSDSF24A020)  
**Frontend repository:** `https://github.com/abdullah2k05/se-fall2026-tictactoe-frontend`  
**Backend reference repository copied into `backend/`:** `https://github.com/Aneeq-uz-Zaman/SE-project` (its README identifies it as **Group 07**; see risks)

---

## 0. Sources inspected and documentation status

Inspected from the repository:

- Existing deliverables: `SE_Deliverable_D1_Group_05.pdf` (Group Agreement), `SE_Deliverable_D2_Group_05.pdf` (Requirements Elicitation), `SE_Deliverable_D3_Group_05.pdf` / docx and `d3/d3.md` (Specification v1.0), `D4/SE_Deliverable_D4_Group_05.pdf` / `D4/d4.md` (Risk Assessment), `SEFall2026 – Deliverable D6.pdf` (testing deliverable template/instructions).
- Project docs: `README.md`, `PHASES.md`, `docs/CODE_GUIDE.md`.
- Frontend source: all files under `src/` (domain, AI, state, services, tests).
- Backend source: entire `backend/` snapshot (App Router routes, models, lib modules, tests, `README.md`, `CONTRIBUTING.md`, `AGENTS.md`, `docs/realtime.md`, `docs/TEST_PLAN.md`, `.env.example`, CI config).
- Git state: branch `main`, latest commit before this planning work `c855ead` (added `backend.zip`); untracked local files/deliverables and `backend/`.

**Important documentation gap:** No D5 deliverable file exists anywhere in the project directory or this repository. The prompt refers to D5 for the integration contract, but it could not be read. The integration contract below was derived from D3 Section 3.4 (IF-04 and the logical REST contract), D3 FR-06/07/08/10, actual frontend code, and actual backend source. **The coordinator must supply D5 if it exists and reconcile any differences before final submission.**

### Team members (from D1/D2/D3/D4, not invented)

| Name | Student ID | Documented responsibilities (D1/D3/D4) | D3 requirements authored |
| --- | --- | --- | --- |
| Muhammad Abdullah | BSDSF24A020 | Team coordination, frontend architecture, integration (D1/D3/D4) | FR-01, FR-09; NFR-PERF-01/02, NFR-REL-01 |
| Muhammad Umar Shafiq | BSDSF24A050 | UI/UX design, game board, buttons, status indicators, game states, visual style (D1); UI/UX/game states (D4) | FR-02, FR-04; NFR-USE-01/02, NFR-ACC-01 |
| Musab Tahir | BSDSF24A015 | Technical design, rules engine, code review, integration-related tasks (D1/D3/D4) | FR-03, FR-05; NFR-MAIN-01/02/03 |
| Abdullah Rashid | BSDSF24A007 | Implementation, debugging, Git/GitHub, testing support (D1/D3/D4) | FR-06, FR-07; NFR-REL-02/03, NFR-SEC-01 |
| Muhammad Moawiz Siora | BSDSF24A036 | Testing and quality assurance, verification; backend/API concepts, debugging (D1/D4) | FR-08, FR-10; NFR-PERF-03, NFR-PORT-01/02 |

The four assignments below are for the four members other than the coordinator (Muhammad Abdullah), who will review, coordinate shared contracts, handle final wiring/deployment decisions, and verify the result.

---

## 1. Frontend audit summary

### Structure and technology

- Vite 6 + React 19 + TypeScript 5.8 strict + Vitest 3/jsdom + Testing Library; coverage via `@vitest/coverage-v8` with 80% branch threshold for `domain`, `ai`, `state`, `services`. No CSS or UI library, no router dependency.
- Implemented modules:
  - `src/domain/types.ts`: shared types (`Symbol`, `BoardSize` 3/4, `GameMode` friend/ai, `Session`, `GameRecord`, `Statistics`, `HistoryResult`, guards, `DEFAULT_CONFIG`).
  - `src/domain/rules.ts`: pure 3x3/4x4 board creation, moves, win line detection, draw detection, legality.
  - `src/domain/statistics.ts`: `filterRecords`, `computeStatistics`, `formatWinRate`; win rate percent, empty = 0%.
  - `src/ai/ai.ts`: pure `computeMove`; full minimax 3x3, depth-limited heuristic 4x4 with time budget.
  - `src/state/gameReducer.ts`: single reducer for `configure`, `start`, `move`, AI token actions, `restart`, `cancel`, `newGame`, `restore`; stale AI token and exactly-once `resultRecorded`/`lastCompleted` record.
  - `src/services/cache.ts`: versioned `localStorage` cache `ttt.cache.v1` holding active session, history, pending records; validation, corruption reset, partial writes.
  - `src/services/apiClient.ts`: optional REST calls using `VITE_API_URL`; currently calls `GET/POST ${base}/games`, expects raw record data, 5 s timeout, `Idempotency-Key`, treats 409 as persisted, caches history, queues pending records, `flushPending`, `browserOnline`.
- Tests: existing 88 tests pass for domain/AI/state/services; coverage threshold passes. No UI tests exist because no UI exists.

### What is missing / incomplete

- **No application entry/UI at all:** `index.html` references `/src/main.tsx`, but `src/main.tsx` is missing. There is no `src/App.tsx`, `src/views/`, `src/components/`, or stylesheet. `npm run build` currently fails.
- No setup screen, no game board/controls, no history screen, no statistics screen, no navigation, no accessibility/responsive layout.
- No wiring from reducer/AI/cache/API to React screens; no persistence hook to restore session on load or submit completed records.
- No documented frontend `.env.example` for `VITE_API_URL`.
- `apiClient.ts` is built for the logical D3 contract (`POST /games`, `GET /games`) and **does not match the actual backend** (see compatibility audit).
- Scores are derivable from history via `domain/statistics.ts`, but no score UI exists; there is no separate score field in reducer state. The game screen score strip must be derived from history through existing services (assigned in Member 2 scope) or handled consistently by coordinator.
- README/PHASES confirm phases 6–10 (app shell/routing/setup, board/controls, history/statistics, styling/accessibility, verification/docs) are not started.

---

## 2. Backend audit summary

_(Backend snapshot came from `https://github.com/Aneeq-uz-Zaman/SE-project`, README says Group 07, and is a complete Next.js full-stack app with its own UI, not a small backend-only API.)_

### Architecture and stack

- Next.js 16.4 App Router + React 19 + TypeScript strict; MongoDB Atlas via Mongoose 9; Zod 4 validation; Nodemailer email; Tailwind 4 dev tooling; Vitest 5; Node >= 22; Vercel deploy config with region `bom1` and cron `/api/v1/cron/tournaments`.
- API routes: 34 route files under `backend/src/app/api/v1` matching 46 catalog entries in `src/lib/api/endpoints.ts`; all documented as `status: "live"` (no `planned` entries).
- Standard contract: base `/api/v1`; success `{ success: true, data: ... }`; error `{ success: false, error: { code, message, details? } }`; `withApiHandler` wrapper; error codes/statuses in `src/lib/api/errors.ts` (400 validation, 401 unauthorized, 403 forbidden, 404 not found, 409 conflict, 422 invalid move, 429 rate limited, 500 internal, 503 unavailable).
- Request validation uses Zod schemas in each feature module; separate business logic in `src/lib/**` and Mongoose models in `src/models/**`.
- CI (`.github/workflows/ci.yml`) runs lint, typecheck, tests with coverage, build; `CONTRIBUTING.md` mandates PR workflow, protected `main`/`production`, branch names, Conventional Commits; CODEOWNERS `@Aneeq-uz-Zaman`.

### Authentication, configuration, persistence

- Signed HMAC-SHA256 session cookie `ttt_session` containing user id/username/isGuest/role/exp, created via Next `cookies()`, `httpOnly`, `sameSite: "lax"`, `secure` in production, 7-day max age; `SESSION_SECRET` required. `requireUser`, `requireSessionUserId`, `requireAdmin`, `requireOrganizer` guard routes.
- Auth endpoints: `/auth/guest`, `/auth/login` (lockout after 5 failures), `/auth/register` + `/auth/2fa/verify` (6-digit email code), `/auth/logout`, `/auth/2fa` toggle, `/auth/password/forgot` and `/reset`, Google OAuth start/callback.
- Models: `User` (username, email, passwordHash, googleId, role player/organizer/admin, isGuest, status active/suspended/banned, `stats` wins/losses/draws, `season`, `chatMuted`, ...), `Game` (mode `online|ai`, code, playerX/playerO ids, aiDifficulty easy/medium/hard, board 9 cells, moves cell/mark/at, turn, startMark, status `waiting|in_progress|finished|aborted`, result `X|O|draw`, winningLine, version, finishedReason, tournament, turnDeadline, timestamps), plus `ChatMessage`, `ChatReport`, `Tournament`, `QueueEntry`, `PasswordReset`, `TwoFactorChallenge`, `AppSetting`.
- Environment: `MONGODB_URI`, `MONGODB_DB`, `APP_ENV` validated in `src/lib/env.ts`; `SESSION_SECRET`, SMTP vars, Google keys, optional `APP_URL`, `CRON_SECRET`, `STAGING_PASSWORD`, super-admin vars read elsewhere (`backend/.env.example`). No CORS headers/OPTIONS or rewrite/proxy config in `backend/next.config.ts` or `backend/vercel.json`; backend client `src/lib/api/client.ts` uses relative `/api/v1` and `credentials: "same-origin"`.
- Backend has other frontend pages under `src/app/(auth)`, `(game)`, `admin`, `organizer`, `docs`; they are separate from our Vite frontend.

### Actual endpoints and behavior (verified from route files)

- **System:** `GET /health` reports env/version/commit/database connectivity.
- **Auth:** guest/login/register/2fa/verify/logout/password forgot/reset/Google; `GET /users/me` profile (`stats` wins/losses/draws, level, etc., auth required).
- **Games:** `POST /games` creates an **online invite game or AI game** (auth required; body `{mode, aiDifficulty?, playAs?/mark?}`); `POST /games/join` joins by code; `GET /games/{id}` returns full `GameState` (auth/guest); `POST /games/{id}/moves` with `{cell 0..8, version?}` plays a move (auth; enforces turn/version/30 s clock; AI reply included); `POST /games/{id}/resign`. Game engine is 3x3 only (`WIN_LINES` 3-in-row, cells 0..8).
- **AI:** `POST /ai/move` and `POST /ai/hint` (3x3 boards, difficulty easy/medium/hard; stateless; no auth required).
- **Stats/Leaderboard:** `GET /users/me/games?page=` returns paginated **summary** entries `{games:[{id,opponent,mode,result,date}], page,pageSize,total,totalPages}` for the logged-in user (auth; no boardSize, humanSymbol, moves, idempotencyKey); `GET /leaderboard?limit=` returns ranked registered players with `winRate` 0..1 plus `me`; `GET /users/me/titles`; `GET /admin/stats` is admin-only usage summary, not player statistics.
- **Chat/reports:** `GET/POST /games/{id}/chat`, `POST /games/{id}/chat/{messageId}/report` (auth/game membership).
- **Matchmaking:** `POST/GET/DELETE /matchmaking/queue` (auth).
- **Tournaments/organizer/admin:** list/register/withdraw, organizer create/start/cancel/requests, admin users/roles/games/reports/leaderboard reset/stats (auth/role checks).
- **Unknown API route:** `[...path]` returns JSON 404 in standard error envelope.
- Tests exist for auth, games, AI, chat, matchmaking, tournaments, stats, admin, etc., run with `npm test` (backend deps not installed in our workspace; not run during this planning audit).

---

## 3. Frontend–backend compatibility audit

### Contract comparison

| Area | Frontend expectation (D3 + actual code) | Backend actual implementation | Verdict / required action |
| --- | --- | --- | --- |
| Submit completed game | `POST ${VITE_API_URL}/games` with `GameRecord` body and `Idempotency-Key`; expects 200/201/409 | `POST /api/v1/games` **creates** an online/AI live game; body `{mode:"online"\|"ai", aiDifficulty?, playAs?/mark?}`; requires session cookie; no `GameRecord` acceptance; no idempotency key | **Incompatible / missing endpoint** — add additive `/api/v1/game-records` compatibility API for records (Member 4) |
| History | `GET ${VITE_API_URL}/games` expecting `GameRecord[]` or `{games\|records}`; no auth; includes boardSize, mode, result win/draw, winner, humanSymbol, aiSymbol, completedAt, moves | No `GET /api/v1/games` list. `GET /api/v1/users/me/games` requires auth and returns summary `{id,opponent,mode,result win/loss/draw,date}` paginated, no boardSize/humanSymbol/moves/idempotencyKey | **Incompatible / missing endpoint** — compatibility `GET /game-records` returns full `GameRecord`; adapter unwraps envelope |
| Statistics | Frontend computes stats locally via `domain/statistics.ts`; D3 IF-04 also lists `GET /stats`; `Statistics` includes played,wins,losses,draws,winRate percent, bySymbol | No `GET /api/v1/stats`; user profile has lifetime `stats` counts only (no winRate/bySymbol); leaderboard row has `winRate` 0..1; admin stats is site usage; no 4x4/local stats records | **Missing endpoint/data model** — add `/api/v1/game-records/stats` for D3 contract; frontend views can compute locally from validated records |
| Response envelope | Client expects raw JSON list/record or `{games\|records}`; does not unwrap `{success,data}` | All endpoints return `{success:true,data}` or `{success:false,error:{code,message,details?}}` | **Incompatible** — Member 4 adapter unwraps envelope and handles error envelope |
| Board size / game rules | 3x3 and 4x4, 3-in-row and 4-in-row; friend and AI playable fully in browser | Backend engine/model/routes hard-coded 9 cells and 3-in-row; only mode `online\|ai`; AI endpoints only 3x3 | **Fundamental capability mismatch** — do not reroute gameplay to backend; persist frontend GameRecord as-is via compatibility API (supports 3/4 locally) |
| Game mode / local friend mode | `friend` (two humans same browser) and `ai`; D3 says no accounts required | Backend comment in Game model: same-screen/local games run in browser and are never stored; backend platform has online invite/quick match and AI games requiring accounts; guest accounts exist but guest stats excluded | **Incompatible for persistence** — compatibility record API designed to accept `friend`/`ai` + 3/4 records without auth |
| Identity/auth | D3: no authentication required; player names not required; optional backend | Most game/history routes require signed cookie session; guest endpoint exists but stats exclude guests; cookie same-site; separate Vite origin would face CORS and SameSite=Lax cookie blocking | **Incompatible** — keep frontend no-auth contract; compatibility records endpoints no auth; CORS configurable for dev/deploy |
| Idempotency & exactly-once | Record `id = "<sessionId>#result"`, `idempotencyKey = id`; retry same key; 409 treated as persisted | No idempotency key handling for game creation/results; Game `statsRecorded` flag only prevents duplicate stats on backend games | **Missing** — unique index/idempotent create in `/game-records`; frontend queue + 409/200 duplicate handling |
| Local cache / offline | `ttt.cache.v1` local session/history/pending validated; offline queue retries | MongoDB backend storage; no endpoint for local cache sync/full records; no offline concept | **Compatibility gap** — preserve local-first cache; adapter posts queued records when backend available; fallback stays functional |
| CORS / API base | `VITE_API_URL` points directly to backend from Vite origin; current client fetches `${base}/games` with no special CORS handling | No CORS headers/OPTIONS; backend client uses relative same-origin `/api/v1`; cookies `sameSite:lax` | **Incompatible cross-origin as-is** — add CORS for new public record routes via `CORS_ORIGIN` (Member 4), document env; alternatively deploy behind same-origin proxy; coordinator decides |
| Environment config | `VITE_API_URL` read in code; no frontend `.env.example` or README section | Backend `.env.example` covers Mongo/SMTP/Google/session but no `CORS_ORIGIN` | **Missing documentation/config** — add `.env.example` both sides (no secrets), coordinator updates README |
| Existing backend UI/features | Our deliverable is frontend-only per D1-D4; scope is friend/AI 3x3/4x4, history, statistics, local cache; no auth/chat/tournaments/leaderboard planned in D2/D3 | Backend repo includes full platform UI/auth/chat/tournaments/leaderboard/admin and production/staging URLs | **Scope mismatch / risk** — do not import or depend on backend auth/features; coordinate whether modified backend snapshot is deployed for integration demo |

### Explicit integration work inventory (Phase 2D)

**1. Already implemented and working**

- Frontend domain model, rules (3x3/4x4), AI engine (3x3/4x4), reducer state transitions/stale AI/result-once, cache read/write/validation/reset, API client offline queue logic and tests (against original logical contract), statistics/filter/format helpers, 88 tests.
- Backend health endpoint, its own complete game platform API/tests, Mongo models, auth/cookie session, response/error conventions, Zod validation, AI endpoint 3x3, admin/tournament tools.

**2. Partially implemented**

- Frontend API client: implements local-first fallback/queue/idempotency semantics but targets endpoints/envelope different from actual backend; no env docs, no persistence hook, no UI to invoke it.
- Frontend UI: architecture/requirements/guide exist, but zero React views/entry point/styles exist; build currently fails due missing `src/main.tsx`.
- Backend: has game platform/history summary/records models, but only for 3x3 authenticated games; no frontend-compatible GameRecord persistence/list/stats contract.
- Root documentation: README/CODE_GUIDE/PHASES describe intended frontend; no D5 integration agreement present; backend snapshot is committed only as `backend.zip` (untracked extraction also exists locally).

**3. Missing**

- All frontend screens/shell/setup/board/controls/history/statistics, navigation, accessibility/responsive styling, UI test coverage.
- `src/hooks/useGamePersistence.ts` (startup restore, session save, record submission, offline flush).
- Frontend `.env.example` / `VITE_API_URL` docs; backend `CORS_ORIGIN`/CORS support for cross-origin records.
- Backend endpoints matching D3 IF-04: completed-game record `POST`, full record `GET` history, `GET` stats; frontend GameRecord Mongoose model/validation/idempotency; tests.
- D5 document (if required for course deliverable).

**4. Incompatible frontend vs backend**

- `/games` method/meaning, payload/response shapes, envelope, auth/cookie/CORS, board size 3x3 vs 3x3+4x4, online/AI backend vs friend/AI local frontend, history/stat summary vs full GameRecord, stats lacks winRate/bySymbol on profile, guest stats excluded, no idempotency key record submission, backend local games not stored.

**5. Needs to be modified**

- `src/services/apiClient.ts` (+ tests) to call `/game-records`, unwrap envelope; preserve exports/offline behavior.
- Root `.env.example` (new) and docs; backend `.env.example` (CORS setting).
- `src/App.tsx`/`main.tsx`/views/components/styles to be created (not modifications of existing files, but new working frontend).
- Coordinator/backend deployment path must accept new backend compatibility files; do not modify existing backend routes.

**6. Needs to be added**

- Frontend: app shell/routing/setup view, game view/board/controls/AI effect, history/statistics views, shared UI/styles, persistence hook + tests.
- Backend: `GameRecord` model, validation/service/stats, `/api/v1/game-records` GET/POST, `/api/v1/game-records/stats` GET, CORS helper/OPTIONS, tests.
- Env examples and integration verification steps.

**7. Independently developable by different members**

- Member 1: shell/setup/styles can be written against frozen view/hook interfaces.
- Member 2: GameView/components use existing reducer/AI only; standalone tests.
- Member 3: History/Statistics views use existing `fetchHistory`/`statistics` interface; standalone tests.
- Member 4: `apiClient`, persistence hook, backend compatibility patch/test; no UI dependency.
- Shared integration points needing coordination: exact view props contracts, persistence hook contract, service exports/`HistoryResult`, App final wiring/import order, backend deployment/CORS env, global styles vs scoped CSS modules.

---

## 4. The four assignments

| File | Member | Student ID | Title | Primary files / area |
| --- | --- | --- | --- | --- |
| `integration_assignments/muhammad_umar_shafiq_assignment.md` | Muhammad Umar Shafiq | BSDSF24A050 | App shell, setup screen, routing, shared responsive UI foundation | `src/main.tsx`, `src/App.tsx`, `src/views/SetupView.tsx`, `src/components/layout/*`, `src/components/ui/*`, `src/styles.css`, tests |
| `integration_assignments/musab_tahir_assignment.md` | Musab Tahir | BSDSF24A015 | Game screen: board, controls, AI turn orchestration, gameplay accessibility | `src/views/GameView.tsx`, `src/components/game/*`, tests |
| `integration_assignments/abdullah_rashid_assignment.md` | Abdullah Rashid | BSDSF24A007 | History and Statistics screens with filters and cached-data states | `src/views/HistoryView.tsx`, `src/views/StatisticsView.tsx`, tests; uses `fetchHistory`, `domain/statistics` |
| `integration_assignments/muhammad_moawiz_siora_assignment.md` | Muhammad Moawiz Siora | BSDSF24A036 | Backend compatibility layer, API/persistence hook/offline sync, verification | `src/services/apiClient.ts` + tests, `src/hooks/useGamePersistence.ts` + tests, `.env.example`, backend compatibility files/tests |

### Assignment rationale / mapping to documented responsibilities

- Umar (UI/UX, game states, visual style) gets the shell/setup/visual foundation; his FR-02/FR-04 game-board interest is partly covered by the shared layout, while Musab owns the board/game execution screen to balance complexity and preserve no-overlap boundaries. (Coordinator may swap Umar/Musab assignments only if both agree and update contracts; the audit split above keeps each assignment independently implementable.)
- Musab (technical design/rules/AI/integration) gets the gameplay screen and AI orchestration because he authored FR-03/FR-05 and knows reducer/AI invariants; he does not rewrite rules/AI.
- Abdullah Rashid (implementation/debugging/Git/testing support; authored FR-06/FR-07/REL/SEC) gets History/Statistics because those are his requirements and involve cached/validated data handling.
- Moawiz (QA/verification/backend-API/testing; authored FR-08/FR-10) gets the persistence hook, backend compatibility adapter/patch, and tests, matching FR-08/FR-10 and his QA role.

No assignment asks anyone to reimplement something that already works (rules, AI, reducer, cache, statistics formulas); every assignment writes missing UI/integration code and tests.

---

## 5. Dependencies and recommended implementation order

### Shared contracts (frozen for all assignments)

```ts
// src/hooks/useGamePersistence.ts — MEMBER 4
export interface PersistenceStatus {
  ready: boolean;
  online: boolean;
  syncing: boolean;
  cacheReset: boolean;
  pendingCount: number;
  lastError: string | null;
}
export function useGamePersistence(
  state: GameState,
  dispatch: Dispatch<GameAction>,
  options?: { baseUrl?: string },
): PersistenceStatus;

// src/views/SetupView.tsx — MEMBER 1
export interface SetupViewProps {
  config: GameConfig;
  hasActiveSession: boolean;
  cacheReset: boolean;
  online: boolean;
  pendingCount: number;
  onConfigure: (patch: Partial<GameConfig>) => void;
  onStart: (firstSymbol: Symbol) => void;
  onOpenHistory: () => void;
  onOpenStatistics: () => void;
}

// src/views/GameView.tsx — MEMBER 2
export interface GameViewProps {
  state: GameState;
  dispatch: Dispatch<GameAction>;
}

// src/views/HistoryView.tsx / StatisticsView.tsx — MEMBER 3
export interface HistoryViewProps { onBack: () => void; }
export interface StatisticsViewProps { onBack: () => void; }
```

Service contract preserved by Member 4: `fetchHistory(baseUrl?) => Promise<HistoryResult>`, `submitGame(record, baseUrl?) => Promise<SubmitResult>`, `flushPending(baseUrl?) => Promise<FlushResult>`, `isBackendConfigured`, `browserOnline`, `DEFAULT_API_BASE`; cache format/version unchanged.

### Sequence

1. **Can start immediately (parallel):**
   - **Member 4** — frontend API adapter + persistence hook + tests, plus backend compatibility patch in coordination with coordinator. (This unblocks final App wiring and live verification; no UI dependency.)
   - **Member 1** — `main.tsx`, SetupView, shared components/CSS, shell logic against contracts. Final `App.tsx` import/build check waits for Members 2/3 view files and Member 4 hook.
   - **Member 2** — GameView/components/tests using existing reducer/AI (no dependency on persistence).
   - **Member 3** — History/Statistics views/tests using existing `fetchHistory` contract/mocks; rebase if Member 4 changes internals (exports unchanged).
2. **Then (after Member 4 hook + Members 2/3 view exports exist):**
   - **Member 1** finalizes `src/App.tsx` wiring, rebases on integrated branches, verifies full `npm run build`, `npx tsc --noEmit`, `npm test`.
   - **Coordinator** reviews all PRs, resolves shared contact issues (props/hook/API exports), ensures merge order keeps `main` buildable where possible (Member 4 services/hook + backend patch → Members 2/3 standalone views → Member 1 shell/App final sweep), deploys/arranges backend compatibility endpoints, runs final acceptance checklist.
3. **Live integration verification (after backend compatibility deployment):**
   - Coordinator/Member 4 verify with deployed backend using `VITE_API_URL` + `CORS_ORIGIN`, curl checks, offline/online flow, restart refresh persistence; Member 2/3/coordinator final UI manual checklist.

### Mermaid dependency diagram

```mermaid
flowchart TD
  subgraph Wave1["Wave 1 — start immediately (parallel)"]
    M4["Member 4 — API adapter, persistence hook, backend compat"]
    M2["Member 2 — GameView / board / controls / AI"]
    M3["Member 3 — History & Statistics views"]
    M1a["Member 1 — SetupView, shell, shared UI/styles"]
  end
  M4 -->|hook contract| M1b["Member 1 — final App.tsx wiring & build check"]
  M2 -->|GameViewProps export| M1b
  M3 -->|History/Stats props exports| M1b
  M1a --> M1b
  M1b --> V["Coordinator — PR review, merge, final integration verification"]
  M4 --> V
  M2 --> V
  M3 --> V
  BE["Backend compatibility endpoints deployed<br/>(coordinator/backend team approval)"] --> V
```

---

## 6. Shared files and coordination rules

| Shared item | Owner / rule |
| --- | --- |
| `src/App.tsx`, `src/main.tsx`, `src/views/SetupView.tsx`, `src/styles.css`, `src/components/layout/*`, `src/components/ui/*` | Member 1 only. Imports Members 2/3 views per exact contracts and Member 4 hook. |
| `src/views/GameView.tsx`, `src/components/game/*` | Member 2 only; scoped `*.module.css` allowed. Uses reducer/AI/statistics helpers; no direct storage/submission. |
| `src/views/HistoryView.tsx`, `src/views/StatisticsView.tsx`, optional `src/components/history/*`, `statistics/*` | Member 3 only; imports `fetchHistory` and domain statistics helpers; no direct cache/network. |
| `src/services/apiClient.ts`, `src/services/apiClient.test.ts`, `src/hooks/useGamePersistence.ts`, root `.env.example` | Member 4 only; exported service API and `HistoryResult` shape frozen for others. |
| `src/domain/**`, `src/ai/**`, `src/state/**`, `src/services/cache.ts`, existing tests (except apiClient test), `package*.json`, `vite.config.ts`, `tsconfig.json` | Read-only for all members; changes only with coordinator approval (bug report first). |
| `backend/` snapshot | Member 4 may add the new compatibility files/test/`.env.example` line only after coordinator coordination on deployment/PR path; nobody modifies existing backend routes/models/auth/config. |
| Cache format `ttt.cache.v1` | Frozen; do not change version/schema in this sprint (D4 risk #5). |
| View props, hook contract, service exports | Frozen as documented above; any change requires coordinator approval and notify affected members. |

No two members own the same implementation file. Shared contracts are interfaces, not shared edit locations.

---

## 7. GitHub branch and merge strategy

### Current repository workflow

- Our frontend repo currently has only `main` (no root `CONTRIBUTING.md` or branch-protection file found locally). The coordinator should check GitHub repository settings/branch protection before members push.
- Safe default for this sprint (used in all assignment files): each member creates a **feature branch** from up-to-date `main`, commits only their files, pushes the branch, and opens a **pull request into `main`**. Members do not merge their own PRs; coordinator reviews and merges.
- Suggested branch names:
  - Member 1: `feature/ui-shell-setup`
  - Member 2: `feature/game-board-ai`
  - Member 3: `feature/history-statistics`
  - Member 4: `feature/backend-integration`
- Conventional commits, small focused commits, no unrelated/untracked deliverable files, no generated coverage/dist/node_modules, no secrets.
- Recommended merge order to keep integration predictable:
  1. Member 4 frontend services/hook (tests green; safe additive change) — backend patch tracked separately/coordinated.
  2. Member 2 GameView and Member 3 History/Statistics views (independent files, standalone tests).
  3. Member 1 App/Setup/shell (rebase on merged exports; final build/test check passes).
  4. Coordinator final integration PR/review if any wiring/docs follow-up needed.
- **Backend repository workflow (Group 07, if using its repo):** `CONTRIBUTING.md` requires feature branches, PR into protected `main` (staging), release PR `main → production`; never push directly to `main`/`production`. The compatibility patch must go through that process or be deployed by the coordinator's approved fork/environment; do not assume write access to the original backend repo.

---

## 8. Integration risks and decisions requiring coordinator attention

1. **Missing D5 deliverable:** the prompt names D5 as integration contract source, but no D5 file exists in repo/workspace. Decision needed: locate/provide D5 and reconcile with D3 IF-04 + this audit before final submission.
2. **Backend repo is Group 07 full platform, not Group 05 backend:** README/member list belong to Group 07. Integrating the entire platform would change our scope (auth, online play, chat, tournaments, etc.). Recommended approach in assignments is additive `/api/v1/game-records` compatibility API only; coordinator must confirm this is acceptable course-wise and deployment-wise.
3. **Backend deployment/ownership:** new compatibility endpoints require the backend snapshot/fork to be deployed (Vercel/MongoDB env) or accepted by Group 07. The frontend commits and tests do not depend on live deployment; live integration verification does. Decision: who owns deploying the patched backend, and what URLs/env values (`VITE_API_URL`, `CORS_ORIGIN`) are used for staging/demo?
4. **Server-side 3x3/online-only mismatch:** backend cannot natively store 4x4 or local friend games. Compatibility endpoint accepts/persists frontend `GameRecord` JSON (validating boardSize/mode) without using backend game engine; it will not make backend's online matchmaking/AI/Tournaments support 4x4. This is intentional for our frontend history/statistics contract; coordinator should note limitation in docs/demo.
5. **Auth/CORS/cookies:** keeping frontend no-auth avoids cookie/CORS restrictions; compatibility endpoints are public/no-auth and need `CORS_ORIGIN` allow-list (or same-origin proxy). If demo uses real backend domain cross-origin, verify preflight `OPTIONS` + `Access-Control-Allow-Headers: Idempotency-Key` and decide whether public unauthenticated writes are acceptable for staging. Production security should restrict CORS/rate-limit later.
6. **Untracked `backend/` snapshot vs `backend.zip`:** only `backend.zip` is committed in Git; unzipped `backend/` exists locally untracked. Coordinator must decide whether to track backend compatibility files in this repo, keep them as patch for backend repo, or vendor subset; avoid accidentally committing 243-file snapshot or nested `.git`.
7. **UI and integration are large for one sprint:** all views absent; four assignments split cleanly, but final App wiring (`Member 1`) depends on exports from three members. Coordinator should enforce interfaces and merge order; all members can start immediately.
8. **Coverage/tests:** existing 88 tests and 80% branch threshold for services must continue passing; Member 4 changes to `apiClient.ts` must not drop coverage. UI tests use jsdom/Testing Library; no new dependencies needed. Backend tests require separate `backend/` deps install; don't modify lockfiles without coordinator approval.
9. **Cache version freeze / offline edge cases:** Member 4 must not change `ttt.cache.v1`; duplicate submission must rely on `idempotencyKey`/server unique constraint and `resultRecorded`, including refresh during pending; StrictMode double effects must not duplicate submissions/fetches.
10. **Scope creep:** backend includes auth/admin/chat/tournaments/leaderboard; not in D2/D3 frontend scope. Do not assign/import them; use only compatibility record endpoints and existing frontend scope.
11. **Documentation structure:** existing deliverables are scattered (`SE_Deliverable_D1..D3` root, `D4/`, `d3/`, `docs/`, `PHASES.md`, `docs/CODE_GUIDE.md`). Coordinator may later reorganize documentation in a dedicated structure; no existing deliverables should be modified during this planning step. These five planning files live under `integration_assignments/`.

---

## 9. Final verification checklist (coordinator after members finish)

### Automated / build

- [ ] Clean checkout/rebase on `main`; `git status` shows only intended files (no secrets, coverage/dist, unrelated untracked deliverables).
- [ ] `npm test` passes all existing 88 tests + new tests.
- [ ] `npm run test:coverage` passes (services branch coverage ≥ 80%; rules remain ≥ 80%/100% per D3/D2).
- [ ] `npx tsc --noEmit` passes in strict mode.
- [ ] `npm run build` succeeds (now that `src/main.tsx` exists) and `npm run dev` serves the app.
- [ ] No unintended `package.json`/lockfile changes or new dependencies.
- [ ] Backend compatibility tests pass in `backend/` if dependencies installed (`npm test` there) and no existing backend route behavior changed.

### Functional end-to-end (browser + optional backend)

- [ ] Setup: defaults (friend, 3x3, X), change mode/board size/symbol, preview updates, AI shows complementary symbol; invalid config message if tested; active game disables config controls.
- [ ] Start Game creates session with random first symbol and renders empty board (3x3 and 4x4).
- [ ] Friend mode: legal moves alternate, occupied-cell click rejected with notice, win in row/column/diagonal and 4x4 4-in-row reflected, draw reflected, winning line highlighted, further moves blocked, read-only after completion.
- [ ] AI mode: AI moves automatically when its turn; human input blocked while AI thinking; AI plays legal move; 4x4 AI responds within budget; restart/cancel during AI turn does not apply stale AI move; AI-first works.
- [ ] Restart asks confirmation with moves, resets board and random first symbol; New Game after completion returns setup/clears session; cancel during setup creates no session.
- [ ] Persistence: active game survives browser refresh; completed game recorded exactly once after refresh/restart; history/statistics show it; corrupt cache resets with visible message.
- [ ] History: newest first, shows board size/mode/result/winner or draw/date, filters work, empty state works, pending badge and cached notice appear offline, loading/error/retry states work.
- [ ] Statistics: played/wins/losses/draws/winRate (`0%` empty) and per-symbol/filters consistent with history; cached/incomplete notice when offline.
- [ ] Backend integration (with `VITE_API_URL` and deployed compatibility routes): `GET /api/v1/health` ok; `POST /api/v1/game-records` 201/200 duplicate via curl; `GET /api/v1/game-records` returns full GameRecord; `GET /api/v1/game-records/stats` returns counters/winRate; invalid payload rejected standard envelope; CORS preflight/headers work from frontend origin; offline queue drains when online and no duplicates on retry; local-only mode (`VITE_API_URL` empty) still fully works.
- [ ] Accessibility: keyboard-only can navigate setup/board/controls/history/stats; visible focus; active player/winning line not colour-only; labels/aria-live on notices; contrast check.
- [ ] Responsive: 360, 768, 1024, 1920 px no horizontal scroll or lost controls.
- [ ] Final deliverable docs/README updated if coordinator requires; D5 reconciled if provided.
