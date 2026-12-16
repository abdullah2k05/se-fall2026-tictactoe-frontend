# Integration Assignment — Member 2

## 1. Assigned member

- **Name:** Musab Tahir
- **Student ID:** BSDSF24A015
- **Documented focus:** Technical design, rules engine, code review, integration-related work; FR-03, FR-05, NFR-MAIN-01/02/03 in D3; architecture/review role in D1.

## 2. Task title

**Game screen: board, controls, AI turn orchestration, and gameplay accessibility**

## 3. Objective

Build the playable game view that connects the existing, tested game reducer and AI engine to the screen: render 3x3 and 4x4 boards, show status and winning lines, accept legal human input, run AI turns correctly with stale-result protection, and provide restart/confirmation/new-game/cancel controls with accessible keyboard support. Do not rewrite the rules, AI, or reducer; wrap and use them.

## 4. Current situation

The frontend repository has complete domain/AI/state logic but no views:

- `src/domain/types.ts`, `src/domain/rules.ts`, `src/ai/ai.ts`, and `src/state/gameReducer.ts` are implemented and tested.
- `gameReducer` state (`GameState`) contains `config`, `session`, `aiThinking`, `aiToken`, `notice`, and `lastCompleted`.
- Actions available: `move`, `beginAiTurn` (`token`), `completeAiTurn` (`index`, `token`, `meta?`), `restart` (`firstSymbol`, `meta?`), `cancel`, `newGame`, `dismissNotice`.
- `src/state/gameReducer.ts` already protects against stale AI results with `aiToken`, rejects moves after completion, blocks human moves on the AI's turn, and records completed games once via `resultRecorded`/`lastCompleted`.
- `src/ai/ai.ts` exports the pure function `computeMove(board, symbol, boardSize)` returning a legal index or `null`; it supports 3x3 minimax and 4x4 depth-limited search.
- `src/views/GameView.tsx`, `src/components/**`, `src/App.tsx`, and `src/main.tsx` do **not** exist yet.
- `src/state/gameReducer.test.ts` and `src/ai/ai.test.ts` show the intended behavior and fixed-id/time meta helpers.
- The frontend package has React 19, Vitest, jsdom, and `@testing-library/react` / `@testing-library/user-event`; no UI/routing dependency exists and none should be added.

## 5. Scope of work

Implement the game screen components and tests only:

1. **`src/views/GameView.tsx`** with exactly this exported contract:

   ```ts
   import type { Dispatch } from 'react';
   import type { GameState, GameAction } from '../state/gameReducer';

   export interface GameViewProps {
     state: GameState;
     dispatch: Dispatch<GameAction>;
   }

   export function GameView(props: GameViewProps): React.ReactElement;
   ```

   - Render the active session from `state.session`; if no session exists, show a clear message and no board controls (App normally renders SetupView instead).
   - **Board rendering:** render a 3x3 or 4x4 grid from `session.boardSize` and `session.board`. Each cell is a real `<button>` with an accessible name including row/column and current mark/empty state. Support native keyboard activation (Enter/Space) and visible focus; do not rely on colour alone. Use coordinates from `toPosition`/`buildMove` helpers if needed rather than duplicating index math.
   - **Input:** clicking/pressing a cell dispatches `{ type: 'move', index }`. The reducer handles legality, busy AI, turn checks, and notices. Do not implement rule checks in the component. When a move is rejected, display `state.notice` visibly with `aria-live` and dismiss support (`dismissNotice`) if appropriate.
   - **Blocking while AI thinks:** prevent human clicks during the AI's turn/`aiThinking` and label the state clearly (for example "AI is thinking"). Do not rely only on disabled styling for information.
   - **AI turn effect:** when a session exists, mode is `ai`, status is `ACTIVE`, `activeSymbol === aiSymbol`, and it is the AI's turn:
     - capture `state.aiToken`,
     - dispatch `beginAiTurn` with that token,
     - compute the move with existing `computeMove(session.board, session.aiSymbol, session.boardSize)` (handle `null` safely),
     - dispatch `completeAiTurn` with the same token and returned index,
     - ensure cleanup/cancellation cannot apply a stale result after unmount/restart/cancel; the reducer's token is the final guard, but avoid dispatching obsolete results where practical.
     - Because `computeMove` is synchronous and may search on 4x4, use an effect/microtask or timeout with cleanup if appropriate, and keep UI feedback ("AI is thinking") visible. Do not modify `src/ai/ai.ts`.
   - **Status display:** show active player (with label/text, not colour only), mode, board size, human/AI symbols, session status, win/draw/winner announcement, and winning line highlight with non-colour indicator (for example outlines + `aria-label`/text). Show current moves count or round.
   - **Score strip:** show scores derived from completed history through the existing service `fetchHistory()` plus `computeStatistics()` / `filterRecords()` from `src/domain/statistics.ts` if implementing the D3 score strip. Do not read `localStorage` directly and do not create a second rule/score formula. If you keep the score strip minimal, document exactly what is displayed. It must handle backend-offline cache source gracefully (or fall back to cache result from `fetchHistory`) and not block gameplay.
   - **Controls:**
     - Restart: if `session.moves.length > 0`, require confirmation before dispatching `restart`; if no moves, restart directly. On confirm, choose a random first symbol (`Math.random() < 0.5 ? 'X' : 'O'`), dispatch `{ type: 'restart', firstSymbol }`. Keep the confirmation accessible (inline confirmation UI or accessible dialog; avoid `window.confirm` if testing/UX can be done inline).
     - New Game after `WON`/`DRAW`: dispatch `{ type: 'newGame' }`.
     - Cancel/back to setup: dispatch `{ type: 'cancel' }` or `newGame` as appropriate; confirm if progress would be lost, per D3. It must not submit a game that was never completed.
     - Do not allow starting a second move while AI is running.
   - **Completed game:** display result banner; game is read-only; record submission and cache persistence are handled by the App-level `useGamePersistence` hook (Member 4), not by this component. Do not call `submitGame`/`writeCache` inside `GameView`.
   - **Header/navigation:** App owns global header/nav; GameView needs no header. Expose only `GameViewProps` above.
