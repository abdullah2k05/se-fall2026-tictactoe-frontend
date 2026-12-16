# Integration Assignment — Member 3

## 1. Assigned member

- **Name:** Abdullah Rashid
- **Student ID:** BSDSF24A007
- **Documented focus:** Implementation, debugging, Git/GitHub, testing support; FR-06 (View Game History), FR-07 (View Statistics and Win Rate), NFR-REL-02, NFR-REL-03, NFR-SEC-01 in D3; implementation/support role in D1.

## 2. Task title

**History and Statistics screens with filters, cached-data states, and validation-safe rendering**

## 3. Objective

Implement the History and Statistics views that present completed games and aggregated win-rate statistics. They must read data through the existing API client (`fetchHistory`) and use the existing pure domain helpers (`filterRecords`, `computeStatistics`, `formatWinRate`), with proper loading, empty, error, cached/offline, pending, and filtered states. Do not modify backend/API internals or game logic.

## 4. Current situation

The repository has data and aggregation logic but no history/statistics screens:

- `src/domain/types.ts` defines `GameRecord`, `HistoryResult` (`records`, `source: 'server' | 'cache' | 'local'`, `complete`), `Statistics`, `GameMode`, `BoardSize`, `Symbol`, and `GameConfig`.
- `src/domain/statistics.ts` already implements `filterRecords(records, filter)`, `computeStatistics(records)` (returns `played`, `wins`, `losses`, `draws`, `winRate`, `bySymbol` with `played/wins/losses/draws/winRate`), and `formatWinRate(value)`.
- `src/services/apiClient.ts` exports `fetchHistory(baseUrl?) => Promise<HistoryResult>`. It returns `source: 'server'` with backend history, `source: 'cache'` with cached history and `complete: false` on backend failure, or `source: 'local'` when no backend is configured. It validates records via `parseRecord` and merges pending records (with `pending: true`).
- `src/services/cache.ts` stores validated history/pending records; views must not read/write it directly.
- `src/views/HistoryView.tsx`, `src/views/StatisticsView.tsx`, `src/App.tsx`, and global styles do not exist yet. Member 1 is creating the shell/navigation and global styles; Member 4 is adapting `apiClient.ts` internals to the backend compatibility API while preserving exported function signatures/types.
- The frontend has React 19, Vitest, jsdom, and Testing Library; do not add dependencies.

## 5. Scope of work

Implement the two views with the exact exported contracts, plus small components/tests:

1. **`src/views/HistoryView.tsx`**

   ```ts
   export interface HistoryViewProps {
     onBack: () => void;
   }
   export function HistoryView(props: HistoryViewProps): React.ReactElement;
   ```

   Requirements:
   - On mount, call `fetchHistory()` from `src/services/apiClient.ts` inside an async effect. Handle unmount cancellation/stale request safely.
   - States: **loading** (visible status), **error** (if `fetchHistory` unexpectedly rejects; show message and Retry), **empty** (explicit empty state when no records match/available), and **success** list.
   - Display completed games newest first (sort by `completedAt` descending if service order is not guaranteed; do not mutate the returned array in place).
   - Each row shows at least: board size (3x3 or 4x4), mode (friend/AI or equivalent label), result/winner or draw, human symbol (if useful), completion date/time (localized/readable ISO string) and pending marker when `record.pending === true`. Do not render arbitrary unvalidated fields; use the typed `GameRecord` fields only.
   - Filters for mode (`all | friend | ai`) and board size (`all | 3 | 4`), applied with `filterRecords`. Changing filters recomputes the visible list; do not mutate stored data. Show filter controls with accessible labels and a clear empty state if filters leave nothing.
   - When `result.complete === false` or `result.source === 'cache'`, show the cached-data notice **`Showing locally cached history.`** clearly (and label local-only data when `source === 'local'`). When pending records exist, show a clear non-blocking queued/offline indication (e.g. "Will sync when backend is available") without hiding records.
   - Do not call `submitGame`, `flushPending`, `readCache`, `writeCache`, or `localStorage` from this view. Do not modify response validation; `fetchHistory` already validates and skips malformed records.
   - Provide a Back/Home action calling `onBack`. Add a Refresh/Retry control to refetch. Use semantic headings/lists and accessible buttons. You may add scoped CSS module files (`HistoryView.module.css` etc.) next to your views; do not edit Member 1's global stylesheet.

