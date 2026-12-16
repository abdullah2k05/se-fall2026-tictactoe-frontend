# Integration Assignment — Member 1

## 1. Assigned member

- **Name:** Muhammad Umar Shafiq
- **Student ID:** BSDSF24A050
- **Documented focus:** UI/UX design, game board and game states; FR-02, FR-04, NFR-USE-01, NFR-USE-02, NFR-ACC-01 in D3; initial UI design and visual style in D1.

## 2. Task title

**App shell, setup screen, routing, and shared responsive UI foundation**

## 3. Objective

Create the missing application entry point and the setup experience for the Tic-Tac-Toe frontend, giving the rest of the team a working shell that can mount the Game, History, and Statistics views. The result must be a keyboard-accessible, responsive setup flow that configures a game through the existing reducer and uses the agreed persistence hook and view interfaces.

## 4. Current situation

The repository is the Group 05 React + TypeScript frontend. All pure logic and storage code is implemented and tested (88 tests currently pass), but no React screen exists yet:

- `index.html` loads `/src/main.tsx`, but `src/main.tsx` is **missing**, so `npm run build` fails.
- There is no `src/App.tsx`, no `src/views/`, no `src/components/`, and no CSS file.
- `src/state/gameReducer.ts` already provides `configure`, `start`, `restart`, `cancel`, `newGame`, `restore`, `dismissNotice`, and holds `config`, `session`, `notice`, `aiThinking`, `aiToken`, and `lastCompleted`.
- `src/domain/types.ts` defines `GameConfig`, `DEFAULT_CONFIG` (`mode: 'friend'`, `boardSize: 3`, `humanSymbol: 'X'`), `GameMode`, `BoardSize`, `Symbol`, and type guards `isGameMode`, `isBoardSize`, `isSymbol`.
- `src/services/cache.ts` and `src/services/apiClient.ts` exist; session restore, persistence, and record submission are being wrapped in the hook created by Member 4 (`src/hooks/useGamePersistence.ts`).
- There is no routing library in `package.json`; do **not** add one. Use a small state/hash-based view switch.
- README/PHASES describe phases 6–10 as not started. This task starts phase 6 and the shared styling needed by the remaining screens.

## 5. Scope of work

Implement only the application entry, shell, setup view, shared layout/UI primitives, and global styling:

1. **Application entry**
   - Create `src/main.tsx` that mounts `<App />` into `#root` using `react-dom/client` and imports global styles.
2. **Application shell and routing**
   - Create `src/App.tsx` using `useReducer(gameReducer, initialGameState)` as the single game-state store.
   - Call the agreed hook `useGamePersistence(state, dispatch)` from `src/hooks/useGamePersistence.ts` and use its status for restore readiness, cache-reset notice, online/offline status, pending count, and sync/error display.
   - Show a loading state until `persistence.ready` is true (the hook restores a cached session during startup).
   - Implement navigation between four views using `window.location.hash` (`#/game`, `#/history`, `#/statistics`, and setup/home as the default) with an in-memory fallback state. No new dependency.
   - Render the agreed view components with the exact contracts listed below:
     - `SetupView` from `src/views/SetupView.tsx` (owned by you)
     - `GameView` from `src/views/GameView.tsx` (owned by Member 2)
     - `HistoryView` from `src/views/HistoryView.tsx` (owned by Member 3)
     - `StatisticsView` from `src/views/StatisticsView.tsx` (owned by Member 3)
   - When a game starts, dispatch `configure` for the chosen config, then `start` with a randomly chosen first symbol (`Math.random() < 0.5 ? 'X' : 'O'`), then navigate to `#/game`.
   - On app load, if the persistence hook restores a session, select the game view; otherwise show setup. If a user navigates to history/statistics while a session exists, keep the session alive so they can return to it.
   - Header navigation must include Home/Setup, Game (when a session exists), History, Statistics, and a visible online/offline indicator with a non-colour text label. Show a notice when `persistence.cacheReset` is true: `Saved data could not be read and was reset.` Show a non-blocking error/sync message when `persistence.lastError` is present and show pending count when it is greater than 0.
   - Do not call `submitGame`, `flushPending`, `readCache`, or `writeCache` directly in `App.tsx`; the persistence hook owns those effects.
3. **Setup view**
   - Create `src/views/SetupView.tsx` with this exact exported contract:

     ```ts
     import type { GameConfig, Symbol } from '../domain/types';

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

     export function SetupView(props: SetupViewProps): React.ReactElement;
     ```

   - Controls: game mode (`friend` / `ai`), board size (`3` / `4`), human symbol (`X` / `O`), and a live board preview matching the selected size.
   - Defaults come from `DEFAULT_CONFIG`; changing mode may reset to mode defaults, but preserve valid selected values where D3 allows it.
   - Show the AI's complementary symbol in AI mode.
   - Configuration controls must be disabled while `hasActiveSession` is true, with explanatory visible text/tooltip that a game is active and must be ended/restarted first.
   - Validate selected values with the existing type guards before starting. If an invalid configuration is ever encountered, reset to defaults and display `Invalid configuration; default settings applied.`
   - On Start Game call `onStart` with a random first symbol. Do not create a session inside `SetupView` and do not duplicate rule logic.
   - Include Start, Cancel/Home, History, and Statistics actions with clear labels. Cancel during setup must not create a session (call `onConfigure(DEFAULT_CONFIG)` or simply do not start; App remains on setup).
