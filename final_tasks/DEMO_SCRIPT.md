# Demo Script — Evaluation, Monday 2027-01-04

About 10 minutes. Follow it in order. Each step says who talks and what to click.

> **Note:** in the real presentation the demo is slide 11 and gets about 3 minutes of the 15. Do steps 2 to 6 quickly. See [`presentation/VIVA_GUIDE.md`](../presentation/VIVA_GUIDE.md) for the full run sheet. If the live demo fails, play `presentation/demo_backup.mp4`.

It works with or without the backend. If the backend is not running, skip the parts marked **(backend)**. Everything else works the same in local-only mode.

## Before the evaluation (30 minutes before)

1. On the demo laptop: `git checkout main && git pull`.
2. `npm install`, then `npm test`. It should say **157 passed**.
3. Decide the mode:
   - **Live site (easiest):** open https://tictactoe.mabdullah.top. It already talks to the deployed backend and MongoDB. Check https://tictactoe-api.mabdullah.top/api/v1/health says `"database":"connected"`. Skip steps 4 and the local `npm run dev`. In step 6 use `curl https://tictactoe-api.mabdullah.top/api/v1/game-records/stats`.
   - **Local with backend:** fill `backend/.env.local` and the root `.env.local` (see README, "Running with the backend"). Start `npm run dev` in `backend/`, then in the root.
   - **Local-only:** no `.env.local` in the root. Just `npm run dev`.
4. Open http://localhost:5173 in Chrome. Open DevTools and leave it on the Network tab.
5. Clear old data so the numbers are clean: DevTools → Application → Local Storage → clear. Refresh.
6. Have these open in tabs: the GitHub repo, `Deliverables/`, and this script.

## 1. Intro — Muhammad Abdullah (1 min)

- "We are Group 05. We built the Tic-Tac-Toe frontend in React and TypeScript, and we bought the backend from Group 07."
- "You can play 3x3 or 4x4, against a friend or the AI. Every game is saved, and works offline too."
- Show the repo commit history quickly: work from 2026-11-03 to now, one PR per member.

## 2. Setup screen — Muhammad Umar Shafiq (1 min)

- Show the defaults: Friend, 3×3, X.
- Click **4×4**. The board preview changes. Click **Play with AI**. It shows the AI takes the other symbol.
- Switch back to **Friend**, **3×3**, then **Start Game**.
- Mention: the header shows **Online / Offline** in text, not only as a coloured dot.

## 3. Friend game — Musab Tahir (2 min)

- Play a diagonal win: top-left, top-middle, center, top-right, bottom-right.
- Point out: the banner says who won, and the winning cells have a ★ and are labelled "winning line" for screen readers.
- Click a cell after the win. Nothing happens, because the board is read-only.
- Click **New Game**, start another game, click one cell twice. Show the "That cell is already taken." notice.

## 4. AI game and restart — Musab Tahir (2 min)

- Start an **AI**, **4×4** game. Make a move. Show "AI is thinking…", and that you can't click while it thinks.
- Make 2–3 moves, then click **Restart**. It asks for confirmation. Press **Escape**, it closes and focus goes back to Restart.
- Click **Restart** again and confirm. Board is empty, first player is random again.
- Make two moves, then **refresh the page**. The game comes back exactly as it was.

## 5. History and statistics — Abdullah Rashid (1.5 min)

- Open **History**. Newest game first. Shows board size, mode, result and date.
- Change the filters: mode = AI, then board size = 4×4. The list updates. Pick a filter with no games to show the empty state.
- Open **Statistics**. Played, wins, losses, draws, win rate, and the split by X and O. Filters work the same way.

## 6. Backend and offline — Muhammad Moawiz Sipra (2 min)

- **(backend)** Finish a game. In the Network tab, show **one** `POST /api/v1/game-records` with status **201**.
- **(backend)** In a terminal: `curl http://localhost:3000/api/v1/game-records/stats`. The numbers match the Statistics screen.
- **Offline flow:** DevTools → Network → **Offline**. Finish a game. The header shows **Offline** and **Pending sync: 1**. History shows the **Pending sync** badge.
- Switch back to **No throttling**. Within a few seconds the pending count goes to 0 and the badge disappears by itself. **(backend)** The game is in MongoDB once, not twice.
- Without the backend, the same flow shows the game kept locally, and nothing is lost.

## 7. Tests and documents — Muhammad Abdullah (1 min)

- In a terminal: `npm test` (157 passed), `npm run test:coverage` (88.72% branches overall, domain at 100%).
- Show `Deliverables/`: D1 to D6, plus the D5 addendum.
- Show `final_tasks/FINAL_VERIFICATION.md` for the final check results.

## Likely questions and short answers

**Why minimax on 3x3 but not on 4x4?**
3x3 has few positions, so full minimax finishes instantly and never loses. 4x4 has far too many positions for that, so we search 4 moves deep with a scoring function and a 1 second time limit. It always answers in time, but it is not perfect.

**How do you stop a game being saved twice?**
Three layers. The reducer creates the record only once (`resultRecorded`). The persistence hook sends each record id only once, even with React StrictMode running effects twice. And every record has an `idempotencyKey`. The backend has a unique index on it and answers `200` with the saved record if the same key comes again.

**What happens when the backend is down or the user is offline?**
The game is always saved in `localStorage` first. If sending fails, the record goes into a pending queue. It is sent again when the browser comes back online, or on a timer that waits 2 s, then 4 s, 8 s, up to 30 s. Only one sync runs at a time, so requests never pile up.

**What if the user restarts while the AI is thinking?**
Every AI turn gets a token from the reducer. When the AI finishes, it sends the move with that token. After a restart or cancel the token has changed, so the reducer ignores the old move.

**Why are your endpoints different from D5?**
Group 07's backend only stores 3x3 online games. We added our own record routes instead of changing theirs. The D5 addendum explains every difference.

**Why are statistics calculated in the browser and not from `/stats`?**
So they are right offline and include games that are still waiting to be sent. The backend route gives the same numbers for saved games.

**How do you keep rules out of the UI?**
All rules live in `src/domain/rules.ts`. The screens only send actions to the reducer and show the state. That's NFR-MAIN-01, and it is why `rules.ts` can be tested to 100%.

## If something goes wrong during the demo

- Live site's backend shows `"database":"error"`: check Atlas Network Access still has `0.0.0.0/0`. The game itself keeps working and queues saves.
- Backend fails to start or MongoDB doesn't connect: remove `VITE_API_URL` from the root `.env.local`, restart `npm run dev`, and continue in local-only mode. Show Moawiz's live integration report as the evidence.
- Page looks stuck: clear Local Storage and refresh. A corrupt cache is reset with a notice, which is also a feature you can show.
