# Test plan and demo checklist

This page lists every feature, the automated tests behind it and the manual check to do on staging
(`se-project-staging.vercel.app`) before the demo. Jira: SCRUM-146 (first version, Sprint 4) and its
update after all features were merged (28 Nov 2026).

**Rule:** a feature is "ready" only when its automated tests pass **and** its manual check has been
done on staging by a person who did not write it.

## How to run the tests

```bash
npm run lint && npm run typecheck && npm run test:coverage && npm run build
```

Coverage targets from D3: 90% for the game engine and the AI, 70% for the rest of the server code.

**Live run (28 Nov 2026).** Besides the unit tests, every feature below was run end to end against
a real server and the development database: a script plays the whole player path with several
accounts at once. All checks passed. "Live" in the tables means that run covered the item.

## Features

### 1. Accounts, guests and sign-in

| Check                                                            | Requirement      | Automated tests               | Live |
| ---------------------------------------------------------------- | ---------------- | ----------------------------- | ---- |
| Register; a taken username or email is refused                   | REQ-ACC-1        | `auth-schemas`, `password`    | Yes  |
| Log in with username or email; 5 wrong passwords lock 15 minutes | REQ-ACC-2, NFR-3 | `login`, `session`            | Yes  |
| Log out                                                          | REQ-ACC-4        | `session`                     | Yes  |
| Play as guest; guest games do not count                          | REQ-GUEST-1      | `guest`, `stats`              | Yes  |
| Continue with Google (redirects to Google, checks the token)     | REQ-ACC-1, 2     | `google-auth`                 | Yes  |
| Sign-up needs the emailed 6-digit code; optional 2FA at login    | NFR-2            | `two-factor`                  | Yes  |
| Password reset: same answer for unknown emails, link works once  | REQ-ACC-5        | `password-reset`              | Yes  |
| Suspended or banned players are logged out                       | REQ-ADMIN-2      | `admin-access`, `admin-users` | Yes  |

Manual: register and enter the 6-digit code from the email; log out, log in with the email (no
code); turn on two-factor login on the profile (header, "Profile"), log in again and enter the code; use "Forgot your password?" and log in with the new password;
continue with Google.

### 2. Playing a game

| Check                                                                       | Requirement       | Automated tests                       | Live |
| --------------------------------------------------------------------------- | ----------------- | ------------------------------------- | ---- |
| Create an online game and get a short code; join with it (any case)         | REQ-GAME-1, 3, 4  | `games-service`, `level-and-code`     | Yes  |
| Told X or O and whose turn it is; the 30-second countdown is shown          | REQ-GAME-5, 12    | `clock`, `game-presentation`          | Yes  |
| Wrong turn, taken cell, finished game and stale version are refused         | REQ-GAME-7        | `moves`, `game-engine`                | Yes  |
| Two clicks at once: only one move is saved                                  | REQ-GAME-7        | (atomic update; live run)             | Yes  |
| Win on every row, column and diagonal; draw on a full board                 | REQ-GAME-9, 10    | `moves`, `game-engine`                | Yes  |
| The other player sees the move in under a second                            | REQ-GAME-8, NFR-4 | `realtime`, `game-polling-and-events` | Yes  |
| Out of time: the player to move loses; a player who leaves loses after 60 s | REQ-GAME-12, 14   | `clock`                               | Yes  |
| Resign: the other player wins                                               | REQ-GAME-11       | `games-service`                       | Yes  |
| Spectators can watch but not move                                           | REQ-DEV-2         | `moves`                               | Yes  |

Measured delays are in `docs/realtime.md` (opponent sees a move in 0.6 s on average).

Manual: two browsers (one private). Create a game in one, join with the code in the other, play to a
win and to a draw. Try to move out of turn. Reload during a game: the board is the same. Wait 30 s
without moving: the game ends by timeout. Close one tab mid-game: about 60 s later the other wins.

### 3. Against the computer

| Check                                                | Requirement    | Automated tests          | Live |
| ---------------------------------------------------- | -------------- | ------------------------ | ---- |
| Easy, medium and hard play legal moves, in under 1 s | REQ-AI-1, 2, 3 | `game-ai`, `ai-turn`     | Yes  |
| Hard never loses; medium wins and blocks             | REQ-AI-4, 5    | `game-ai`, `ai-turn`     | Yes  |
| Play as O: the computer opens the game               | REQ-AI-6       | `ai-turn`                | Yes  |
| The computer's reply comes back with your move       | REQ-AI-3       | `moves`                  | Yes  |
| Hint (3 per game) suggests a good move               | REQ-AI-7       | `game-ai`, `hint-button` | Yes  |

Manual: one game per level; confirm hard cannot be beaten; start as O; use a hint.

### 4. Quick match and chat

| Check                                                      | Requirement         | Automated tests | Live |
| ---------------------------------------------------------- | ------------------- | --------------- | ---- |
| Join the queue, cancel, get matched with the next player   | REQ-MATCH-1, 2      | `matchmaking`   | Yes  |
| Send and receive chat; quick messages; mute                | REQ-CHAT-1, 2, 3, 5 | `chat`          | Yes  |
| Bad words filtered; long messages and fast sending refused | REQ-CHAT-4, 7       | `chat`          | Yes  |
| Only the two players can chat                              | REQ-CHAT-1          | `chat`          | Yes  |