4. **Shared layout and UI primitives**
   - Create reusable, accessible components under `src/components/layout/` and `src/components/ui/` as needed, for example `AppHeader.tsx`, `Button.tsx`, `Card.tsx`, `Notice.tsx`, and `BoardPreview.tsx`. Keep them small and typed; do not duplicate game rules in them.
   - Use native semantic HTML, buttons for controls, labels tied to inputs, visible focus styles, and text/icon cues in addition to colour.
   - Own the global stylesheet (for example `src/styles.css`) and design tokens/spacing/typography. Make the shell responsive from 360 px to 1920 px with no horizontal scroll. Other members may add scoped CSS module files next to their components; do not edit their files.
5. **Tests**
   - Add `src/views/SetupView.test.tsx` with React Testing Library covering:
     - rendering defaults and board preview for 3x3 and 4x4,
     - changing mode/size/symbol and calling `onConfigure`,
     - AI complementary symbol display,
     - Start Game never passes an invalid symbol and passes either `X` or `O`,
     - controls disabled when `hasActiveSession` is true,
     - History/Statistics actions.
   - Add a focused App shell test (for example `src/App.test.tsx`) for restore/virtual loading and navigation, using mocks for the hook/views if needed. Do not weaken existing tests.

## 6. Relevant files

Inspect:

- `index.html`
- `src/domain/types.ts` (`GameConfig`, `DEFAULT_CONFIG`, type guards)
- `src/state/gameReducer.ts` (`initialGameState`, `gameReducer`, actions)
- `src/services/cache.ts` and `src/services/apiClient.ts` (understand persistence boundaries; do not modify)
- `src/hooks/useGamePersistence.ts` (created by Member 4; agreed contract below)
- `README.md`, `PHASES.md`, `docs/CODE_GUIDE.md`
- `d3/d3.md` sections FR-01, FR-04, FR-09, FR-10 and NFR-USE-01/02, NFR-ACC-01, NFR-PORT-02

Create/modify only:

- `src/main.tsx` (new)
- `src/App.tsx` (new)
- `src/views/SetupView.tsx` (new)
- `src/views/SetupView.test.tsx` (new)
- `src/App.test.tsx` (new, optional if setup tests cover the shell)
- `src/components/layout/AppHeader.tsx` and other layout files you create
- `src/components/ui/*.tsx` and `BoardPreview.tsx` as needed
- `src/styles.css` (new)
- any new test files under `src/` that belong to your files

## 7. Expected changes

- A buildable React app entry point that mounts the shell.
- Setup screen with mode, board size, symbol, preview, validation, and disabled state during an active game.
- Shell renders the correct view based on navigation and session state, uses `useGamePersistence` for restore/sync/offline status, and integrates the other members' exported view components.
- Shared reusable components and responsive/accessible global styling.
- Unit/component tests for setup and shell behavior.

Agreed persistence hook contract (implemented by Member 4, imported by you):

```ts
import type { Dispatch } from 'react';
import type { GameState, GameAction } from '../state/gameReducer';

export interface PersistenceStatus {
  ready: boolean;          // true after initial cache read and restore dispatch
  online: boolean;
  syncing: boolean;
  cacheReset: boolean;     // corrupt/outdated cache was reset on load
  pendingCount: number;    // queued records not yet accepted by backend
  lastError: string | null;
}

export function useGamePersistence(
  state: GameState,
  dispatch: Dispatch<GameAction>,
): PersistenceStatus;
```

Agreed view contracts exported by other members:

```ts
// src/views/GameView.tsx (Member 2)
export interface GameViewProps {
  state: GameState;
  dispatch: Dispatch<GameAction>;
}
export function GameView(props: GameViewProps): React.ReactElement;

// src/views/HistoryView.tsx (Member 3)
export interface HistoryViewProps {
  onBack: () => void;
}
export function HistoryView(props: HistoryViewProps): React.ReactElement;

// src/views/StatisticsView.tsx (Member 3)
export interface StatisticsViewProps {
  onBack: () => void;
}
export function StatisticsView(props: StatisticsViewProps): React.ReactElement;
```

## 8. Dependencies

- **Member 4:** must provide `src/hooks/useGamePersistence.ts` with the exact contract above (restores cached session, persists session, submits completed records, syncs offline queue, exposes status). Your `App.tsx` wiring depends on it.
- **Member 2:** must provide `src/views/GameView.tsx` with the exact props contract above.
- **Member 3:** must provide `src/views/HistoryView.tsx` and `src/views/StatisticsView.tsx` with the exact props contracts above.
- You can start immediately on `main.tsx`, `SetupView`, shared components, global CSS, and `App` shell logic against those contracts. Final full typecheck/build will pass only after the dependent files exist; coordinate with the coordinator and rebase before requesting final merge.
- Existing reducer/state/cache/API modules are already implemented; do not wait to redesign them.