2. **`src/views/StatisticsView.tsx`**

   ```ts
   export interface StatisticsViewProps {
     onBack: () => void;
   }
   export function StatisticsView(props: StatisticsViewProps): React.ReactElement;
   ```

   Requirements:
   - On mount call `fetchHistory()` similarly; handle loading, error+retry, empty, and success.
   - Apply the same mode/board-size filters using `filterRecords`; compute stats with `computeStatistics` for the filtered records and format percentages with `formatWinRate`.
   - Display clearly labelled metrics: games played, wins, losses, draws, win rate (`formatWinRate(stats.winRate)`), and per-symbol (`X`/`O`) breakdown if using `bySymbol`. Win rate must show `0%` when there are no games (existing helper handles this; do not divide by zero in the view).
   - Empty state: show the explicit zero/empty state rather than blank content (zeroed counters are acceptable if clearly marked no games).
   - If `result.complete === false` or cached/local source, mark statistics as **incomplete/cached** with a visible notice such as `Statistics are based on cached data and may be incomplete.` and `Showing locally cached history.` where appropriate. Do not present cached data as complete server data.
   - Do not duplicate statistics formulas in the component; import from `src/domain/statistics.ts`. Do not call storage/network APIs directly; use `fetchHistory`.
   - Provide Back/Home action calling `onBack` and accessible markup.

3. **Tests**
   - Add `src/views/HistoryView.test.tsx` and `src/views/StatisticsView.test.tsx` using Testing Library. Mock `../services/apiClient` (`vi.mock`) or stub fetch as appropriate, without modifying service files. Cover:
     - loading state rendered before resolve,
     - server success rendering fields and newest-first order,
     - empty state,
     - cache/partial result shows cached notice and still shows records,
     - pending record marker,
     - filters by mode and board size (including surviving empty results),
     - error/retry path,
     - statistics totals/win rate formatting and `0%` empty state,
     - per-symbol breakdown if implemented,
     - Back button calls `onBack`.
   - Tests must not depend on real timers/network/storage; reset mocks/localStorage between tests as needed. Keep existing 88 tests passing.

## 6. Relevant files

Inspect:

- `src/domain/types.ts` (`GameRecord`, `HistoryResult`, `Statistics`, filters types)
- `src/domain/statistics.ts` and `src/domain/statistics.test.ts`
- `src/services/apiClient.ts` and `src/services/apiClient.test.ts`
- `src/services/cache.ts` (understand validation/fallback, do not modify)
- `docs/CODE_GUIDE.md` sections 1, 5–7, 9
- `d3/d3.md` FR-06, FR-07, NFR-REL-02, NFR-REL-03, NFR-SEC-01, NFR-ACC-01

Create/modify only:

- `src/views/HistoryView.tsx` (new)
- `src/views/HistoryView.test.tsx` (new)
- `src/views/StatisticsView.tsx` (new)
- `src/views/StatisticsView.test.tsx` (new)
- optional small components under `src/components/history/*` or `src/components/statistics/*` that you create
- scoped CSS module files next to your components if desired

## 7. Expected changes

- Fully typed, accessible `HistoryView` and `StatisticsView` meeting the exported props contracts.
- Proper loading/success/empty/error/cached/offline/pending/filter states built on existing `fetchHistory` and `domain/statistics`.
- Component tests covering all states and filters.
- No changes to shared services, domain, reducer, AI, or app shell.

## 8. Dependencies

- **Member 4** owns `src/services/apiClient.ts` and is changing its internal URLs/envelope handling to integrate with the new backend compatibility API. The exported `fetchHistory(baseUrl?: string): Promise<HistoryResult>` signature and result shape will stay unchanged; code against that contract and mock it in tests. You can start immediately; do not import new internal helpers from `apiClient.ts` unless documented in the coordination document.
- **Member 1** owns `src/App.tsx` and will import your views with the exact props contracts above and place them behind navigation. You do not need to edit `App.tsx`; your views can be tested standalone immediately.
- **Member 2** owns `GameView` and does not share your files.
- Existing `domain/statistics` and `services/apiClient` behavior is already implemented; no need to wait for service changes to build against the documented `HistoryResult` contract.