2. **Small focused components** under `src/components/game/` as useful, for example:
   - `Board.tsx` (pure rendering + cell events, props typed),
   - `PlayerStatus.tsx` / `GameStatus.tsx`,
   - `GameControls.tsx`,
   - optional `ScoreStrip.tsx`.
   Keep components reusable and free of rule duplication. You may add scoped CSS module files (`*.module.css`) next to your components; do not edit global `src/styles.css` owned by Member 1.
3. **Tests**
   - Add tests under `src/views/GameView.test.tsx` (and/or component tests) using `@testing-library/react` and `@testing-library/user-event`. Cover:
     - 3x3 and 4x4 board cell counts and accessible labels,
     - legal move dispatch on click/keyboard,
     - occupied/ended move shows visible notice and does not change board (use real reducer wrapper or check dispatch),
     - AI turn effect calls `beginAiTurn`/`completeAiTurn` with matching token and uses `computeMove`; human blocked while AI is thinking; stale token restart/cancel does not apply old AI move,
     - winning line highlight and result banner; draw detection display,
     - restart confirmation when moves exist and no confirmation when empty; New Game after completion dispatch,
     - AI disabled/blocked states and no AI move triggered for friend mode.
   - Inject/set fixed ids/timestamps via reducer `meta` where needed; use fake timers for AI timeout/debounce. Avoid relying on real randomness/time in assertions.

## 6. Relevant files

Inspect:

- `src/domain/types.ts`
- `src/domain/rules.ts` (`cellCount`, `toPosition`, `isLegalMove`, etc.)
- `src/ai/ai.ts`
- `src/state/gameReducer.ts` and `src/state/gameReducer.test.ts`
- `src/domain/statistics.ts` and `src/services/apiClient.ts` if implementing score strip
- `docs/CODE_GUIDE.md` (sections 3, 4, 8)
- `d3/d3.md` FR-02, FR-03, FR-04, FR-05, NFR-USE-01, NFR-USE-02, NFR-ACC-01

Create/modify only:

- `src/views/GameView.tsx` (new)
- `src/views/GameView.test.tsx` (new)
- `src/components/game/*` files you create (new)
- scoped `*.module.css` files for your components (optional)

## 7. Expected changes

- A complete, typed `GameView` exported with the agreed props contract, composed of small accessible board/status/control components.
- AI turn orchestration using existing `computeMove` and reducer token actions, with stale-result safety and visible feedback.
- Restart/cancel/new-game controls with confirmation and completed-game read-only presentation.
- Tests covering play, AI, win/draw, notices, controls, and accessibility labels.
- No changes to rules, AI, reducer, services, or app shell.

## 8. Dependencies

- **Member 1** owns `src/App.tsx`, `src/main.tsx`, and global styles; your `GameView` will be imported there using the exact props contract above. You do **not** need to wait to build `GameView`/components/tests; they can be tested standalone.
- **Member 4** owns persistence/API client and `useGamePersistence`; `GameView` must not handle saving/submission. If you use `fetchHistory` for the score strip, keep the existing exported signature from `src/services/apiClient.ts` (`fetchHistory(baseUrl?) => Promise<HistoryResult>`); Member 4 will preserve it.
- **Member 3** owns History/Statistics views; do not edit them. Score computations must reuse `src/domain/statistics.ts`.
- Your reducer/AI dependencies are already complete; no waiting required to start.

