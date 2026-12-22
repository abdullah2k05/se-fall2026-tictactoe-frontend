# Tic-Tac-Toe — Frontend

Frontend component for the Tic-Tac-Toe project, Software Engineering, Fall 2026.

- Course: Software Engineering
- Instructor: Prof. Shahid Manzoor
- Group: 05
- Team: Muhammad Abdullah (BSDSF24A020), Muhammad Umar Shafiq (BSDSF24A050), Musab Tahir (BSDSF24A015), Abdullah Rashid (BSDSF24A007), Muhammad Moawiz Sipra (BSDSF24A036)

## What the project is

A browser Tic-Tac-Toe game built with React and TypeScript. It supports 3x3 and 4x4 boards, a friend mode and an AI mode, and keeps a local history with statistics. A REST backend is optional. If no backend URL is set, everything stays in `localStorage` and the game works offline.

Nothing in the code is meant to be clever. Each module has one job, the functions are small, and the tests follow the behaviours written in D3. Any member should be able to open a file and explain it without preparation.

## Deliverables

| File | Description |
| --- | --- |
| `Deliverables/SE_Deliverable_D1_Group_05.pdf` | D1 — Group Agreement |
| `Deliverables/SE_Deliverable_D2_Group_05.pdf` | D2 — Requirements Elicitation (Sprint 1) |
| `Deliverables/SE_Deliverable_D3_Group_05.pdf` | D3 — Specification |
| `Deliverables/SE_Deliverable_D4_Group_05.pdf` | D4 — Risk Assessment |
| `Deliverables/SE_Deliverable_D5_Group_05.pdf` | D5 — Integration Plan |
| `Deliverables/SE_Deliverable_D6_Group_05.pdf` | D6 — Testing |

Editable Word copies for D3, D4 and D6 are in the same folder.

## Current status

The engine is done. The interface is not written yet.

| Phase | Scope | Status |
| --- | --- | --- |
| 1 | Vite + React + TypeScript scaffold, shared types, folder layout | Done |
| 2 | Rules engine: legal moves, win and draw detection, 3x3 and 4x4 | Done |
| 3 | AI engine: minimax on 3x3, depth-limited search on 4x4 | Done |
| 4 | Game state manager: setup, play, restart, cancel, AI turn handling | Done |
| 5 | Local cache and API client with offline fallback | Done |
| 6 | App shell, routing, setup view | Not started |
| 7 | Game board and controls | Not started |
| 8 | History and statistics views | Not started |
| 9 | Styling, responsiveness, accessibility | Not started |
| 10 | Final verification and documentation | Pending |

What this means in practice:

- `npm test` and `npx tsc --noEmit` pass.
- `npm run build` fails. `index.html` loads `src/main.tsx`, and that file does not exist yet.
- There is no screen to open in a browser. The game logic can only be used from code and tests.

The phase plan with the exit criteria for each phase is in [`PHASES.md`](PHASES.md).

## How to run

```bash
npm install        # only needed once
npm test           # 103 unit tests
npm run test:coverage
npx tsc --noEmit   # type check, no output on success
```

The build command will start working once the interface from phases 6 to 8 exists.

## Project layout

```
index.html               HTML entry, currently points at a missing main.tsx
src/
  domain/                board model and game rules, no React
    types.ts             shared types and small type guards
    rules.ts             board creation, legal moves, win and draw detection
    statistics.ts        filters, totals and win rate
  ai/ai.ts               AI move computation
  state/gameReducer.ts   all state transitions through a reducer
  services/
    cache.ts             versioned localStorage cache with validation
    apiClient.ts         optional REST calls, offline fallback, retry queue
  hooks/useGamePersistence.ts  startup restore, session save, offline sync
  test/setup.ts          test environment setup
Deliverables/            final PDF deliverables and editable Word copies
docs/CODE_GUIDE.md       module by module walkthrough
```

## How the pieces fit

1. A view dispatches an action to `gameReducer`.
2. The reducer reads and updates the `Session` and calls `domain/rules` for legality and win detection.
3. When a game finishes, the reducer produces one `GameRecord` and marks the session as recorded.
4. `services/cache` stores the session, the history and any unsent records.
5. `services/apiClient` sends finished games to the backend when one is configured, and falls back to the cache when it is not.
6. `domain/statistics` turns the history into the numbers shown on the statistics screen.

The views that connect these pieces are the remaining work.

## Testing

The suite has 103 tests and runs in about 8 seconds. Coverage is measured for `domain`, `ai`, `state` and `services`, with an 80% branch threshold.

| Area | Branch coverage | Notes |
| --- | --- | --- |
| domain | 100% | rules has 100%, statistics 100% |
| ai | 88.33% | win, block and performance budget cases |
| state | 83.33% | transitions, invalid input, stale AI results |
| services | 81.71% | cache corruption, malformed payloads, offline paths |
| Total | 87.46% | threshold is global |

The tests inject ids and timestamps, so they do not depend on the real clock or randomness.

## Documentation

- [`docs/CODE_GUIDE.md`](docs/CODE_GUIDE.md) explains every module, its important functions, and why it works the way it does.
- [`PHASES.md`](PHASES.md) is the implementation plan.
- D3 in [`Deliverables/`](Deliverables) holds the functional and non-functional requirements the code follows.

## Known limitations

- No user interface yet, so the app cannot be played.
- The 4x4 AI searches to depth 4 with a 1 second budget. It plays well enough for a course project but it is not a perfect player.
- History and statistics depend on `localStorage`. Clearing site data removes them.
- The backend is optional and has no authentication. It is a plain store for finished games, as defined in D3.
- No CI pipeline. Tests and type checks are run locally.
