# Live updates: how they work and how fast they are (SCRUM-128)

## The method we chose: polling

The game screen asks the server for the game (`GET /api/v1/games/{id}`) again and again, and the
server answers with the full `GameState`. We use polling, not WebSockets or Server-Sent Events,
because:

- Vercel's free (Hobby) plan runs our API as short serverless functions. A function cannot keep a
  WebSocket or a long SSE stream open, so a push connection would need a paid third-party service
  (Pusher, Ably) and another secret to manage.
- A Tic Tac Toe game changes at most nine times. Polling a small JSON answer is cheap at our scale
  and works through every proxy and on every phone.
- It keeps one simple, testable code path: `pollGame` in `src/lib/games/poll.ts`.

## What makes it fast

| Change                                                                                            | Where                                  | Effect                                                                            |
| ------------------------------------------------------------------------------------------------- | -------------------------------------- | --------------------------------------------------------------------------------- |
| Run the API in Mumbai (`bom1`), next to the MongoDB Atlas cluster (AWS `ap-south-1`)              | `vercel.json`                          | Each database round trip drops from about 200+ ms (US East to Mumbai) to a few ms |
| Show your own mark the moment you click                                                           | `GameScreen.tsx`                       | The board reacts instantly; the server's answer replaces it                       |
| Poll every 0.5 s while waiting for the opponent, 1.5 s on your own turn, 2 s against the computer | `adaptivePollInterval` in `poll.ts`    | The opponent's move appears sooner without polling hard all the time              |
| Poll again right after your move (`refresh()`)                                                    | `useGame.ts`                           | The screen switches to the fast rate at once                                      |
| A poll checks the signed session cookie instead of reading the user from the database             | `requireSessionUserId` in `session.ts` | One database round trip per poll instead of three to four                         |
| A move checks the account and loads the game at the same time                                     | `playMove` in `moves.ts`               | One round trip saved per move                                                     |
| Player names and levels: one query, kept for 15 s                                                 | `src/lib/games/players.ts`             | Polls and moves skip the user lookups                                             |
| Statistics, levels, brackets and `lastSeen` are written after the answer is sent (`after()`)      | `moves.ts`                             | The winning move answers as fast as any other move                                |
| Games are read with `.lean()`                                                                     | `moves.ts`                             | Less work per request                                                             |

## Measurements

Method: `latency.mjs` plays 10 online moves between two players in two separate sessions. The
watcher polls like the game screen does, starting at a random point of its poll cycle. It measures:

- how long the mover waits for `POST /moves`
- how long one `GET /games/{id}` takes
- the delay from sending a move until the opponent's poll shows it

It then plays two games against the hard computer. The server was a local production build
(`next build && next start`) using the real MongoDB Atlas cluster. From this machine one database
ping takes about 65 ms.

|                            | Before (1 s polling)                  | After                                 |
| -------------------------- | ------------------------------------- | ------------------------------------- |
| Your own mark appears      | after the server answers (~0.4-0.7 s) | immediately                           |
| Move answer, online game   | avg 424 ms, median 366 ms, max 731 ms | avg 264 ms, median 187 ms, max 708 ms |
| Move + computer reply      | avg 538 ms                            | avg 174 ms                            |
| One poll                   | avg 420 ms, median 373 ms             | avg 134 ms, median 100 ms             |
| **Opponent sees the move** | **avg 1.30 s, max 2.31 s**            | **avg 0.62 s, max 0.93 s**            |

On Vercel before this change, every database round trip crossed from US East to Mumbai, so the
numbers on staging were roughly three times the "Before" column. Running the functions in
`bom1` removes that distance.

## How to measure on staging

Open the same game in two browsers (one in a private window). Play 10 moves and note, for each
one, the time between clicking in one browser and the mark appearing in the other. The target
from D3 is under 1 second on average.