## 9. Restrictions

- Do **not** modify `src/domain/**`, `src/ai/**`, `src/state/**`, `src/services/**`, `src/hooks/**`, `src/App.tsx`, `src/main.tsx`, `src/views/SetupView.tsx`, `src/views/HistoryView.tsx`, `src/views/StatisticsView.tsx`, `src/styles.css`, `package.json`, `package-lock.json`, `vite.config.ts`, or `tsconfig.json` without coordinator approval.
- Do **not** duplicate win/draw/legality logic in components; call the existing domain/reducer modules. If you find a real bug in shared logic, report it to the coordinator instead of silently changing it.
- Do **not** call `submitGame`, `writeCache`, `readCache`, or `localStorage` directly in views.
- Do **not** add dependencies.
- Do **not** edit existing tests; add new test files only.
- Do **not** touch `backend/` or `backend.zip`.
- Do **not** push directly to protected `main`; use a feature branch and PR.

## 10. Acceptance criteria

1. `GameView` compiles with the exact `GameViewProps` contract and renders both 3x3 and 4x4 boards from `GameState`.
2. Human moves dispatch the reducer's `move` action; only existing rules decide legality; notices render with `aria-live`; game-over cells are read-only.
3. AI mode automatically performs exactly one legal AI move per AI turn via `beginAiTurn`/`completeAiTurn` with matching `aiToken`; human input is blocked/visibly explained while AI is thinking; restarting/cancelling during an AI turn cannot apply stale results.
4. Winning line and result are visibly announced with non-colour cues; draw is displayed; active player indicator has text/label not only colour.
5. Restart asks confirmation only when moves exist; New Game appears after completion; controls are keyboard operable with visible focus.
6. All new tests pass and existing domain/AI/state/services tests still pass; `npx tsc --noEmit` passes for your files (full app build once Member 1's shell exists).
7. No rule logic is duplicated in views; no new dependencies; no unrelated files modified.

## 11. GitHub contribution

- Check Git branch/working tree first (`git status`, `git branch -a`, `git log --oneline -5`).
- Branch from up-to-date `main`, for example `feature/game-board-ai`:
  ```bash
  git checkout main && git pull
  git checkout -b feature/game-board-ai
  ```
- Commit only your files with a meaningful Conventional Commit message, for example:
  `feat(game): add board, controls and AI turn orchestration`
- Push the branch and open a PR into `main`. Do not merge it yourself; follow repository branch protection/PR workflow.

## 12. Completion report

Report to the coordinator:

- branch name, commit hash(es), PR link,
- files created/changed,
- behavior implemented (board sizes, AI orchestration, controls, accessibility, score strip if included),
- checks run and results (`npm test`, `npx tsc --noEmit`, manual keyboard/board checks),
- any issue found in shared logic (do not silently fix) or shared interface concerns,
- remaining limitations.

## Coding-agent instructions

### Before coding

- Inspect the project structure and read `src/state/gameReducer.ts`, `src/state/gameReducer.test.ts`, `src/ai/ai.ts`, `src/ai/ai.test.ts`, `src/domain/types.ts`, `src/domain/rules.ts`, `src/domain/statistics.ts`, `src/services/apiClient.ts` if relevant, and `docs/CODE_GUIDE.md`.
- Read this entire assignment file and the exact `GameViewProps` contract.
- Check the Git branch and working tree; do not overwrite existing/untracked work.

### During implementation

- Work only within your assigned files and scope.
- Follow existing TypeScript strict/small-component conventions; reuse existing helpers and components where appropriate.
- Do not introduce unnecessary dependencies; no rule code outside `domain`/reducer; no storage/network calls inside components except the agreed read-only history service if needed for the score strip.
- Do not remove existing functionality or change shared contracts without coordinator coordination.
- Handle active, AI-thinking, completed, win, draw, invalid-action, and no-session states. Use native buttons/keyboard semantics and non-colour cues.
- Do not edit another member's area.

### After implementation

- Run relevant tests, typecheck, and build where possible (`npm test -- GameView` or `npm test`, `npx tsc --noEmit`, `npm run build` once shell exists).
- Fix issues introduced by your changes.
- Review `git diff`; ensure unrelated files are not staged.
- Commit with a meaningful message and push your feature branch / open a PR into `main` per repository workflow; do not push directly to protected `main`.
- Report modified files, implemented functionality, checks performed, and remaining issues.
