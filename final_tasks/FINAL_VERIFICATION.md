# Final Verification — Muhammad Abdullah (BSDSF24A020), Coordinator

**Date:** 2026-12-31
**Checked on:** `main` after PRs #2–#7, plus the fixes in this PR
**Environment:** Linux, Node 22.23.1, headless Chromium

This is the checklist from section 9 of `integration_assignments/INTEGRATION_COORDINATION.md`. For each item it says how it was checked:

- **Auto:** unit or component test
- **Browser:** my scripted run in real headless Chromium on the production build
- **Live:** Moawiz's run against Group 07's backend with real MongoDB
- **Manual:** Umar's hand check

Where something was not checked, it says so.

## 1. Build and automated checks

| Check | Result |
| --- | --- |
| `npx tsc --noEmit` | Pass |
| `npm test` | Pass, **157/157** tests, 12 files |
| `npm run test:coverage` | Pass, **88.72%** branches overall (domain 100%, ai 93.65%, state 85.91%, services 81.71%). Threshold is 80% |
| `npm run build` | Pass |
| Backend `npm test` | Pass, **361/361** tests, 42 files |
| Backend `npx tsc --noEmit` | Pass |
| No new dependencies | Pass. `package.json` and the lockfile are unchanged |
| No secrets in the repo | Pass. No `.env.local` or connection string is tracked. Root `.gitignore` now ignores `.env.local` |

## 2. Browser run (production build)

23 of 23 checks passed, with no console errors.

- [x] Setup screen renders
- [x] 3x3 board has 9 cells, 4x4 has 16
- [x] Diagonal win is announced, 3 winning cells are labelled "winning line"
- [x] Board is read-only after the win
- [x] History lists the finished game, Statistics counts it
- [x] Clicking a taken cell shows "That cell is already taken."
- [x] Restart asks for confirmation. **Escape closes it** and focus goes back to Restart
- [x] Refresh in the middle of a game restores it exactly
- [x] Cancel returns to setup
- [x] AI on 4x4 answers in about 0.4 s and makes exactly one move
- [x] No horizontal scroll at 360, 768, 1024 and 1920 px on Setup, Game, History and Statistics
- [x] Tab reaches Start Game, focus outline is visible (2px solid)

## 3. Sync and offline run (browser, against a stand-in backend)

There is no MongoDB on my machine, so for this run I used a small stand-in server. It follows the same `/game-records` contract: same envelope, `Idempotency-Key`, 201 / 200. The real backend was tested by Moawiz (section 4).

6 of 6 checks passed.

- [x] Backend down: header shows "Pending sync: 1", History shows the "Pending sync" badge
- [x] Backend down for 20 s: **6** requests in total. The old 2 s loop would send about 20
- [x] Backend back up: the badge clears on the History screen by itself, about 9 s later, without pressing Refresh
- [x] Exactly one record stored, no duplicate

## 4. Live backend (from Moawiz's report, PR #7)

From `integration_assignments/muhammad_moawiz_sipra_live_integration_report.md`:

- [x] `GET /api/v1/health` ok
- [x] `POST /api/v1/game-records` → 201, same key again → 200, no duplicate in MongoDB
- [x] Bad payload (`boardSize: 5`) and a missing `Idempotency-Key` are both rejected with `VALIDATION_ERROR`
- [x] `GET /game-records` newest first, `/stats` numbers match
- [x] CORS preflight → 204 with the right `Access-Control-Allow-Origin`
- [x] A friend 3x3 game and an AI 4x4 game, both saved in MongoDB, one POST per game
- [x] Offline → online: sent once, pending goes to 0
- [x] Backend stopped → app keeps working with cached history, syncs after restart
- [x] Local-only mode makes no backend calls

## 5. Accessibility and responsive (from Umar's report, PR #6)

From `integration_assignments/muhammad_umar_shafiq_ui_verification.md`:

- [x] Keyboard reaches every control in a sensible order, focus outline always visible
- [x] Active player, winning line, Online/Offline and Pending sync all have text, not only colour
- [x] 4x4 cells are 60×60 px at 360 px width, above the 44 px minimum tap target
- [x] Contrast of the colour tokens meets WCAG AA (checked from the CSS values)

## 6. Bugs found and fixed during this check

1. **Sync retry could stack requests and never backed off** (`src/hooks/useGamePersistence.ts`)
   - *What:* the retry added in PR #7 ran every 2 s. A request can take up to 5 s to time out, so while the backend was down, new syncs started before old ones finished. It also kept trying while offline, forever.
   - *Fix:* only one sync runs at a time (a second call joins the running one). The retry waits 2 s, then doubles up to 30 s, and skips while the browser is offline.
   - *Tests:* 3 new tests. All 3 fail on the old code and pass on the new.
2. **"Pending sync" badge stayed on History after the game was sent** (reported by Moawiz in PR #7)
   - *What:* History and Statistics loaded their data once when opened, and nothing told them a sync had finished.
   - *Fix:* both screens now use one shared hook, `src/hooks/useHistory.ts`, which also removed the copied loading code. The App passes the pending count as `refreshKey`. When it changes, the screen reloads quietly, without flashing "Loading…".
   - *Tests:* 2 new tests. Also checked in the browser (section 3).
3. **`.env.local` was not ignored in the root** (reported by Moawiz)
   - *Fix:* added `.env.local`, `.env.*.local` and `backend/.env.local` to `.gitignore`.

## 7. Notes on the member reports

- Umar's report says Escape does not close the restart confirmation. That's not right. `GameControls.tsx` already handles Escape, and my browser run confirms it closes and returns focus. The report text was left as it is, because it's his record. This file is the correction.
- Arrow-key movement between board cells doesn't exist. Tab works for every cell, and D3 doesn't ask for arrow keys. Left as a known limitation in the README.

## 8. Not checked

Being honest about the gaps:

- **Lighthouse score:** not run by anyone. Umar checked contrast from the CSS values instead.
- **Screen reader:** cell labels were checked in the DOM ("Row 1, column 1, X, winning line"), but nobody listened with NVDA, Orca or VoiceOver.
- ~~My sync fixes against the real MongoDB backend~~: done on 2027-01-01 on the live deployment, see section 10.
- **Browsers other than Chromium:** not tested (Firefox, Safari).

## 9. Git history

- Every member's work is in `main` as a real merge commit (PRs #2, #3, #4, #6, #7), with the original commit dates.
- Moawiz's first two commits (`6a00f70` on 2026-12-17 and `831f0f0` on 2026-12-22) were squashed into `f845fa3` when they were first merged, so they are not in `main`'s history. They are kept on the `sipra_work` and `sipra/testing` branches, and are now also tagged `archive/sipra-work` and `archive/sipra-testing`, so they can't get lost even if a branch is deleted.
- No branch should be deleted before the evaluation.

## 10. Live deployment check (2027-01-01)

Checked on the live site after deploying to Vercel (`tictactoe.mabdullah.top` and `tictactoe-api.mabdullah.top`, backed by MongoDB Atlas).

**API, with curl:**

- [x] `/health` → `"status":"ok"`, `"database":"connected"`
- [x] New game → 201, same `Idempotency-Key` again → 200, one copy in the database
- [x] `boardSize: 5` → `VALIDATION_ERROR`, missing `Idempotency-Key` → 400
- [x] `/game-records/stats` numbers are correct
- [x] Requests from another website get no `Access-Control-Allow-Origin` header, so browsers block them

**Browser, on the live site: 27/27 passed.** Everything from section 2, plus:

- [x] A finished game is saved to MongoDB, with exactly one POST
- [x] History loads from the server, not from the cache

**Offline sync against the real database: 6/6 passed.**

- [x] Offline: header shows Offline and "Pending sync: 1", nothing reaches the server
- [x] Back online: pending clears, the game is saved once, with one POST

This closes the last item that was only tested against the stand-in server.
