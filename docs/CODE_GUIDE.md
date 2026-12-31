# Code Guide — Tic-Tac-Toe Frontend

This guide walks through every module in `src/`. It explains what the module does, which functions matter, and why it is built this way. Read it together with D3 (`Deliverables/SE_Deliverable_D3_Group_05.pdf`), which holds the requirements the code follows.

The goal is simple: after reading this, any member should be able to open a file, explain its job to someone else, and answer questions about it.

## The shape of the code

The code is split by responsibility, not by screen.

```
domain/    game model and rules, no React, no browser APIs
ai/        move computation, reads the board and returns an index
state/     one reducer that owns every state transition
services/  storage and network, the only place that touches localStorage or fetch
hooks/     React glue: persistence (save, send, sync) and loading history for the screens
views/     the four screens: Setup, Game, History, Statistics
components/ small pieces the screens are built from (header, board, controls, notices)
```

Rules are never duplicated in the views. A view only renders state and dispatches actions. This keeps the game logic testable in Node and keeps fixes in one place, which is NFR-MAIN-01.

## 1. Domain types — `src/domain/types.ts`

This file defines the vocabulary of the project. Every other module imports from here, so the same `Board`, `Move` and `Session` shapes are used everywhere.

| Type | Meaning |
| --- | --- |
| `Symbol` | `'X'` or `'O'` |
| `BoardSize` | `3` or `4` |
| `GameMode` | `'friend'` or `'ai'` |
| `GameStatus` | `SETUP`, `ACTIVE`, `WON`, `DRAW`, `CANCELLED` |
| `Cell` | a symbol or `null` |
| `Board` | read-only array of cells, index 0 is the top left |
| `Move` | index, row, column and the symbol that was placed |
| `Session` | the current game: board, turn, status, moves, winner, timestamps |
| `GameRecord` | a finished game, kept in history and sent to the backend |
| `Statistics` | totals and win rate for the statistics screen |

The board is stored as a flat array, not a 2D array. Index math is `row * size + col`. This makes win detection a lookup over index lists, and it serialises to `localStorage` without conversion. `rules.ts` provides `toIndex` and `toPosition` so no other file does this arithmetic.

`Session.version` increases with every applied move. It lets a view or an effect notice that the board changed without comparing whole arrays.

Small helpers live here too: `opponentOf`, `isSymbol`, `isBoardSize`, `isGameMode`, `isGameStatus`. The `is*` guards are used when data comes from outside the app, mainly the cache and the network. TypeScript types disappear at runtime, so a guard is the only real check.

## 2. Rules engine — `src/domain/rules.ts`

This is the core of the game and the most tested module. It is pure: no storage, no network, no React, and it never modifies the board it receives. `placeSymbol` and `applyMoveToBoard` return a new array, which keeps the reducer's state updates predictable.

| Function | What it does |
| --- | --- |
| `createBoard(size)` | empty board of 9 or 16 cells |
| `toIndex` / `toPosition` | flat index and row/column conversion |
| `isInside(row, col, size)` | bounds check |
| `isBoardFull(board)` | true when no cell is empty |
| `emptyIndices(board)` | indexes of empty cells, in order |
| `allLines(size)` | every winning line: rows, columns, both diagonals |
| `findWinningLine(board, size, symbol)` | the completed line for a symbol, or `null` |
| `evaluateBoard(board, size, lastSymbol)` | `WON`, `DRAW` or `ACTIVE` after a move |
| `isLegalMove(session, index)` | active game, index in range, cell empty |
| `applyMoveToBoard(...)` | places a symbol, throws on an occupied or out-of-range cell |
| `buildMove(size, index, symbol)` | the `Move` object stored in the session |
| `nextActiveSymbol(symbol)` | the other symbol |

Win detection is created from `allLines`, which builds the lines once per call. For a 3x3 board that is 3 rows, 3 columns and 2 diagonals. For 4x4 it is 4, 4 and 2. A line counts only when every cell in it holds the same symbol, so the same code handles both board sizes and the "3 in a row" and "4 in a row" rules from D3.

`evaluateBoard` checks the symbol that just moved, not the whole board. That is enough, because only the new move can create a line. It returns the winning line so the interface can highlight it.

`isLegalMove` is the single gate for input. The reducer calls it before touching the board and uses the result to build a message for the player.

Errors are thrown only for programmer mistakes, not player mistakes. An occupied cell from a click is rejected by `isLegalMove` with a notice, while `applyMoveToBoard` throwing means some code skipped that check.

## 3. AI engine — `src/ai/ai.ts`

`computeMove(board, symbol, boardSize, options)` returns the index the AI wants, or `null` when the board is full. It depends on `domain/rules` and nothing else.

The order of work inside it:

1. Return the only empty cell if one is left.
2. Take an immediate win if one exists.
3. Block an immediate win by the opponent.
4. Otherwise run the search.
5. If anything throws, return the first legal cell.

Step 2 and 3 matter more than they look. They make the AI feel competent in the situations a player notices first, and they cost one pass over the board. The full search handles everything else.

On 3x3 the search runs to the end of the game (`maxDepth` equals the number of empty cells). That is a complete minimax, so the AI cannot lose. On 4x4 a complete search is too slow, so it searches to depth 4 and scores the position with `lineScore`, a heuristic that values own lines, penalises opponent lines, and gives a small bonus to central cells. Alpha-beta pruning cuts branches that cannot affect the result.

Both cases have a time budget: 500 ms for 3x3 and 1000 ms for 4x4, matching NFR-PERF-02. The clock is checked inside the search and the loop stops when the deadline passes, returning the best move found so far. `options.now` and `options.timeBudgetMs` are injectable, which is how the tests check the budget without waiting for real time.

Moves are ordered centre first. Good moves are tried earlier, which makes pruning more effective and produces sensible play even if the deadline ends the search early.

The function has no side effects and no memory between calls. That is deliberate: the state manager decides whose turn it is, the AI only answers a question about a board.

## 4. Game state manager — `src/state/gameReducer.ts`

All game state lives in one `GameState` and changes through one reducer. There is no second source of truth and no hidden mutation.

```ts
GameState = {
  config,        // mode, board size, human symbol
  session,       // null, or the current game
  aiThinking,    // true while the AI move is pending
  aiToken,       // guards against stale AI results
  notice,        // the message shown after invalid input
  lastCompleted, // the record produced by the last finished game
}
```

| Action | Effect |
| --- | --- |
| `configure` | merge a partial config, e.g. select 4x4 |
| `start` | create a session with the chosen first symbol |
| `move` | apply a human move if it is legal |
| `beginAiTurn` | mark the AI as thinking, only on the AI's turn |
| `completeAiTurn` | apply the AI move if its token is still current |
| `restart` | same config, fresh board |
| `cancel`, `newGame` | clear the session and return to setup |
| `restore` | load a session from the cache after a refresh |
| `dismissNotice` | clear the feedback message |

Three invariants are worth remembering, because each one fixes a real bug:

- **`aiToken`.** Every start, restart, cancel and restore increases the token. An AI computation carries the token it was created with. If the player restarts while the AI is thinking, the old result arrives with a stale token and is ignored. Without this, a move from the previous game would land on the new board.
- **`resultRecorded`.** A finished session produces a `GameRecord` once. `withRecord` skips sessions already marked as recorded, so restoring a completed game after a refresh does not append it to history twice. This supports NFR-REL-03.
- **`version`.** Incremented on every applied move. It gives the view a cheap way to know the board changed.

`toRecord` builds the record with `id` and `idempotencyKey` set to `<sessionId>#result`. The key is derived from the session, not from time, so retries and duplicate completions carry the same key and the backend can reject the duplicate.

Illegal input does not throw and does not change the session. `applyMove` returns the same state with a specific `notice`: the game is not active, the AI is thinking, the cell is taken, the cell is outside the board. The interface shows that text, which is what NFR-USE-02 asks for.

`meta.id` and `meta.now` exist so tests can build sessions with fixed ids and timestamps. In the app they are omitted and `crypto.randomUUID()` and `new Date().toISOString()` are used.

The reducer does not call the AI or the network. The view (or a future effect) dispatches `beginAiTurn`, computes the move with `computeMove`, then dispatches `completeAiTurn`. Keeping those steps outside the reducer means the reducer stays synchronous and easy to test.

## 5. Local cache — `src/services/cache.ts`

The cache is one `localStorage` key, `ttt.cache.v1`, holding the active session, the history and the records waiting to be sent.

```ts
CacheData = {
  version: 1,
  session: Session | null,
  history: GameRecord[],
  pending: GameRecord[],
}
```

Reading goes through validation, not `JSON.parse` and trust. `parseSession` and `parseRecord` check every field they need, rebuild the object from known fields, and drop anything they do not understand. Unknown fields are ignored instead of rejected, so an older client can still read data written by a newer one.

`readCache` handles four bad situations:

| Situation | Result |
| --- | --- |
| no storage available | empty cache, no reset |
| nothing stored | empty cache, no reset |
| corrupt JSON | remove the key, empty cache, `reset: true` |
| version mismatch | remove the key, empty cache, `reset: true` |
| a malformed session inside valid JSON | session dropped, `reset: true` |

Malformed game records inside a valid cache are skipped one by one, so one bad entry does not throw away the rest of the history. The `reset` flag lets the app tell the player that stored data was discarded instead of failing silently.