## 9. Restrictions

- Do **not** modify `src/domain/**`, `src/ai/**`, `src/state/**`, `src/services/**`, `src/hooks/useGamePersistence.ts`, `src/views/GameView.tsx`, `src/views/HistoryView.tsx`, `src/views/StatisticsView.tsx`, `package.json`, `package-lock.json`, `vite.config.ts`, or `tsconfig.json` without coordinator approval.
- Do **not** add dependencies, routing libraries, or UI libraries. Use React, existing testing tools, and plain CSS/CSS modules.
- Do **not** duplicate game rules, win detection, statistics math, or persistence/network logic in views. Delegate to `domain`, `state`, `services`, and the persistence hook.
- Do **not** edit existing tests; add new test files only.
- Do **not** modify `backend/` or `backend.zip`.
- Do **not** overwrite unrelated untracked deliverables in the repository root.
- Do **not** push directly to protected `main`; use a feature branch and PR.

## 10. Acceptance criteria

1. `src/main.tsx` mounts `App` and `index.html` loads successfully; `npm run dev` shows a working setup screen instead of a blank page/missing module error.
2. Setup view lets the user choose friend/AI, 3x3/4x4, X/O; preview updates; defaults match `DEFAULT_CONFIG`; invalid config falls back with the specified message.
3. Start Game dispatches configure + start with a random `X`/`O`, creates an active session through the existing reducer, navigates to the game view, and the active session survives a refresh via the persistence hook.
4. Controls are disabled while an active session exists, with visible explanation.
5. Shell navigation reaches Setup, Game (when session exists), History, and Statistics; online/offline, pending count, sync/error, and cache-reset notice are visible and text-labelled.
6. Layout works from 360 px to 1920 px without horizontal scrolling; interactive controls are keyboard reachable with visible focus and semantic labels.
7. New SetupView/App tests pass; existing 88 tests still pass.
8. After dependant members' exports are present: `npm test`, `npx tsc --noEmit`, and `npm run build` pass with no new warnings/errors from your files.

## 11. GitHub contribution

- Check the current branch and working tree first: `git status`, `git branch -a`, `git log --oneline -5`.
- Create a feature branch from up-to-date `main`, for example `feature/ui-shell-setup`:
  ```bash
  git checkout main && git pull
  git checkout -b feature/ui-shell-setup
  ```
- Commit only your files with a Conventional Commit message, for example:
  `feat(ui): add app shell, routing and setup screen`
- Push your branch and open a pull request into `main`. Do not merge it yourself. Check repository branch protection/PR workflow first; if `main` is protected, use the PR only.
- Do not commit unrelated untracked deliverables, generated `coverage/`, `dist/`, or `node_modules/`.

## 12. Completion report

Report back to the coordinator:

- branch name and commit hash(es) / PR link,
- files added or changed,
- setup and shell features implemented,
- tests/commands run and their results (`npm test`, `npx tsc --noEmit`, `npm run build`, and any manual viewport/keyboard checks),
- any contracts from Members 2–4 you had to adjust or are still waiting on,
- any remaining issue or limitation.

## Coding-agent instructions

### Before coding

- Inspect the project structure and read `src/domain/types.ts`, `src/state/gameReducer.ts`, `src/services/cache.ts`, `src/services/apiClient.ts`, `index.html`, `README.md`, `PHASES.md`, and `docs/CODE_GUIDE.md`.
- Read this entire assignment file and the agreed interfaces above.
- Check Git branch and working tree (`git status`, `git branch -a`); do not overwrite existing or untracked work (including `backend/`, `backend.zip`, and deliverable files).
- Confirm the persistence hook and other view files do not already exist or are being written by other members; follow the exact contracts above.

### During implementation

- Work only within the scope and files listed in this assignment.
- Follow the existing conventions: strict TypeScript, small pure helpers, no unnecessary abstraction, existing folder layout.
- Reuse `GameConfig`, `DEFAULT_CONFIG`, `initialGameState`, `gameReducer`, and the view contracts.
- Do not duplicate rules, do not add dependencies, and do not replace real persistence with mock/local-only shortcuts.
- Handle loading, success, invalid input, cache-reset, offline, and error states where required.
- Do not modify another member's area or change shared API/view/hook contracts without coordinator coordination.

### After implementation

- Run relevant tests, typecheck, and build (`npm test`, `npx tsc --noEmit`, `npm run build`). If final build is blocked only by another member's not-yet-merged file, report that clearly and verify your own files/tests as far as possible.
- Fix issues introduced by your changes.
- Review `git diff` and make sure no unrelated files are staged.
- Commit with a meaningful message and push your feature branch / open a PR into `main` following the repository workflow; do not push directly to `main`.
- Report modified files, implemented functionality, checks performed, and remaining issues.