## 9. Restrictions

- Do **not** modify `src/services/**`, `src/domain/**`, `src/state/**`, `src/ai/**`, `src/hooks/**`, `src/App.tsx`, `src/main.tsx`, `src/views/GameView.tsx`, `src/views/SetupView.tsx`, `src/styles.css`, `package.json`, `package-lock.json`, `vite.config.ts`, or `tsconfig.json` without coordinator approval.
- Do **not** read or write `localStorage`/cache directly; always use `fetchHistory` from the API client.
- Do **not** duplicate statistics or filtering formulas; use `filterRecords`, `computeStatistics`, `formatWinRate`.
- Do **not** add dependencies or a charts library; plain React/CSS is sufficient.
- Do **not** edit existing tests; add only new test files.
- Do **not** touch `backend/` or `backend.zip`.
- Do **not** push directly to protected `main`; use a feature branch and PR.

## 10. Acceptance criteria

1. `HistoryView` and `StatisticsView` export the exact props contracts and compile against strict TypeScript.
2. History shows newest-first completed records with board size, mode, result/winner/draw, date, pending marker; empty, loading, error+retry, and cached/local states are distinct and clear; filters work without mutating service data.
3. Statistics displays played/wins/losses/draws/win rate using `computeStatistics`/`formatWinRate`, handles empty history with `0%`, supports filters, and visibly marks cached/incomplete data.
4. All network/data access happens through `fetchHistory`; malformed records never crash a view (client already filters them; views also guard rendering).
5. Tests for both views pass and existing tests still pass; `npx tsc --noEmit` passes for your files.
6. No files outside your scope are modified; no new dependencies.

## 11. GitHub contribution

- Inspect current Git branch/working tree before starting (`git status`, `git branch -a`).
- Branch from up-to-date `main`, for example `feature/history-statistics`:
  ```bash
  git checkout main && git pull
  git checkout -b feature/history-statistics
  ```
- Commit only your files with a Conventional Commit message, for example:
  `feat(views): add history and statistics screens`
- Push your branch and open a PR into `main` per repository workflow; do not merge directly or push to protected `main`.

## 12. Completion report

Report to coordinator:

- branch, commits, PR link,
- files created/changed,
- states and filters implemented, accessibility notes,
- tests/commands run and results (`npm test -- HistoryView StatisticsView`, full `npm test`, `npx tsc --noEmit`),
- any mismatch found between actual `HistoryResult`/API behavior and your assumptions,
- remaining issues or limitations.

## Coding-agent instructions

### Before coding

- Inspect the project structure and read `src/domain/types.ts`, `src/domain/statistics.ts`, `src/domain/statistics.test.ts`, `src/services/apiClient.ts`, `src/services/apiClient.test.ts`, `src/services/cache.ts`, `docs/CODE_GUIDE.md`, and relevant D3 sections.
- Read this entire assignment file and confirm the exact props contracts and existing `HistoryResult` shape from the repository.
- Check the Git branch and working tree; do not overwrite existing or untracked work.

### During implementation

- Work only in your assigned files and scope.
- Follow strict TypeScript and existing conventions; reuse `fetchHistory`, `filterRecords`, `computeStatistics`, `formatWinRate`.
- Do not modify API contracts or service behavior; if `apiClient.ts` changes under Member 4, rebase and keep the documented signature/result contract.
- Do not use mock data as a substitute for the real service call: tests may mock the service, but production views must call `fetchHistory`.
- Handle loading, success, empty, cached/incomplete, pending, and error/retry states; keep accessible labels, headings, focus styles, and non-colour cues.
- Do not modify another member's area.

### After implementation

- Run relevant tests and typecheck (`npm test`, `npx tsc --noEmit`); fix failures introduced by your changes.
- Review `git diff`; do not stage unrelated files.
- Commit with a meaningful message and push your feature branch / open a PR into `main` according to repository workflow; do not push directly to protected `main`.
- Report modified files, implemented functionality, checks performed, and remaining issues.
