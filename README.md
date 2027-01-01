# Tic-Tac-Toe — Frontend

Frontend component for the Tic-Tac-Toe project, Software Engineering, Fall 2026.

- Course: Software Engineering
- Instructor: Prof. Shahid Manzoor
- Group: 05 (frontend). Backend bought from Group 07.
- Team: Muhammad Abdullah (BSDSF24A020), Muhammad Umar Shafiq (BSDSF24A050), Musab Tahir (BSDSF24A015), Abdullah Rashid (BSDSF24A007), Muhammad Moawiz Sipra (BSDSF24A036)

## What the project is

A browser Tic-Tac-Toe game built with React and TypeScript. You can play on a 3x3 or 4x4 board, against a friend on the same screen or against the AI. Every finished game is saved, and there are History and Statistics screens that show your games and your win rate.

The backend is optional:

- **No backend set:** everything is saved in the browser (`localStorage`). The app works fully offline.
- **Backend set:** finished games are also sent to Group 07's backend. If the backend or the network is down, games wait in a queue and are sent once it comes back. Nothing is lost and nothing is sent twice.

We kept the code simple on purpose. Each module has one job, functions are small, and the tests follow the behaviours written in D3. Any member should be able to open a file and explain it.

## Live demo

- **Game:** https://tictactoe.mabdullah.top
- **Backend API:** https://tictactoe-api.mabdullah.top/api/v1 (try `/health` or `/game-records`)

Both are deployed on Vercel from this repository's `main` branch, so every push to `main` redeploys them. See "Deployment" below.

## Deliverables

| File | Description |
| --- | --- |
| `Deliverables/SE_Deliverable_D1_Group_05.pdf` | D1 — Group Agreement |
| `Deliverables/SE_Deliverable_D2_Group_05.pdf` | D2 — Requirements Elicitation (Sprint 1) |
| `Deliverables/SE_Deliverable_D3_Group_05.pdf` | D3 — Specification |
| `Deliverables/SE_Deliverable_D4_Group_05.pdf` | D4 — Risk Assessment |
| `Deliverables/SE_Deliverable_D5_Group_05.pdf` | D5 — Integration Plan |
| `Deliverables/SE_Deliverable_D5_Group_05_Addendum.pdf` | D5 addendum — what changed between the plan and the real integration |
| `Deliverables/SE_Deliverable_D6_Group_05.pdf` | D6 — Testing |

Editable Word copies for D3, D4 and D6 are in the same folder. The D5 addendum also has a Markdown copy.

## Current status

The app is finished and playable. All phases are done.

