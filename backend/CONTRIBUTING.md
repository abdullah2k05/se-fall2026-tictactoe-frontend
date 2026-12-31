# Contributing

## Branches

| Branch                                    | Purpose                                                 | Protected | Deploys to |
| ----------------------------------------- | ------------------------------------------------------- | --------- | ---------- |
| `production`                              | Live code. Changed **only** by release PRs from `main`. | Yes       | Production |
| `main`                                    | Integration branch. Always deployable.                  | Yes       | Staging    |
| `feature/*`, `fix/*`, `docs/*`, `chore/*` | Day-to-day work                                         | No        | Preview    |

**Nobody pushes directly to `main` or `production`.** Every change goes through a pull request.

## Rules on protected branches

- A pull request is required.
- At least **1 approving review from a code owner** (see `.github/CODEOWNERS`).
- New commits dismiss earlier approvals, so the reviewer must re-approve.
- **Only the repo owner reviews and merges.** Run the local checks below before asking for review;
  GitHub Actions CI (`.github/workflows/ci.yml`) runs the same checks on every pull request.
- All review conversations must be resolved.
- No force pushes and no branch deletion.
- `production` only accepts release PRs from `main` (checked by the owner during review).

## Workflow

1. Pick a task from Trello / GitHub Issues (each story maps to a D2 requirement, e.g. `REQ-GAME-6`).
2. Branch off the latest `main`:
   ```bash
   git checkout main && git pull
   git checkout -b feature/req-game-6-place-move
   ```
3. Commit small, focused changes (see commit style below). Push at least every 2–3 days.
4. Open a PR into **`main`** and fill in the template. Vercel posts a preview URL on the PR.
5. A code owner reviews. Fix comments and push again.
6. Once approved and green, **squash and merge**. The branch is deleted automatically.
7. **Release:** when `main` is stable on staging, open a PR **`main` → `production`** titled
   `Release vX.Y.Z`. After approval, merge it with a **merge commit** (not squash) and production deploys automatically.

## Branch names

`feature/<req-id>-<short-desc>`, `fix/<short-desc>`, `docs/<short-desc>`, `chore/<short-desc>`

## Commit messages

[Conventional Commits](https://www.conventionalcommits.org/):

```
feat(game): validate moves on occupied cells (REQ-GAME-7)
fix(auth): reject expired sessions
test(engine): cover diagonal wins
docs: update API catalogue
chore: bump dependencies
```

## Before opening a PR

```bash
npm run lint && npm run typecheck && npm test && npm run build
```

## Adding an API endpoint

1. Create `src/app/api/v1/<resource>/route.ts`.
2. Validate input with Zod. Throw `ApiError` for expected failures and wrap the handler with `withApiHandler`.
3. Put business logic in `src/lib/<feature>/`, not in the route file, so it can be unit tested.
4. Add tests in `tests/`.
5. Add or update the entry in `src/lib/api/endpoints.ts` (`status: "live"`).