Manual: two browsers press "Quick match" and land in the same game; chat both ways; mute.

### 5. Statistics, levels, history and leaderboard

| Check                                                      | Requirement                 | Automated tests       | Live |
| ---------------------------------------------------------- | --------------------------- | --------------------- | ---- |
| A finished game adds a win, loss or draw once              | REQ-STATS-5                 | `stats`               | Yes  |
| Level 1 at start, +1 per 20 wins, never down               | REQ-LEVEL-1, 2, 6           | `level-and-code`      | Yes  |
| Profile: level, wins to next level, win rate, game history | REQ-LEVEL-3, REQ-STATS-1, 3 | `history`, `users-me` | Yes  |
| Leaderboard with levels and my own position                | REQ-STATS-4, 6, 7           | `leaderboard`         | Yes  |

Manual: finish a logged-in online game; the profile shows +1 win and the game in the history; the
leaderboard shows your position.

### 6. Tournaments

| Check                                                      | Requirement         | Automated tests                | Live |
| ---------------------------------------------------------- | ------------------- | ------------------------------ | ---- |
| Admin creates a tournament; players register and withdraw  | REQ-TOUR-1, 2, 3    | `tournaments-rules`            | Yes  |
| Start builds the knockout bracket with byes                | REQ-TOUR-4          | `bracket`                      | Yes  |
| Winners advance; a draw is replayed; the champion is shown | REQ-TOUR-5, 6, 8, 9 | `bracket`, `tournaments-rules` | Yes  |

Manual: create a 4-player tournament as admin, register four accounts, start it, play each match;
the bracket fills in and the champion is shown.

### 7. Administration

| Check                                                    | Requirement    | Automated tests | Live |
| -------------------------------------------------------- | -------------- | --------------- | ---- |
| Admin pages and API only for admins                      | REQ-ADMIN-8    | `admin-access`  | Yes  |
| Search users; suspend, ban and restore                   | REQ-ADMIN-1, 2 | `admin-users`   | Yes  |
| Open games, stuck ones first; end a game without stats   | REQ-ADMIN-5    | `admin-games`   | Yes  |
| Usage statistics: players, active players, games per day | REQ-ADMIN-7    | `usage-stats`   | Yes  |

Make an account admin with `node --env-file=.env.local scripts/make-admin.mjs <username>`.

### 8. Added on 6 Dec 2026 (last open stories)

| Check                                                                     | Requirement          | Automated tests                    | Live |
| ------------------------------------------------------------------------- | -------------------- | ---------------------------------- | ---- |
| Report the opponent's chat message; once per message; not your own        | REQ-CHAT-6           | `chat-reports`                     | No   |
| Admin reviews reports: dismiss, turn off the sender's chat, or ban        | REQ-ADMIN-3          | `chat-reports`, `admin-moderation` | No   |
| A player whose chat is off cannot send messages                           | REQ-ADMIN-3          | (chat route)                       | No   |
| Admin forces a new username (also replaces the display name)              | REQ-ADMIN-4          | `admin-moderation`                 | No   |
| Admin resets the leaderboard; levels and lifetime stats are kept          | REQ-ADMIN-6, LEVEL-6 | `leaderboard-reset`, `stats`       | No   |
| Tournament player who never opens the game in 3 minutes loses by walkover | REQ-TOUR-7           | `walkover`                         | No   |
| Tournament wins listed on the profile                                     | REQ-TOUR-9           | `tournament-titles`                | No   |
| "Level up" notice after the win that reaches a new level; guest reminder  | REQ-LEVEL-4, LEVEL-7 | (game screen)                      | No   |

Manual: in an online game, report one of the opponent's messages, then as admin open Admin →
Reports and turn off their chat; the opponent's next message is refused. Rename a user from Admin →
Users. Reset the leaderboard from Admin → Overview and check the board is empty but profiles keep
their level. Start a tournament and leave one player's game closed for 3 minutes: the bracket shows
the other player through. Win a tournament and check the profile. Finish a guest game and see the
sign-up reminder.

All screens were also redesigned and checked at 390 px (phone), 768 px (tablet) and 1280 px
(desktop) wide.

## Demo checklist

- [ ] `main` is green: lint, type check, tests with coverage and build
- [ ] Vercel shows the functions in Mumbai (bom1) and `/api/v1/health` says `"database": "connected"` on staging and production (SCRUM-130)
- [ ] Every manual check above done on staging by someone who did not write the feature
- [ ] Release PR `main` into `production` merged, then the demo path repeated on production (SCRUM-166)
- [ ] Two test accounts (one admin) and one guest ready, so the demo does not depend on registering live
- [ ] Demo path: guest game vs hard computer, online game with a code in two browsers (with chat),
      quick match, profile and leaderboard, a 4-player tournament, admin overview and games page
- [ ] Backup: a screen recording of the demo path, in case the network fails
