# UI & Accessibility Verification Report — Muhammad Umar Shafiq (BSDSF24A050)

- **Branch:** `umar/ui-verification`
- **Browser / Environment:** Built-in Chromium webview (`http://localhost:5173`, Vite `6.4.6`)
- **Screen Widths Tested:** `360×780`, `768×1024`, `1024×768`, `1920×1080`
- **Screens Checked:** Setup, Game 3×3 (active + Restart confirmation), Game 4×4, Finished 3×3 game (win banner & winning line), History (8 recorded games), Statistics

---

## 1. Screen Widths Checklist

- [x] **No horizontal scrollbar on any screen:** Verified `document.documentElement.scrollWidth <= window.innerWidth` across all 6 screens at `360`, `768`, `1024`, and `1920 px`.
- [x] **4×4 board fits at `360 px` and cells are easy to tap:** Board container measures `271.33 × 271.36 px` with each of the 16 cells measuring `60.64 × 60.64 px` (above the `44 × 44 px` minimum tap target).
- [x] **Header navigation doesn't overflow or overlap; Online/Offline label is visible:** Wraps cleanly onto multiple rows at `360 px` and renders as a single row at `768–1920 px` with zero overlap.
- [x] **Restart/cancel confirmation and notices don't cover the board:** The inline `alertdialog` renders below the board at all tested widths (`dialogCoversBoard = false`).

---

## 2. Keyboard-Only Navigation Checklist

- [x] **Tab reaches every control on every screen in a sensible order:** Verified sequential `Tab` order on Setup (`Play with Friend` → `Play with AI` → `3×3` → `4×4` → `X` → `O` → `Start Game`), Game cells → `Restart` → `Cancel Game`, and History/Statistics filters.
- [x] **Focus outline is always visible:** `:focus-visible` renders a `2px solid #1d4ed8` outline with `2px` offset and `0 0 0 3px rgba(29, 78, 216, 0.35)` ring across buttons, `<select>` filters, and board cells.
- [x] **Enter/Space places a mark on a board cell, starts a game, and confirms a restart:** Verified `Enter` starts a game from Setup, `Space` and `Enter` place `X`/`O` marks on cells, and `Enter` on an occupied cell triggers `"That cell is already taken."`.
- [x] **Restart confirmation moves focus to its buttons and returns focus after closing:** Pressing `Enter` on `Restart` moves focus onto `"Keep playing"`; pressing `Enter` on `"Keep playing"` closes the dialog and returns focus to `"Restart"`.
  - *Minor note (owned by Member 2 `GameControls.tsx`):* Pressing `Escape` does not dismiss the confirmation dialog, and `Tab` exits the dialog to the header instead of wrapping inside the dialog.
  - *Minor note (owned by Member 2 `Board.tsx`):* Board cells use `Tab`/`Shift+Tab` navigation and do not support Arrow-key spatial navigation.
- [x] **History and Statistics filters can be changed with the keyboard:** Verified `Tab` + `Space` + `ArrowDown` + `Enter` changes both `Filter by mode` and `Filter by board size`.

---

## 3. Non-Colour Cues & Contrast Checklist

- [x] **Active player, winning line, Online/Offline, and "Pending sync" have text, not just colour:**
  - Active player: `"Player X's turn"` / `"Player O's turn"` banner + `"▶ Current turn"` badge.
  - Winning line: `"Player X wins!"` + `"Winning line: ..."` text, `"★ Winner"` badge, `★` icon on winning cells, and `", winning line"` in cell `aria-label`s.
  - Online/Offline: explicit `"Online"` / `"Offline"` text alongside the status dot.
- [x] **Cell `aria-label` verification:** Reads as `"Row 1, column 1, empty"`, `"Row 1, column 1, X"`, and `"Row 1, column 1, X, winning line"`.
- [x] **Contrast check:** Verified CSS design tokens meet WCAG AA contrast (`#0f172a` and `#475569` on `#ffffff`/`#f8fafc`, `#ffffff` on `#1d4ed8`, `#1d4ed8` for X, `#be123c` for O). *(Note: automated Lighthouse CLI audit was not run in this environment.)*

---

## 4. Fixes Made & Handoffs

- **Fixed in `src/styles.css` (Member 1 file):**
  - Added `.option-row label` (`display: inline-flex; align-items: center; gap: 0.5rem`) and `.option-row select` (`min-height: 38px; padding: 0.35rem 0.6rem`) so the `Mode` and `Board size` filter labels on History and Statistics have proper spacing and consistent height instead of sitting flush against their `<select>` controls.
- **Handed off to Member 2 (Musab Tahir — `src/components/game/`):**
  - Optional UX enhancement: support `Escape` key to close the Restart `alertdialog` in `GameControls.tsx`, and optional Arrow-key navigation across grid cells in `Board.tsx`.

---

## 5. Screenshots

Saved under `integration_assignments/screenshots/`:
- `setup-360px.png` — Setup view at `360×780`
- `game-4x4-360px.png` — 4×4 Game board at `360×780`
- `game-win-1920px.png` — Finished 3×3 game with win banner and winning line at `1920×1080`
- `history-1920px.png` — History view at `1920×1080`
