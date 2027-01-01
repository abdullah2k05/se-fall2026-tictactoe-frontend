# Presentation and Viva Guide — Group 05

For all five of us. Read it once, then rehearse with the slides open. It's short on purpose.

**When:** Monday 4 January 2027 (BS Data Science afternoon session, 11:00 to 17:00), Library, new campus.
**Format:** 15 minutes of slides and demo, then 5 minutes of questions.
**Files in this folder:**

- `SE_Presentation_Group_05.pptx`: the slides. Each slide's speaker notes say who presents it and what to say.
- `SE_Presentation_Group_05.pdf`: the same slides as a PDF, in case PowerPoint is missing.
- `demo_backup.mp4`: a 90-second recording of the demo, to play if the live site or the Wi-Fi fails.

---

## 1. How we are marked

Marks are **individual**: 15 per student, in five parts of 3 marks each.

| Criterion | What it means for you |
| --- | --- |
| Own contribution | You can show exactly what you built and where it is in the code |
| Understanding of the module | You can explain how the whole frontend works, not only your screen |
| Integration and testing | You can explain how a move reaches the backend, and what we tested |
| Delivery and slides | You speak clearly, keep to your time, and don't read the slide |
| Answers to questions | Short, honest answers. "I'm not sure, but..." beats a made-up answer |

So **everyone** needs section 3 (the whole project), and **you** need your part in section 4.

## 2. Who presents what (15 minutes)

| Slide | Topic | Presenter | Time |
| --- | --- | --- | --- |
| 1–2 | Title, introduction | Muhammad Abdullah | 1.5 min |
| 3 | Requirements and use cases | Abdullah Rashid | 1.25 min |
| 4 | Process and roles | Muhammad Abdullah | 1.25 min |
| 5–6 | Design goals, wireframes and screens | Muhammad Umar Shafiq | 2.5 min |
| 7–8 | Turn and state diagrams, tools and challenges | Musab Tahir | 2.5 min |
| 9 | Integration (sequence diagram, API) | Muhammad Moawiz Sipra | 1.5 min |
| 10 | Testing | Abdullah Rashid | 1.25 min |
| 11 | Live demo (each person shows their own part) | Umar, Musab, Rashid, Moawiz | 3 min |
| 12–13 | Conclusion, references, questions | Muhammad Abdullah | 1 min |

Demo order on slide 11: Umar shows the setup screen, Musab plays a friend game and an AI game, Rashid shows history and statistics, and Moawiz shows offline sync. The full click-by-click steps are in `final_tasks/DEMO_SCRIPT.md`. That script was written for a 10-minute demo, so do its steps 2 to 6 quickly.

## 3. What every member must know

**The project in one paragraph.** We built the frontend (Module 1, design) of a Tic-Tac-Toe game in React 19 and TypeScript, built with Vite. You can play a friend on the same screen, or play the AI, on a 3×3 or 4×4 board. Finished games are saved through a backend we bought from Group 07 (Next.js and MongoDB). History and statistics come from those saved games. If the backend or the internet is down, games are kept in the browser and sent later, once each. Both parts are live on Vercel: `tictactoe.mabdullah.top` (the game) and `tictactoe-api.mabdullah.top` (the API).

**How the code is split (layers, top to bottom):**

1. **Views and components** (`src/views`, `src/components`): the screens. They show state and send user actions. They contain no game rules.
2. **Game state** (`src/state/gameReducer.ts`): one reducer holds the session. Actions are `start`, `move`, `beginAiTurn`, `completeAiTurn`, `restart`, `cancel`, `newGame`, `restore` and others.
3. **Rules** (`src/domain/rules.ts`): pure functions (`isLegalMove`, `placeSymbol`, `evaluateBoard`). A win is a full row, column or diagonal, on both board sizes.
4. **AI** (`src/ai/ai.ts`): first takes a winning move, then blocks the opponent's win, otherwise runs **minimax with alpha-beta pruning**. On 3×3 it searches the whole game, so it never loses. On 4×4 it looks 4 moves ahead, with a 1 second limit.
5. **Saving** (`src/hooks/useGamePersistence.ts`, `src/services/apiClient.ts`, `src/services/cache.ts`): sends each finished game with an **Idempotency-Key**, keeps a pending queue in localStorage (`ttt.cache.v1`), and retries after 2 s, doubling up to 30 s, only while online.

**Game states:** `SETUP → ACTIVE → WON or DRAW`. Cancel goes back to setup, and Restart starts a new active game. Restart and Cancel ask for confirmation once moves exist.

**The API we use (3 routes):** `POST /api/v1/game-records` saves a game (201 new, 200 duplicate). `GET /api/v1/game-records` lists the saved games. `GET /api/v1/game-records/stats` returns totals, but we calculate the stats in the browser from the list, so the frontend doesn't call it. Every answer has the shape `{ success, data }`.

**Numbers to remember:**

- 157 frontend tests in 12 files, all pass
- 100% branch coverage on the rules, 88.7% on the whole frontend
- 361 backend tests, all pass
- 27 out of 27 browser checks on the live site
- The 4×4 AI answers in about 0.35 to 0.4 s
- 10 functional and 15 non-functional requirements

