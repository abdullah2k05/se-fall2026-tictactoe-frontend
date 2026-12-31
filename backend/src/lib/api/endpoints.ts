/**
 * API catalogue shown on /docs (REQ-DEV-1). Update the status here in the same
 * PR that implements an endpoint, so the docs always match the deployed code.
 */
export type EndpointStatus = "live" | "planned";

export type Endpoint = {
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  path: string;
  summary: string;
  requirements: string[];
  status: EndpointStatus;
  /** Example request body (JSON text). Only for live endpoints. */
  request?: string;
  /** Example of the `data` field of a successful response (JSON text). Only for live endpoints. */
  response?: string;
  /** Error codes this endpoint can return, besides INTERNAL_ERROR. */
  errors?: string[];
};

export type EndpointGroup = { name: string; endpoints: Endpoint[] };

export const API_BASE = "/api/v1";

export const endpointGroups: EndpointGroup[] = [
  {
    name: "System",
    endpoints: [
      {
        method: "GET",
        path: "/health",
        summary: "Service and database status",
        requirements: [],
        status: "live",
        response: `{
  "status": "ok",            // "degraded" when the database check fails
  "environment": "staging",  // development | staging | production
  "version": "v1",
  "commit": "fc6d43e",       // "local" when run on a developer machine
  "database": "connected"    // connected | not_configured | error
}`,
      },
    ],
  },
  {
    name: "Auth & Accounts",
    endpoints: [
      {
        method: "GET",
        path: "/auth/google/start",
        summary: "Redirects the browser to Google to sign up or log in. Not a JSON endpoint.",
        requirements: ["REQ-ACC-1", "REQ-ACC-2"],
        status: "live",
        errors: ["Redirects to /login?error=NOT_CONFIGURED when the Google keys are missing"],
      },
      {
        method: "GET",
        path: "/auth/google/callback",
        summary:
          "Google returns here with ?code and ?state. Sets the login cookie and redirects to /play. Not a JSON endpoint.",
        requirements: ["REQ-ACC-1", "REQ-ACC-2"],
        status: "live",
        errors: [
          "Redirects to /login?error=<code> with one of: ACCESS_DENIED, STATE_MISMATCH, TOKEN_EXCHANGE_FAILED, INVALID_ID_TOKEN, EMAIL_NOT_VERIFIED, ACCOUNT_BLOCKED, SERVER_ERROR",
        ],
      },
      {
        method: "POST",
        path: "/auth/register",
        summary:
          "Register a new player and email a 6-digit sign-up code; POST /auth/2fa/verify with it logs in",
        requirements: ["REQ-ACC-1", "NFR-2"],
        status: "live",
        request: `{
  "username": "husnain_7",       // 3-20 letters, digits or underscores
  "email": "husnain@example.com",
  "password": "at-least-8-chars"
}`,
        response: `// 201: the account exists, but no session yet; the client asks for the emailed code
{ "twoFactorRequired": true, "challengeId": "6a1...", "email": "h***7@example.com" }`,
        errors: ["VALIDATION_ERROR", "CONFLICT", "SERVICE_UNAVAILABLE: email is not set up"],
      },
      {
        method: "POST",
        path: "/auth/login",
        summary: "Log in with username or email; locks for 15 minutes after 5 failures",
        requirements: ["REQ-ACC-2", "REQ-ACC-3", "NFR-3"],
        status: "live",
        request: `{
  "identifier": "husnain_7",   // username or email
  "password": "at-least-8-chars"
}`,
        response: `{
  "id": "65f...",
  "username": "husnain_7",
  "displayName": "husnain_7",
  "isGuest": false,
  "role": "player",
  "level": 1,
  "winsToNextLevel": 20,
  "stats": { "wins": 0, "losses": 0, "draws": 0 }
}
// With two-factor login on, or for a new account that has not entered its sign-up code yet,
// no session is created; a code is emailed and the client asks for it:
{ "twoFactorRequired": true, "challengeId": "6a1...", "email": "h***7@example.com" }`,
        errors: ["VALIDATION_ERROR", "UNAUTHORIZED", "FORBIDDEN", "RATE_LIMITED"],
      },
      {
        method: "POST",
        path: "/auth/password/forgot",
        summary:
          "Email a password reset link (single use, 30 minutes). Same answer whether or not the email has an account",
        requirements: ["REQ-ACC-5"],
        status: "live",
        request: `{ "email": "husnain@example.com" }`,
        response: `{ "sent": true }`,
        errors: [
          "VALIDATION_ERROR: not an email address",
          "SERVICE_UNAVAILABLE: email is not set up",
        ],
      },
      {
        method: "POST",
        path: "/auth/password/reset",
        summary: "Set a new password with the token from the reset link; the link stops working",
        requirements: ["REQ-ACC-5"],
        status: "live",
        request: `{ "token": "<from the link>", "password": "at-least-8-chars" }`,
        response: `{ "reset": true }`,
        errors: [
          "VALIDATION_ERROR: password shorter than 8 characters",
          "NOT_FOUND: the link is invalid, already used or expired",
        ],
      },
      {
        method: "POST",
        path: "/auth/2fa/verify",
        summary:
          "Second step of sign-up and login: the 6-digit emailed code. 10 minutes and 5 tries per code",
        requirements: ["NFR-2", "REQ-ACC-2"],
        status: "live",
        request: `{ "challengeId": "6a1...", "code": "042517" }`,
        response: `{ "id": "65f...", "username": "husnain_7", "twoFactorEnabled": true, ... }`,
        errors: [
          "VALIDATION_ERROR: the code is not 6 digits",
          "UNAUTHORIZED: wrong code (the try is counted)",
          "RATE_LIMITED: 5 wrong codes; log in again for a new code",
          "NOT_FOUND: the code expired or was already used",
        ],
      },
      {
        method: "POST",
        path: "/auth/2fa",
        summary: "Turn two-factor login on or off for the logged-in player; needs the password",
        requirements: ["NFR-2"],
        status: "live",
        request: `{ "enabled": true, "password": "at-least-8-chars" }`,
        response: `{ "twoFactorEnabled": true }`,
        errors: [
          "UNAUTHORIZED: not logged in, or the password is wrong",
          "FORBIDDEN: guests cannot use two-factor login",
          "CONFLICT: Google-only account or no email address",
        ],
      },
      {
        method: "POST",
        path: "/auth/logout",
        summary: "Log out by clearing the session cookie",
        requirements: ["REQ-ACC-4"],
        status: "live",
        response: `{ "loggedOut": true }`,
      },
      {
        method: "POST",
        path: "/auth/guest",
        summary: "Start a guest session without signing up",
        requirements: ["REQ-GUEST-1"],
        status: "live",
        response: `{
  "id": "65f...",
  "username": "Guest-0042",
  "displayName": "Guest-0042",
  "isGuest": true,
  "role": "player",
  "level": 1,
  "winsToNextLevel": 20,
  "stats": { "wins": 0, "losses": 0, "draws": 0 }
}`,
        errors: ["CONFLICT"],
      },
      {
        method: "GET",
        path: "/users/me",
        summary: "Current player profile, level and stats",
        requirements: ["REQ-ACC-6", "REQ-LEVEL-3"],
        status: "live",
        response: `{
  "id": "65f...",
  "username": "husnain_7",
  "displayName": "husnain_7",
  "isGuest": false,
  "role": "player",
  "level": 1,
  "winsToNextLevel": 20,
  "stats": { "wins": 0, "losses": 0, "draws": 0 }
}`,
        errors: ["UNAUTHORIZED"],
      },
    ],
  },
  {
    name: "Games",
    endpoints: [
      {
        method: "POST",
        path: "/games",
        summary: "Create an online invite game or an AI game",
        requirements: ["REQ-GAME-1", "REQ-GAME-2", "REQ-GAME-3"],
        status: "live",
        request: `{
  "mode": "online",         // online | ai
  "aiDifficulty": "hard",   // only for AI games: easy | medium | hard
  "playAs": "X"             // optional: "O" lets the creator play second
}`,
        response: `{
  "id": "68f...", "code": "ABC234", "mode": "online", "status": "waiting",
  "players": { "X": { "id": "u1", "name": "Alice", "level": 1, "isComputer": false }, "O": null },
  "you": "X", "version": 0, "turnDeadline": null, "tournamentId": null
}`,
        errors: [
          "UNAUTHORIZED: no logged-in player or guest",
          "VALIDATION_ERROR: the body is not JSON or the mode/difficulty/mark is invalid",
          "CONFLICT: no unique invite code could be generated",
        ],
      },
      {
        method: "POST",
        path: "/games/join",
        summary: "Join a waiting game with an invite code",
        requirements: ["REQ-GAME-4"],
        status: "live",
        request: `{ "code": "abc 234" }`,
        response: `{
  "id": "68f...", "code": "ABC234", "status": "in_progress",
  "players": { "X": { "id": "u1", ... }, "O": { "id": "u2", ... } }, "you": "O"
}`,
        errors: [
          "UNAUTHORIZED: no logged-in player or guest",
          "VALIDATION_ERROR: the body is not JSON or the code is empty",
          "NOT_FOUND: no game has that code",
          "CONFLICT: the game is full, already has this player, or has started",
        ],
      },
      {
        method: "GET",
        path: "/games/{id}",
        summary: "Full current state of a game; `you` is null for spectators",
        requirements: ["REQ-DEV-2", "REQ-GAME-5", "REQ-GAME-8"],
        status: "live",
        response: `{
  "id": "68f...", "code": "ABC234", "mode": "online", "status": "in_progress",
  "board": ["X", null, null, null, "O", null, null, null, null],
  "turn": "X", "you": "X", "version": 2, "result": null, "winningLine": null,
  "players": { "X": { "id": "u1", "name": "Alice", "level": 1, "isComputer": false },
               "O": { "id": "u2", "name": "Bob", "level": 2, "isComputer": false } },
  "finishedReason": null, "turnDeadline": "2026-12-01T10:01:00.000Z"
}`,
        errors: ["UNAUTHORIZED: no logged-in player or guest", "NOT_FOUND: no game with that id"],
      },
      {
        method: "POST",
        path: "/games/{id}/moves",
        summary:
          "Place a mark. In a game against the computer the computer's reply is in the same response",
        requirements: ["REQ-GAME-6", "REQ-GAME-7", "REQ-GAME-9", "REQ-GAME-10", "REQ-AI-3"],
        status: "live",
        request: `{
  "cell": 4,      // 0..8, row by row
  "version": 2    // the game's version you last saw; a stale version is rejected
}`,
        response: `{
  "id": "68f...", "status": "finished", "board": ["X", "X", "X", null, "O", "O", null, null, null],
  "result": "X", "winningLine": [0, 1, 2], "finishedReason": "line", "version": 5
}`,
        errors: [
          "UNAUTHORIZED: no logged-in player or guest",
          "VALIDATION_ERROR: the cell is not 0..8 or the body is not JSON",
          "NOT_FOUND: no game with that id",
          "FORBIDDEN: the caller is not a player of the game",
          "CONFLICT: the game has not started, or the version is stale (someone moved first)",
          "INVALID_MOVE: details.reason is GAME_OVER, CELL_TAKEN, NOT_YOUR_TURN or OUT_OF_RANGE",
        ],
      },
      {
        method: "POST",
        path: "/games/{id}/resign",
        summary: "Resign from an in-progress game; the other player wins",
        requirements: ["REQ-GAME-11"],
        status: "live",
        response: `{
  "id": "68f...", "status": "finished", "result": "O",
  "finishedReason": "resign", "finishedAt": "2026-11-27T12:00:00.000Z"
}`,
        errors: [
          "UNAUTHORIZED: no logged-in player or guest",
          "NOT_FOUND: no game with that id",
          "FORBIDDEN: the caller is not a player of the game",
          "CONFLICT: the game is not in progress or has already finished",
        ],
      },
    ],
  },
  {
    name: "Game AI",
    endpoints: [
      {
        method: "POST",
        path: "/ai/move",
        summary: "Computer move for a board, mark and difficulty (easy, medium, hard)",
        requirements: ["REQ-AI-1", "REQ-AI-2", "REQ-AI-3", "REQ-AI-4", "REQ-AI-5", "REQ-AI-6"],
        status: "live",
        request: `{
  "board": ["X", null, null, null, "O", null, null, null, null], // 9 cells, row by row
  "aiMark": "X",            // the mark the computer plays: "X" or "O"
  "difficulty": "hard"      // easy | medium | hard
}`,
        response: `{
  "cell": 2,                // the cell the computer chose (0 to 8)
  "board": ["X", null, "X", null, "O", null, null, null, null],
  "status": "in_progress",  // in_progress | won | draw
  "winner": null,           // "X" | "O" | null
  "winningLine": null       // [0, 1, 2] when won, otherwise null
}`,
        errors: [
          "VALIDATION_ERROR: body is not JSON, the board is not 9 cells, or it is not a position that can happen (X moves first)",
          "INVALID_MOVE: the game is already over, or it is not the computer's turn",
        ],
      },
      {
        method: "POST",
        path: "/ai/hint",
        summary: "The move the hard AI would play for the player to move",
        requirements: ["REQ-AI-7"],
        status: "live",
        request: `{
  "board": ["X", "X", null, "O", "O", null, null, null, null],
  "mark": "X"               // the player who asks and is to move
}`,
        response: `{ "cell": 2 }`,
        errors: [
          "VALIDATION_ERROR: body is not JSON or the board is not a position that can happen",
          "INVALID_MOVE: the game is over, or it is not this mark's turn",
        ],
      },
    ],
  },
  {
    name: "Matchmaking",
    endpoints: [
      {
        method: "POST",
        path: "/matchmaking/queue",
        summary: "Join the quick-match queue or match with its oldest waiting player",
        requirements: ["REQ-MATCH-1", "REQ-MATCH-3"],
        status: "live",
        response: `{ "status": "waiting" } or { "status": "matched", "gameId": "68f..." }`,
        errors: ["UNAUTHORIZED", "SERVICE_UNAVAILABLE", "INTERNAL_ERROR"],
      },
      {
        method: "GET",
        path: "/matchmaking/queue",
        summary: "Check whether quick-match search is waiting, idle or matched",
        requirements: ["REQ-MATCH-1", "REQ-MATCH-3"],
        status: "live",
        response: `{ "status": "idle" | "waiting" | "matched", "gameId": "68f..." }`,
        errors: ["UNAUTHORIZED"],
      },
      {
        method: "DELETE",
        path: "/matchmaking/queue",
        summary: "Cancel search",
        requirements: ["REQ-MATCH-2"],
        status: "live",
        response: `{ "status": "idle" } or { "status": "matched", "gameId": "68f..." }`,
        errors: ["UNAUTHORIZED"],
      },
    ],
  },
  {
    name: "Stats & Leaderboard",
    endpoints: [
      {
        method: "GET",
        path: "/users/me/games",
        summary: "My finished games, newest first, 20 per page (?page=2)",
        requirements: ["REQ-STATS-1", "REQ-STATS-3"],
        status: "live",
        response: `{
  "games": [
    {
      "id": "68f...",
      "opponent": "Computer (hard)",  // or the other player's name
      "mode": "ai",                   // online | ai
      "result": "draw",               // win | loss | draw, from my side
      "date": "2026-11-27T12:00:00.000Z"
    }
  ],
  "page": 1, "pageSize": 20, "total": 1, "totalPages": 1
}`,
        errors: ["UNAUTHORIZED", "VALIDATION_ERROR: page is not a whole number from 1"],
      },
      {
        method: "GET",
        path: "/leaderboard",
        summary:
          "Top registered players (no guests, no banned) by wins, then win rate, then fewest losses, plus my own rank (?limit=20, at most 100)",
        requirements: ["REQ-STATS-4", "REQ-STATS-6", "REQ-STATS-7"],
        status: "live",
        response: `{
  "players": [
    {
      "rank": 1, "id": "65f...", "name": "husnain_7", "level": 2,
      "wins": 21, "losses": 3, "draws": 2, "winRate": 0.81
    }
  ],
  "me": { "rank": 34, "id": "65f...", "name": "farham", ... },  // null for guests and visitors
  "resetAt": null  // when an admin last reset the board; after that only newer results count
}`,
        errors: ["VALIDATION_ERROR: limit is not a whole number from 1 to 100"],
      },
      {
        method: "GET",
        path: "/users/me/titles",
        summary: "Tournaments I won, newest first, for the profile",
        requirements: ["REQ-TOUR-9"],
        status: "live",
        response: `[{ "id": "66a...", "name": "Friday Cup", "wonAt": "2026-12-04T18:00:00.000Z" }]`,
        errors: ["UNAUTHORIZED"],
      },
    ],
  },
  {
    name: "Chat",
    endpoints: [
      {
        method: "GET",
        path: "/games/{id}/chat",
        summary: "Read the chat history, or messages newer than an ISO timestamp",
        requirements: ["REQ-CHAT-8"],
        status: "live",
        response: `[
  { "id": "message-id", "name": "Player", "text": "Good game!", "createdAt": "2026-11-27T12:00:00.000Z", "isMine": false }
]`,
        errors: ["UNAUTHORIZED", "FORBIDDEN", "NOT_FOUND", "VALIDATION_ERROR"],
      },
      {
        method: "POST",
        path: "/games/{id}/chat",
        summary: "Send a chat message",
        requirements: ["REQ-CHAT-1", "REQ-CHAT-2", "REQ-CHAT-4", "REQ-CHAT-7"],
        status: "live",
        request: `{ "text": "Good game!" }`,
        response: `{ "id": "message-id", "name": "Player", "text": "Good game!", "createdAt": "2026-11-27T12:00:00.000Z", "isMine": true }`,
        errors: [
          "UNAUTHORIZED",
          "FORBIDDEN: not a player, or an administrator turned off your chat",
          "NOT_FOUND",
          "VALIDATION_ERROR",
          "RATE_LIMITED",
        ],
      },
      {
        method: "POST",
        path: "/games/{id}/chat/{messageId}/report",
        summary:
          "Report the opponent's message to the administrators; reporting it again changes nothing",
        requirements: ["REQ-CHAT-6"],
        status: "live",
        request: `{ "reason": "insults" }  // optional, up to 200 characters`,
        response: `{ "reported": true }`,
        errors: [
          "UNAUTHORIZED",
          "FORBIDDEN: only the players of the game can report",
          "NOT_FOUND",
          "VALIDATION_ERROR: you cannot report your own message",
        ],
      },
    ],
  },
  {
    name: "Tournaments",
    endpoints: [
      {
        method: "GET",
        path: "/tournaments",
        summary: "List upcoming, running and finished tournaments",
        requirements: ["REQ-TOUR-2"],
        status: "live",
        response: `{
  "upcoming": [
    {
      "id": "65f...",
      "name": "Friday Cup",
      "status": "open",
      "maxPlayers": 8,
      "startsAt": "2026-11-28T12:00:00.000Z",
      "playerCount": 4,
      "registrationOpen": true,
      "registered": false,
      "championName": null
    }
  ],
  "running": [],
  "finished": []
}`,
        errors: ["UNAUTHORIZED"],
      },
      {
        method: "GET",
        path: "/tournaments/{id}",
        summary: "Read tournament details and its bracket",
        requirements: ["REQ-TOUR-5"],
        status: "live",
        response: `{
  "id": "65f...",
  "name": "Friday Cup",
  "status": "running",
  "maxPlayers": 8,
  "playerCount": 8,
  "players": [{ "id": "65f...", "username": "player_1", "isGuest": false }],
  "matches": [
    {
      "round": 1,
      "index": 0,
      "a": "65f...",
      "b": "65f...",
      "winner": null,
      "gameId": "65f...",
      "bye": false,
      "aName": "player_1",
      "bName": "player_8",
      "winnerName": null
    }
  ],
  "champion": null
}`,
        errors: ["UNAUTHORIZED", "NOT_FOUND"],
      },
      {
        method: "POST",
        path: "/tournaments/{id}/register",
        summary:
          "Ask the organizer to let you join an open tournament (registered players, not guests)",
        requirements: ["REQ-TOUR-2"],
        status: "live",
        response: `{ "id": "65f...", "name": "Friday Cup", "status": "open", "playerCount": 5, "registered": true }`,
        errors: ["UNAUTHORIZED", "FORBIDDEN", "NOT_FOUND", "CONFLICT"],
      },
      {
        method: "DELETE",
        path: "/tournaments/{id}/register",
        summary: "Withdraw from a tournament, or cancel a pending request, before it starts",
        requirements: ["REQ-TOUR-3"],
        status: "live",
        response: `{ "id": "65f...", "name": "Friday Cup", "status": "open", "playerCount": 3, "registered": false }`,
        errors: ["UNAUTHORIZED", "FORBIDDEN", "NOT_FOUND", "CONFLICT"],
      },
    ],
  },
  {
    name: "Admin",
    endpoints: [
      {
        method: "GET",
        path: "/admin/stats",
        summary: "Usage statistics: players, active players in 24 h, games per day, tournaments",
        requirements: ["REQ-ADMIN-7"],
        status: "live",
        response: `{
  "users": { "registered": 42, "guests": 17, "admins": 1, "suspended": 0, "banned": 1 },
  "activePlayers24h": 9,
  "games": { "total": 310, "waiting": 2, "inProgress": 3, "finished": 300, "aborted": 5,
             "vsComputer": 180, "online": 130 },
  "gamesPerDay": [{ "date": "2026-12-01", "count": 25 }, ...],
  "tournaments": { "open": 1, "running": 0, "finished": 2 }
}`,
        errors: ["UNAUTHORIZED: not logged in", "FORBIDDEN: not an administrator"],
      },
      {
        method: "GET",
        path: "/admin/games",
        summary:
          "Waiting and running games; games with no change for 10 minutes come first as stuck",
        requirements: ["REQ-ADMIN-5"],
        status: "live",
        response: `[
  { "id": "68f...", "code": "ABC234", "mode": "online", "status": "in_progress",
    "players": { "X": "alice", "O": "bob" }, "moves": 3, "stuck": true, "idleMinutes": 42,
    "tournamentId": null, "createdAt": "...", "updatedAt": "..." }
]`,
        errors: ["UNAUTHORIZED: not logged in", "FORBIDDEN: not an administrator"],
      },
      {
        method: "POST",
        path: "/admin/games/{id}/end",
        summary: 'End a stuck game. It becomes "aborted" and nobody\'s statistics change',
        requirements: ["REQ-ADMIN-5"],
        status: "live",
        errors: [
          "UNAUTHORIZED: not logged in",
          "FORBIDDEN: not an administrator",
          "NOT_FOUND: no game with that id",
          "CONFLICT: the game has already ended",
        ],
      },
      {
        method: "POST",
        path: "/organizer/tournaments",
        summary:
          "Create a knockout tournament owned by the caller (organizers and the super admin)",
        requirements: ["REQ-TOUR-1", "REQ-ADMIN-8"],
        status: "live",
        request: `{ "name": "Friday Cup", "startsAt": "2026-11-28T12:00:00.000Z", "maxPlayers": 8 }`,
        response: `{ "id": "65f...", "name": "Friday Cup", "status": "open", "maxPlayers": 8, "playerCount": 0 }`,
        errors: ["UNAUTHORIZED", "FORBIDDEN", "VALIDATION_ERROR"],
      },
      {
        method: "POST",
        path: "/organizer/tournaments/{id}/start",
        summary: "Build the bracket and start the first games (own tournaments only)",
        requirements: ["REQ-TOUR-4", "REQ-TOUR-5", "REQ-ADMIN-8"],
        status: "live",
        response: `{ "id": "65f...", "name": "Friday Cup", "status": "running", "playerCount": 8 }`,
        errors: ["UNAUTHORIZED", "FORBIDDEN", "NOT_FOUND", "CONFLICT"],
      },
      {
        method: "POST",
        path: "/organizer/tournaments/{id}/cancel",
        summary:
          "Cancel an open or running tournament and end its unfinished matches (own tournaments only)",
        requirements: ["REQ-ADMIN-8"],
        status: "live",
        response: `{ "id": "65f...", "name": "Friday Cup", "status": "cancelled", "playerCount": 8 }`,
        errors: ["UNAUTHORIZED", "FORBIDDEN", "NOT_FOUND", "CONFLICT"],
      },
      {
        method: "GET",
        path: "/organizer/tournaments",
        summary:
          "List the caller's own tournaments with their join requests (the super admin sees all)",
        requirements: ["REQ-TOUR-1"],
        status: "live",
        response: `[{ "id": "65f...", "name": "Friday Cup", "status": "open", "canManage": true, "requests": [{ "userId": "65a...", "username": "ali", "email": "ali@uni.edu", "status": "pending" }] }]`,
        errors: ["UNAUTHORIZED", "FORBIDDEN"],
      },
      {
        method: "POST",
        path: "/organizer/tournaments/{id}/requests/{userId}",
        summary: "Accept or decline a player's request to join; the player is emailed",
        requirements: ["REQ-TOUR-2"],
        status: "live",
        request: `{ "decision": "accept" }`,
        response: `{ "id": "65f...", "name": "Friday Cup", "status": "open", "playerCount": 4 }`,
        errors: ["UNAUTHORIZED", "FORBIDDEN", "NOT_FOUND", "CONFLICT"],
      },
      {
        method: "PATCH",
        path: "/admin/users/{id}/role",
        summary: "Super admin only: make a player a tournament organizer, or remove the role",
        requirements: ["REQ-ADMIN-8"],
        status: "live",
        request: `{ "role": "organizer" }`,
        response: `{ "id": "65a...", "username": "ali", "role": "organizer" }`,
        errors: ["UNAUTHORIZED", "FORBIDDEN", "NOT_FOUND", "CONFLICT"],
      },
      {
        method: "GET",
        path: "/admin/users",
        summary: "Search user accounts by username or email, 20 per page",
        requirements: ["REQ-ADMIN-1"],
        status: "live",
        response: `{
  "users": [
    {
      "id": "65f...",
      "username": "husnain_7",
      "email": "husnain@example.com",
      "displayName": "husnain_7",
      "isGuest": false,
      "role": "player",
      "status": "active",
      "level": 1
    }
  ],
  "total": 1,
  "page": 1,
  "pageSize": 20,
  "totalPages": 1
}`,
        errors: ["UNAUTHORIZED", "FORBIDDEN", "VALIDATION_ERROR"],
      },
      {
        method: "PATCH",
        path: "/admin/users/{id}",
        summary:
          "Suspend, ban or restore another account, force a new username, or turn its chat off and on",
        requirements: ["REQ-ADMIN-2", "REQ-ADMIN-3", "REQ-ADMIN-4"],
        status: "live",
        request: `// any of these fields
{
  "status": "suspended",     // active | suspended | banned (never your own)
  "username": "player_204",  // forced rename; also replaces the display name
  "chatMuted": true          // the player can no longer send chat messages
}`,
        response: `{
  "id": "65f...",
  "username": "husnain_7",
  "email": "husnain@example.com",
  "displayName": "husnain_7",
  "isGuest": false,
  "role": "player",
  "status": "suspended",
  "chatMuted": false,
  "level": 1
}`,
        errors: [
          "UNAUTHORIZED",
          "FORBIDDEN",
          "NOT_FOUND",
          "VALIDATION_ERROR",
          "CONFLICT: username taken",
        ],
      },
      {
        method: "GET",
        path: "/admin/reports",
        summary: "Reported chat messages, newest first (?status=open | dismissed | actioned)",
        requirements: ["REQ-ADMIN-3"],
        status: "live",
        response: `[
  {
    "id": "66b...", "text": "the message", "reason": "insults", "status": "open",
    "action": null, "createdAt": "2026-12-05T10:00:00.000Z",
    "gameId": "65f...", "gameCode": "ABC234",
    "reporter": { "id": "65f...", "username": "husnain_7" },
    "sender": { "id": "65f...", "username": "farham", "status": "active", "chatMuted": false, "openReports": 2 }
  }
]`,
        errors: ["UNAUTHORIZED", "FORBIDDEN", "VALIDATION_ERROR"],
      },
      {
        method: "POST",
        path: "/admin/reports/{id}",
        summary:
          "Close a report: dismiss it, or mute or ban the sender (which closes all their open reports)",
        requirements: ["REQ-ADMIN-3"],
        status: "live",
        request: `{ "action": "mute" }  // dismiss | mute | ban`,
        response: `{ "resolved": 2 }  // reports closed`,
        errors: [
          "UNAUTHORIZED",
          "FORBIDDEN",
          "NOT_FOUND",
          "CONFLICT: already closed",
          "VALIDATION_ERROR",
        ],
      },
      {
        method: "POST",
        path: "/admin/leaderboard/reset",
        summary:
          "Start a new leaderboard season: ranking results go back to zero, lifetime stats and levels stay",
        requirements: ["REQ-ADMIN-6"],
        status: "live",
        response: `{ "resetAt": "2026-12-06T09:00:00.000Z" }`,
        errors: ["UNAUTHORIZED", "FORBIDDEN"],
      },
    ],
  },
];