`writeCache` takes a partial object and keeps the sections that were not passed. That means saving a session does not erase history. A failed write returns `false` rather than throwing, because private browsing and quota limits are normal conditions here, not crashes.

The record helpers are deliberately plain: `upsertRecord` replaces by id, `removeRecord` filters by id, `mergeRecords` joins two lists without duplicates. They are small and easy to read on purpose.

The cache is the reason the game survives a refresh and works offline, which covers NFR-REL-02 and part of FR-10.

## 6. API client — `src/services/apiClient.ts`

The backend is optional. The base URL comes from `VITE_API_URL` (for example `http://localhost:3000/api/v1`); if it is empty, the client never calls `fetch` and everything goes to the cache. That keeps the project runnable with no server at all, which is what the D3 scope says.

| Function | Behaviour |
| --- | --- |
| `isBackendConfigured(base)` | true when a base URL exists |
| `fetchHistory(base)` | `GET /game-records`, returns records plus where they came from |
| `submitGame(record, base)` | `POST /game-records` with an `Idempotency-Key` |
| `flushPending(base)` | resends queued records in order |
| `browserOnline()` | `navigator.onLine`, true when unavailable |

`fetchHistory` returns a `source` of `server`, `cache` or `local`, and a `complete` flag. The history view will show a cached-data label when `complete` is false, so the player knows the list may be behind. Records still in the queue are merged in and marked `pending`, so a finished game never disappears from the list while it waits to be sent.

The backend wraps every answer as `{ success, data }`. The client unwraps it, and for lists it accepts `data.records`, `data.games` or a plain array.

`submitGame` sends the record with its idempotency key. Our backend route answers `201` for a new game and `200` for a repeat. A `409` from another server also means the server already has this game, which counts as success and removes it from the queue. Any other non-2xx status or a network error puts the record in `pending` and returns `persisted: false`. The session is already saved in the cache, so a backend failure never loses a game or blocks play, which is NFR-REL-01.

Requests use a 5 second timeout through `AbortSignal.timeout`. `flushPending` stops at the first failure instead of hammering a server that is down, leaving the rest queued for the next attempt.

Payload validation happens on the way in, through `parseRecord` from the cache module. The client never renders or stores a record it has not validated, which covers NFR-SEC-01.

## 7. Statistics — `src/domain/statistics.ts`

History records are turned into numbers here, again with pure functions.

- `filterRecords(records, filter)` keeps records by mode and board size, and accepts `'all'`.
- `computeStatistics(records)` returns played, wins, losses, draws, overall win rate and the same breakdown per symbol.
- `formatWinRate(value)` prints `0%` or `62.5%`, with one decimal only when needed.

A record is a win when `winner` is not `null` and equals the record's `humanSymbol`. A draw has `winner: null`. Counting per symbol means the same history can answer "how do I do as X" without a second pass over storage.

The win rate is rounded to one decimal, and an empty history returns `0`, not `NaN`. Both are small decisions that avoid check-and-fix code in the views.

## 8. One move, end to end

Friend mode, human turn:

1. The board view calls `onCellClick(index)`.
2. The app dispatches `{ type: 'move', index }`.
3. `applyMove` checks `isLegalMove`. If it fails, the state gets a notice and nothing else changes.
4. `applyMoveToBoard` returns a new board, `buildMove` records the move, and `evaluateBoard` checks the result.
5. The reducer sets the next symbol, or sets `WON`/`DRAW` with the winning line.
6. On completion, `withRecord` creates the `GameRecord` once and sets `resultRecorded`.
7. `useGamePersistence` sees the new session and saves it to the cache. It sees the new `lastCompleted` record and sends it once through `submitGame`.
8. The History and Statistics screens load records through `fetchHistory` and recompute their numbers with `domain/statistics`.

AI mode adds two steps between 5 and 6: dispatch `beginAiTurn` with the current token, call `computeMove`, then dispatch `completeAiTurn` with the same token.

## 8a. Hooks — `src/hooks/`

**`useGamePersistence(state, dispatch)`** is called once, in `App.tsx`. It is the only place that saves or sends anything.

- On mount it reads the cache once. If the cache was corrupt it reports `cacheReset`. If there is an unfinished game it dispatches `restore`.
- After every session change it writes the session to the cache.
- When `lastCompleted` changes it calls `submitGame` once per record id. A `Set` of ids sent so far stops React StrictMode's double effects from sending twice.
- When the browser fires `online`, it flushes the pending queue.
- If records are still pending, it retries on a timer: 2 s, then 4 s, 8 s, and so on up to 30 s. It skips the retry while the browser is offline. This covers the case where the network is fine but the backend was down, because no `online` event fires then.
- Only one sync runs at a time. A second call joins the one that is running. Without this, a 5 s request timeout and a 2 s retry would stack requests on top of each other.

