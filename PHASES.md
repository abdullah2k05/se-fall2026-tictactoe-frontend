# Implementation Phases — Tic-Tac-Toe Frontend

Source: D1 (Group Agreement), D2 (Requirements Elicitation), D3 (Specification v1.0).

Stack: React + TypeScript (strict), Vite, Vitest. No authentication, no backend in scope — the
API Client uses an optional REST backend and falls back to `localStorage` so the app is fully
playable offline.

## Status (2026-12-31)

All ten phases are done. Each phase below keeps its original plan, and a **Delivered** line says
what was actually built and where. When the delivered work differs from the plan, the line says so.

## Phase 1 — Project foundation
- Vite React-TS scaffold, strict tsconfig, ESLint, Vitest + coverage.
- Shared domain types (`Symbol`, `BoardSize`, `GameMode`, `GameStatus`, `Move`, `Session`,
  `GameRecord`, `Statistics`).
- Folder layout: `src/domain`, `src/ai`, `src/state`, `src/services`, `src/views`, `src/components`.

Exit: build and empty test suite pass.

**Delivered:** 2026-11-10, Muhammad Abdullah. ESLint was not added; `npm run lint` runs `tsc --noEmit` instead.

## Phase 2 — Rules engine (FR-02, FR-03, FR-09; NFR-MAIN-01/03)
- Board creation, legal-move validation, move application, turn alternation.
- Win detection for 3×3 (3 in a row) and 4×4 (4 in a row), all directions.
- Draw detection, winning-line capture, read-only completed sessions.
- Unit tests ≥ 80% branch coverage of the rules module.

Exit: rules tests pass with coverage.

**Delivered:** 2026-11-10, Muhammad Abdullah. `rules.ts` is at 100% branch coverage.

## Phase 3 — AI engine (FR-05)
- `computeMove(board, symbol, boardSize)` pure function.
- Full minimax on 3×3; depth-limited heuristic search on 4×4 with a time budget.
- Illegal/failed computation fallback to first legal cell.
- Unit tests for legality, blocking, winning moves, and performance budget.

Exit: AI tests pass, move < 500 ms (3×3) / 1000 ms (4×4) on test hardware.

**Delivered:** 2026-11-10, Muhammad Abdullah. In the browser check on 2026-12-31 the 4×4 AI answered in about 0.4 s.

## Phase 4 — Game State Manager (FR-01, FR-02, FR-04, FR-05, FR-08)
- Single source of truth: `SETUP → ACTIVE → WON | DRAW | CANCELLED`.
- Actions: configure, start, move, restart, cancel, new game, AI turn coordination.
- Random first turn, exactly-once `GameCompleted` event, score counters.
- AI request tokens so restart discards pending AI results.
- Unit tests for transitions, illegal moves, restart confirmation, completion-once.

Exit: state tests pass.

**Delivered:** 2026-11-10, Muhammad Abdullah. Score counters are not kept in the reducer. The score strip works them out from history instead, so there is only one source of truth.

## Phase 5 — Local cache and API client (FR-06, FR-08, FR-10; NFR-REL-01/02/03, NFR-SEC-01)
- Versioned, validated `localStorage` cache: active session, cached history, pending queue.
- API Client: `POST /games` (idempotency key), `GET /games`, `GET /stats`.
- Payload validation, tolerant of unknown fields, rejects malformed records.
- Offline fallback, ordered retry of pending records, online/offline indicator.
- Unit tests for cache corruption, validation, idempotency, fallback.

Exit: service tests pass.

**Delivered:** 2026-11-10, Muhammad Abdullah. Later changed by Muhammad Moawiz Sipra (`f845fa3`) to use `/api/v1/game-records` and the backend's `{ success, data }` envelope. Statistics are calculated in the browser, so `GET /stats` is not called by the frontend. See the D5 addendum.

## Phase 6 — App shell, routing, setup view (FR-01, FR-09, FR-10)
- App Shell + hash router; restore session/cache on load.
- Home/Setup: mode, board size, symbol, board preview, validation, defaults.
- Disabled configuration during an active game; Cancel returns home.
- Shared header with online/offline status and navigation.

Exit: setup flow works end-to-end.

**Delivered:** PR #2 (2026-12-24), Muhammad Umar Shafiq. The restore on load comes from the `useGamePersistence` hook (Muhammad Moawiz Sipra, `f845fa3`).

## Phase 7 — Game board and controls (FR-02, FR-03, FR-04, FR-05)
- Board rendering, symbols, active-player indicator, score strip, result banner.
- Winning-line highlight; keyboard-operable cells with focus indicators.
- Restart (confirmation when moves exist), Cancel, New Game.
- AI turn blocking, feedback, and failure handling.

Exit: full friend and AI games playable.

**Delivered:** PR #3 (2026-12-25), Musab Tahir. Restart and Cancel ask for confirmation inline once moves exist. Turn and win display were polished in PR #6.

## Phase 8 — History and statistics (FR-06, FR-07)
- History: newest first, filters by mode/board size, empty state, cached-data label.
- Statistics: played, wins, losses, draws, win rate (0% when empty), filtered stats.
- Empty states and incomplete-data marking.

Exit: history/statistics reflect completed games after refresh.

**Delivered:** PR #4 (2026-12-25), Abdullah Rashid. On 2026-12-31 both screens moved to a shared `useHistory` hook, which also reloads them quietly when a pending game syncs.

## Phase 9 — Styling, responsiveness, accessibility (NFR-USE-01/02, NFR-PORT-01/02, NFR-ACC-01)
- Responsive layout 360–1920 px, no horizontal scroll.
- Non-colour active-player cues; visible focus; WCAG AA contrast.
- Invalid-action feedback within 100 ms.

Exit: manual viewport and keyboard checks pass.

**Delivered:** styles in PR #2, checks and polish in PR #6 (2026-12-31), Muhammad Umar Shafiq. Report: `integration_assignments/muhammad_umar_shafiq_ui_verification.md`.

## Phase 10 — Verification and documentation
- Full test suite with rules coverage ≥ 80% branches; production build.
- README updated with run/test/build instructions and requirement mapping.
- Final review against D3 functional and non-functional requirements.

Exit: `npm run lint`, `npm run test:coverage`, `npm run build` all pass.

**Delivered:** 2026-12-31.

- Live integration with Group 07's backend and MongoDB, PR #7, Muhammad Moawiz Sipra.
- Sync retry fix (no overlapping requests, backoff up to 30 s, no retry while offline) and the History pending-badge fix, Muhammad Abdullah.
- README, PHASES, code guide, D5 addendum, demo script and final verification report, Muhammad Abdullah.
- Results: 157 frontend tests, 361 backend tests, 88.72% branch coverage, build passes, 23/23 browser checks and 6/6 sync checks pass. Details in `final_tasks/FINAL_VERIFICATION.md`.
