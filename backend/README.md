# Tic Tac Toe (SE Project, Group 07)

A full-stack Tic Tac Toe web app: the **game platform** (accounts, guest play, online and
same-screen games, matchmaking, chat, tournaments, levels, leaderboards), the **Game AI**
(computer opponent: easy / medium / hard) and the **web frontend** that uses them, in one
Next.js app.

- **Production:** https://se-project-g07.vercel.app
- **Staging:** https://se-project-staging.vercel.app

**Course:** Software Engineering, PUCIT, University of the Punjab, Fall 2026. **Instructor:** Prof. Shahid Manzoor.

| Member         | Roll No.    | Primary role                      |
| -------------- | ----------- | --------------------------------- |
| Husnain Raza   | BSDSF24A029 | Team Lead / Backend Architect     |
| Muhammad Aneeq | BSDSF24A033 | API / Endpoint Developer          |
| Annas Sharif   | BSDSF24A008 | Database & Data Layer Lead        |
| Farham Ahmed   | BSDSF24A012 | QA & Testing Lead                 |
| Mujtaba Raza   | BSDSF24A026 | Documentation & Requirements Lead |

## Tech stack

- **Next.js 16** (App Router, Route Handlers) + **TypeScript**, deployed on **Vercel**
- **MongoDB Atlas** via **Mongoose**
- **Zod** for request validation, **Vitest** for tests, **ESLint** + **Prettier**
- **GitHub Actions** CI runs lint, type check, tests with coverage and build on every pull request

## Environments

| Branch         | Environment | Deployed to                           | Database            |
| -------------- | ----------- | ------------------------------------- | ------------------- |
| `production`   | Production  | se-project-g07.vercel.app             | `tictactoe_prod`    |
| `main`         | Staging     | se-project-staging.vercel.app         | `tictactoe_staging` |
| `feature/*` PR | Preview     | Vercel preview URL (posted on the PR) | `tictactoe_staging` |

Workflow: `feature/*` → PR → **`main` (staging)** → release PR → **`production`**.
See [CONTRIBUTING.md](CONTRIBUTING.md) for the full rules.

## Getting started

```bash
git clone https://github.com/Aneeq-uz-Zaman/SE-project.git
cd SE-project
npm install
cp .env.example .env.local   # then fill in MONGODB_URI
npm run dev                  # http://localhost:3000
```

Check http://localhost:3000/api/v1/health. It should report `"database": "connected"`.

### Scripts

| Command                 | What it does                                        |
| ----------------------- | --------------------------------------------------- |
| `npm run dev`           | Start the dev server                                |
| `npm run lint`          | ESLint                                              |
| `npm run typecheck`     | TypeScript type check                               |
| `npm test`              | Run unit tests (Vitest)                             |
| `npm run test:coverage` | Tests with coverage (D3 targets: 90% engine and AI) |
| `npm run build`         | Production build                                    |
| `npm run format`        | Format all files with Prettier                      |

### Making an admin (local development)

Promote an existing user by username with:

```bash
node --env-file=.env.local scripts/make-admin.mjs <username>
```

This sets `role: "admin"` on that account. Use it only against a development database; production
admins are provisioned by the repository owner.

## Project structure

```
src/
  app/                 # ---- frontend pages + backend API (App Router) ----
    page.tsx           # landing page
    (game)/            # play/, play/local|ai|online, game/[id], leaderboard, tournaments, profile
    (auth)/            # login, register (centered layout)
    admin/             # admin area with sidebar layout
    docs/              # /docs: API reference page
    api/v1/            # versioned REST API (Route Handlers)
      health/          #   GET /api/v1/health
      [...path]/       #   JSON 404 for unknown API routes
  components/
    layout/            # site header / footer
    ui/                # Button, Card, PageHeader, ...
    game/              # Board
    auth/              # AuthForm
  lib/
    api/               # error codes, response helpers, endpoint catalogue, frontend apiFetch client
    db/                # MongoDB connection (cached for serverless)
    game/              # pure game rules (board, win/draw detection)
    ai/                # Game AI (computer opponent)
    validation/        # shared Zod schemas
    env.ts             # validated environment variables
  models/              # Mongoose models (User, Game, ...)
tests/                 # Vitest unit tests
.github/               # CI workflow, CODEOWNERS, PR & issue templates
```

## API conventions

- Base path `/api/v1`. Breaking changes go to `/api/v2` (REQ-DEV-5).
- Success: `{ "success": true, "data": ... }`
- Error: `{ "success": false, "error": { "code": "INVALID_MOVE", "message": "..." } }` (REQ-DEV-4)
- Error codes are defined in `src/lib/api/errors.ts`. Wrap handlers with `withApiHandler` so thrown errors are formatted for you.
- Every endpoint is listed in `src/lib/api/endpoints.ts`, which drives the `/docs` page (REQ-DEV-1).
- Frontend code calls the API with `apiFetch` from `src/lib/api/client.ts`, which unwraps the
  response and throws `ApiClientError` with the server's message.
- Game rules live only in `src/lib/game/engine.ts` and are shared by the server and the browser.

## Open technical decisions

- **Real-time events** (REQ-GAME-8, REQ-DEV-3, REQ-CHAT-2): Vercel functions cannot hold
  WebSocket connections. Options: a hosted pub/sub service (Pusher / Ably), Server-Sent Events,
  or short polling. To be decided by the team in Sprint 2.
- **Auth/sessions:** JWT in an HTTP-only cookie vs. a library such as Auth.js.