It returns `ready`, `online`, `syncing`, `cacheReset`, `pendingCount` and `lastError`. The header and setup screen show them.

**`useHistory(errorMessage, refreshKey)`** loads history for the History and Statistics screens, and handles loading, error and retry. When `refreshKey` changes (the App passes the pending count), it loads again quietly, without a loading message. That is how a "Pending sync" badge disappears by itself once the game is sent.

## 8b. Views and components

| File | Job |
| --- | --- |
| `App.tsx` | hash routing (`#/`, `#/game`, `#/history`, `#/statistics`), header, calls `useGamePersistence` |
| `views/SetupView.tsx` | mode, board size and symbol, live board preview, disabled while a game is active |
| `views/GameView.tsx` | runs the AI turn with `beginAiTurn` / `computeMove` / `completeAiTurn`, shows notices |
| `components/game/Board.tsx` | one real `<button>` per cell, with labels like "Row 1, column 2, X, winning line" |
| `components/game/GameControls.tsx` | Restart / Cancel with inline confirmation (Escape closes it), New Game after the end |
| `components/game/GameStatus.tsx` | whose turn it is and the result, in text, not only colour |
| `components/game/ScoreStrip.tsx` | wins and draws for the current mode and board size, from history |
| `views/HistoryView.tsx` | newest first, mode and size filters, pending and cached labels |
| `views/StatisticsView.tsx` | played, wins, losses, draws, win rate, per symbol, marked when data is cached |

## 9. Requirements covered

| Requirement | Where it is handled | State |
| --- | --- | --- |
| FR-01 configure and start | `configure`, `start`, `createSession` | done |
| FR-02 make a move | `isLegalMove`, `applyMove`, reducer `move` | done |
| FR-03 win or draw | `evaluateBoard`, `findWinningLine` | done |
| FR-04 restart, cancel, new game | reducer actions | done |
| FR-05 AI move | `computeMove`, `beginAiTurn`, `completeAiTurn` | done |
| FR-06 history | `fetchHistory`, `filterRecords`, cache | done |
| FR-07 statistics | `computeStatistics`, `formatWinRate` | done |
| FR-08 scores and persistence | `toRecord`, `submitGame`, exactly-once recording | done, score strip in `ScoreStrip.tsx` |
| FR-09 board size and symbols | `config`, `createBoard`, `BoardSize` | done |
| FR-10 restore and offline | `restore`, `readCache`, API fallback | done |
| NFR-MAIN-01 no rules in views | views only dispatch actions, rules live in `domain` | done |
| NFR-MAIN-02 strict TypeScript | `tsconfig.json` with `strict` | done |
| NFR-MAIN-03 rules coverage | `rules.test.ts`, 100% branches | done |
| NFR-PERF-02 AI time budget | `timeBudgetMs` with injected clock | done |
| NFR-REL-01 to 03 | cache-first writes, idempotency key, validated reads | done |
| NFR-SEC-01 payload validation | `parseRecord`, `parseSession` | done |

## 10. Tests at a glance

| File | Covers |
| --- | --- |
| `domain/rules.test.ts` | board creation, legal moves, every win direction, draw, winning line |
| `domain/statistics.test.ts` | filtering, totals, per-symbol numbers, empty history |
| `ai/ai.test.ts` | legal moves, winning move, blocking, budget, fallback |
| `state/gameReducer.test.ts` | transitions, illegal input, restart, cancel, stale AI results, exactly-once recording |
| `services/cache.test.ts` | round trip, corrupt data, version mismatch, malformed entries, partial writes |
| `services/apiClient.test.ts` | offline mode, submit, 409, failure queue, flush order |
| `hooks/useGamePersistence.test.tsx` | restore, cache reset, save, send once, offline queue, retry backoff, no overlapping syncs |
| `views/*.test.tsx`, `App.test.tsx` | setup, game board and AI turns, history, statistics, header |

Run `npm run test:coverage` to see the numbers. The branch threshold is 80% across the four modules, and `rules.ts` is at 100%.

## 11. Decisions worth remembering

- The board is a flat array because it indexes, serialises and compares without conversion.
- The session id is generated once, and the record id is derived from it. That single decision gives idempotency for free.
- The reducer never calls the AI or the network. Side effects stay in `GameView` (AI) and `useGamePersistence` (saving).
- The AI overrides its search with immediate win and block checks, because those are the moves players judge it by.
- The cache validates instead of trusting. The cost is a few lines per entity, and the benefit is that a corrupt entry cannot break a game in progress.
- No abstraction was added for a future feature. If a second storage backend or a second AI difficulty is ever needed, it will be added when that work starts.