**Process:** Agile with short sprints. Every change went through a GitHub pull request and was reviewed. PRs were merged with merge commits, so the full history since 3 November is kept.

## 4. Your own part

Before Monday, open your files and be ready to point at them.

**Muhammad Abdullah (coordinator):** rules, AI, reducer, cache, API client; the integration plan, PR reviews, final checks and the deployment.

- *Why pure functions for the rules?* The screens and the AI use the same rules, and pure functions are easy to test. That's why the rules module has 100% branch coverage.
- *Why does the AI run in the browser?* Moves are instant and the game still works offline. Group 07's backend has its own AI routes, but we only needed `game-records`.

**Muhammad Umar Shafiq:** app shell and routing (`App.tsx`, `AppHeader.tsx`), the setup screen, `styles.css`, and the accessibility checks.

- *How does routing work?* Hash routes (`#/`, `#/game`, `#/history`, `#/statistics`) with a `hashchange` listener. They need no server setup, so they work on any static host.
- *What did you do for accessibility?* Everything works with the keyboard, the focus outline is visible, every cell has a label like "Row 1, column 2, X", and we never use colour alone. We checked 360, 768, 1024 and 1920 px with no sideways scrolling.

**Musab Tahir:** the game screen (`GameView.tsx`, `Board`, `GameControls`, `GameStatus`, `ScoreStrip`) and AI turn handling.

- *How does the AI turn work?* The screen dispatches `beginAiTurn`, the AI computes a move, then `completeAiTurn` places it. Each AI turn carries a token. If the player restarts while the AI is "thinking", the token changes, so the late move is ignored.
- *What happens when you click a taken cell?* The rules reject it, and the screen shows "That cell is already taken." After a win the board is read-only.

**Abdullah Rashid:** the History and Statistics screens (`HistoryView.tsx`, `StatisticsView.tsx`), with filters by mode and board size.

- *Where does the data come from?* `GET /game-records` through the API client. If the server can't be reached, the screen shows the locally cached games with a note. Both screens share the `useHistory` hook.
- *How is the win rate calculated?* wins ÷ played × 100, rounded to one decimal, with 0 when nothing has been played. It's shown overall and per symbol.

**Muhammad Moawiz Sipra:** the backend record routes (`backend/src/app/api/v1/game-records`), the `GameRecord` model, the `useGamePersistence` hook, and the live integration tests.

- *How do you stop duplicate saves?* Every game has an Idempotency-Key, and MongoDB keeps that field unique. Sending the same game again returns 200 instead of making a second record.
- *What happens offline?* The game goes into a pending queue ("Pending sync: 1" in the header). It's sent when the browser comes back online, with a growing wait between tries, one sync at a time.

## 5. Questions the examiner may ask anyone

| Question | Short answer |
| --- | --- |
| What did you buy, and what did you change? | The Group 07 backend. Our D3 planned `/games` routes, theirs were different, so we changed our API client and wrote it down in the D5 addendum. |
| Why is there no login? | It wasn't in our requirements. It's listed as future work. |
| How does the backend validate input? | Zod checks every field. A board size of 5, for example, gives `VALIDATION_ERROR`. |
| Can another website call your API? | No. CORS only allows `tictactoe.mabdullah.top`. We tested it. |
| Is the 4×4 AI perfect? | No. It looks 4 moves ahead within 1 second: strong, but not perfect. On 3×3 it is perfect. |
| What would you do with more time? | AI difficulty levels, online play, and a Lighthouse and screen reader audit (not done yet). |
| What was the hardest bug? | Sync retries piling up while the backend was down. Fixed with one sync at a time and a growing wait (2 s up to 30 s). |
| Did you use AI tools? | Yes, Claude through Claude Code, for reviews, tests, docs and deployment help. Every change still went through our own PRs and tests. It's listed on slide 13. |
| What process did you follow? | Agile with short sprints, pull requests and code review. The git history shows the dates. |
| What is idempotency? | Doing the same request twice has the same effect as doing it once. |

If you don't know an answer, say what you do know and offer to show it in the code. Don't guess.

## 6. Checklist

**Before Monday (the guide's own list):**

- [ ] Both parts run together on the presentation laptop. Open the live site and finish one game.
- [ ] Demo video ready: `presentation/demo_backup.mp4`, copied to the laptop and a USB stick.
- [ ] Rehearse once **with a timer**. Everyone stays inside their time from section 2.
- [ ] Slides and code submitted by the deadline.

**On the day:**

- [ ] Arrive 30 minutes early. Laptop charged, charger with you, Wi-Fi or a phone hotspot working.
- [ ] Open the slides in presenter view (PowerPoint, or the PDF if PowerPoint is missing).
- [ ] Have the live site open in a second tab, already on the setup screen.
- [ ] If the live demo fails, don't debug it in front of the examiner. Play the video and keep going.

**Delivery tips:** look at the examiner, not the screen. Point at the diagram while you explain it. One sentence per idea. Hand over to the next person by name ("Now Musab will show the game screen").