| Phase | Scope | Status |
| --- | --- | --- |
| 1 | Vite + React + TypeScript scaffold, shared types, folder layout | Done |
| 2 | Rules engine: legal moves, win and draw detection, 3x3 and 4x4 | Done |
| 3 | AI engine: minimax on 3x3, depth-limited search on 4x4 | Done |
| 4 | Game state manager: setup, play, restart, cancel, AI turn handling | Done |
| 5 | Local cache and API client with offline fallback | Done |
| 6 | App shell, routing, setup view | Done (PR #2) |
| 7 | Game board and controls | Done (PR #3) |
| 8 | History and statistics views | Done (PR #4) |
| 9 | Styling, responsiveness, accessibility | Done (PR #2, polish in PR #6) |
| 10 | Backend integration, verification and documentation | Done (PRs #6, #7 and the final verification PR) |

What this means in practice:

- `npm test`, `npx tsc --noEmit` and `npm run build` all pass.
- `npm run dev` opens the full game in the browser.
- The frontend was tested live against Group 07's backend with a real MongoDB database. See [`integration_assignments/muhammad_moawiz_sipra_live_integration_report.md`](integration_assignments/muhammad_moawiz_sipra_live_integration_report.md).

The phase plan with the exit criteria for each phase is in [`PHASES.md`](PHASES.md).

## How to run

You need Node.js 22. That is what we tested on, and the backend pins it in `backend/.nvmrc`.

```bash
npm install          # only needed once
npm run dev          # open http://localhost:5173
npm test             # 157 unit and component tests
npm run test:coverage
npx tsc --noEmit     # type check, no output on success
npm run build        # production build into dist/
```

With no extra setup the app runs in local-only mode. That is enough to play and to see history and statistics.

### Running with the backend (optional)

The backend lives in `backend/`. It is Group 07's Next.js app, plus the record routes we added for our frontend.

1. Install it:

   ```bash
   cd backend
   npm install
   ```

2. Create `backend/.env.local`. Never commit it, it holds your database password:

   ```
   MONGODB_URI=<your MongoDB connection string>
   MONGODB_DB=tictactoe_dev
   SESSION_SECRET=<any long random string>
   CORS_ORIGIN=http://localhost:5173
   ```

3. Start it with `npm run dev`. It runs on http://localhost:3000.

4. In the project root, copy `.env.example` to `.env.local` and set:

   ```
   VITE_API_URL=http://localhost:3000/api/v1
   ```

5. Restart `npm run dev` in the root. Finished games now go to MongoDB as well.

Quick check that the backend is up:

```bash
curl http://localhost:3000/api/v1/health
curl http://localhost:3000/api/v1/game-records
```

## Deployment

There are two Vercel projects, both linked to this repository:

| Project | Root directory | Domain | Environment variables |
| --- | --- | --- | --- |
| `tictactoe` (frontend, Vite) | `.` | `tictactoe.mabdullah.top` | `VITE_API_URL=https://tictactoe-api.mabdullah.top/api/v1` |
| `tictactoe-api` (backend, Next.js) | `backend` | `tictactoe-api.mabdullah.top` | `MONGODB_URI`, `MONGODB_DB=tictactoe_prod`, `APP_ENV=production`, `SESSION_SECRET`, `CORS_ORIGIN=https://tictactoe.mabdullah.top` |

Things to know:

- `VITE_API_URL` is baked into the frontend when it builds. If you change it, redeploy the frontend.
- The backend only accepts game saves from the address in `CORS_ORIGIN`. Vercel preview links will show "Pending sync". Use the real domain for the demo.
- MongoDB Atlas must allow `0.0.0.0/0` under Network Access, because Vercel's servers don't have fixed IPs.

## Project layout

```
index.html                 HTML entry, loads src/main.tsx
src/
  main.tsx                 mounts the app
  App.tsx                  shell: routing (#/, #/game, #/history, #/statistics), header, persistence status
  styles.css               global styles, design tokens, responsive layout
  domain/                  board model and game rules, no React
    types.ts               shared types and small type guards
    rules.ts               board creation, legal moves, win and draw detection
    statistics.ts          filters, totals and win rate
  ai/ai.ts                 AI move computation
  state/gameReducer.ts     every state transition goes through this reducer
  services/
    cache.ts               versioned localStorage cache with validation
    apiClient.ts           optional REST calls, offline fallback, retry queue
  hooks/
    useGamePersistence.ts  restore on load, save the session, send finished games, sync the queue
    useHistory.ts          loads history for the History and Statistics screens
  views/                   SetupView, GameView, HistoryView, StatisticsView
  components/
    layout/                AppHeader
    ui/                    Notice, BoardPreview
    game/                  Board, GameStatus, GameControls, ScoreStrip
  test/setup.ts            test environment setup
backend/                   Group 07 backend + our /api/v1/game-records routes
Deliverables/              final PDF deliverables and editable copies
docs/CODE_GUIDE.md         module by module walkthrough
integration_assignments/   integration plan, member assignments and their reports
final_tasks/               last tasks before evaluation, demo script, final verification
```

## How the pieces fit

1. A view dispatches an action to `gameReducer`.
2. The reducer updates the `Session` and calls `domain/rules` for legality and win detection.
3. When a game finishes, the reducer creates one `GameRecord` and marks the session as recorded.
4. `useGamePersistence` (called once in `App.tsx`) does all the saving:
   - on load it reads the cache and restores an unfinished game,
   - it saves the session to the cache after every change,
   - it sends each finished game once through `apiClient`,
   - if sending fails, the game stays in the pending queue and is retried when the browser comes back online, or on a timer that backs off from 2 s up to 30 s.
5. History and Statistics load records through `fetchHistory`. Statistics are calculated in the browser with `domain/statistics`, so they also work offline.

Views never touch `localStorage` or `fetch` directly, and they never repeat game rules.

## Backend integration

We bought the backend from Group 07. Their backend is a full online platform (accounts, matchmaking, tournaments) that stores 3x3 online games only. Our game also has 4x4 boards and local friend games, so their existing routes could not store our records.

So we **added** three routes to their backend and did not change any of theirs:

| Route | What it does |
| --- | --- |
| `POST /api/v1/game-records` | Saves one finished game. Needs an `Idempotency-Key` header. New game returns 201, a repeat returns 200 with the saved record. |
| `GET /api/v1/game-records` | Returns all saved games, newest first. |
| `GET /api/v1/game-records/stats` | Returns played, wins, losses, draws, win rate, and the same split per symbol. |

The record format is exactly our frontend `GameRecord`, so no field mapping is needed. This is different from what D5 planned. The D5 addendum explains each difference and why.

Relevant files: `backend/src/app/api/v1/game-records/`, `backend/src/lib/records/`, `backend/src/models/GameRecord.ts`, `backend/src/lib/api/cors.ts`.

## Testing

**Frontend:** 157 tests in 12 files, about 12 seconds. Coverage is measured for `domain`, `ai`, `state` and `services`, with an 80% branch threshold.

| Area | Branch coverage | Notes |
| --- | --- | --- |
| domain | 100% | rules and statistics both at 100% |
| ai | 93.65% | win, block and time budget cases |
| state | 85.91% | transitions, invalid input, stale AI results |
| services | 81.71% | cache corruption, malformed payloads, offline paths |
| Total | 88.72% | threshold is global |

Views, components and hooks have their own component tests (setup, game, history, statistics, persistence), but they are not part of the coverage number.

**Backend:** 361 tests in 42 files (run `npm test` inside `backend/`). 12 of them are for our game-records routes.

**Manual and browser checks:**

- Live integration with MongoDB: [`muhammad_moawiz_sipra_live_integration_report.md`](integration_assignments/muhammad_moawiz_sipra_live_integration_report.md)
- Screen sizes, keyboard and contrast: [`muhammad_umar_shafiq_ui_verification.md`](integration_assignments/muhammad_umar_shafiq_ui_verification.md)
- Final end-to-end run on the finished `main`: [`final_tasks/FINAL_VERIFICATION.md`](final_tasks/FINAL_VERIFICATION.md)

The tests inject ids and timestamps, so they don't depend on the real clock or randomness.

## Who built what

| Member | Main work |
| --- | --- |
| Muhammad Abdullah | Coordination, architecture, engine (rules, AI, reducer, cache, API client), integration plan, reviews and merges, final verification |
| Muhammad Umar Shafiq | App shell, routing, setup screen, shared UI and styles, UI and accessibility verification |
| Musab Tahir | Game screen: board, controls, AI turn handling, score strip |
| Abdullah Rashid | History and Statistics screens |
| Muhammad Moawiz Sipra | Backend record routes, API client changes, persistence hook, live integration testing |

The full split is in [`integration_assignments/INTEGRATION_COORDINATION.md`](integration_assignments/INTEGRATION_COORDINATION.md).

## Documentation

- [`docs/CODE_GUIDE.md`](docs/CODE_GUIDE.md) explains every module, its important functions, and why it works the way it does.
- [`PHASES.md`](PHASES.md) is the implementation plan.
- [`final_tasks/DEMO_SCRIPT.md`](final_tasks/DEMO_SCRIPT.md) is the step-by-step demo for the evaluation.
- [`presentation/`](presentation) holds the slides (`.pptx` and `.pdf`), the backup demo video, and [`VIVA_GUIDE.md`](presentation/VIVA_GUIDE.md), the preparation guide for all five members.
- D3 in [`Deliverables/`](Deliverables) holds the functional and non-functional requirements the code follows.

## Known limitations

- The 4x4 AI searches to depth 4 with a 1 second budget. It plays well enough for a course project, but it is not a perfect player.
- In local-only mode, history and statistics live in `localStorage`. Clearing site data removes them.
- The game-records routes are public and have no login. That matches our D3 scope (no accounts), but a real deployment would need rate limiting and a stricter `CORS_ORIGIN`.
- The score strip on the game screen reads history once when the screen opens, then adds games you finish there. It doesn't pick up games finished in another tab.
- Board cells are reached with Tab. There is no arrow-key movement between cells.
- No CI pipeline for the frontend. Tests and type checks are run locally before each merge.
