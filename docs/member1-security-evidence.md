# Member 1 — Login & Security: evidence (Assignment 2)

**Quality attribute: Security**
Security → Authentication/Authorisation component (`backend/src/modules/auth/auth.js`)
→ role-based access control among child / teacher / admin → improved security.
Implemented, not just claimed: the checks below are automated tests.

## What was built

- `POST /api/auth/login` — checks username + password (`verifyPassword`, scrypt hash from
  `modules/users/passwordHasher.js`), rejects inactive accounts, returns a random token.
  Every failure gets the same generic message ("invalid username or password").
- `GET /api/auth/me`, `POST /api/auth/logout` — logout deletes the token immediately.
- Middleware `requireLogin` / `requireRole(...)`, mounted in `backend/src/dev/dashboardDemo.js`:
  - `/api/users` — admin only
  - `/api/content` — any logged-in user may read; admin only may change
  - `/api/students`, `/api/progress`, `/api/reports`, `/api/settings` — teacher or admin
- Login page `frontend/src/interfaces/login/` — logs in, saves the token, redirects each
  role to its own interface; `apiClient.js` attaches the token to every request and
  sends the user back to login on 401. The offline sync manager sends it too.
  The page uses the ocean design shared with the child, teacher and admin interfaces
  (`login.css` copies their tokens: cream page, ocean-blue top bar and hero banner
  with wave and floating owl, Fredoka headings), role chips in the shared tint
  colours, guidance placeholders, show/hide password, an `aria-live` error box, a red
  Log out button on this page, and it honours the child's saved sensory settings
  (`ppdk_sensory`: text size + high contrast). It also revalidates who is logged in
  every time the page is shown again (`pageshow`), so pressing browser Back after
  switching accounts can never show a previous account's name, and auth responses
  are sent with `Cache-Control: no-store`.
- Password hashes are never stored in plain text and never included in any response.

## Evidence (tests)

`tests/auth.test.js` (run with the full suite: `node --test 'tests/*.test.js'` → **105 pass, 0 fail**):

1. Correct login works for admin, teacher and child; response contains no password hash.
2. Wrong password, unknown username, and a deactivated account all get 401 with the
   identical error message.
3. No token → 401. Child/teacher token on the admin-only user routes → 403.
   Child token on staff routes (students, reports) → 403. Teacher adding content → 403.
   Admin adding content → 201. Child reading published content → 200.
4. `/api/auth/me` returns the logged-in user (no hash); after logout the same token
   gets 401 everywhere.
5. `/api/auth/me` returns the right user for **every** account (admin, teacher,
   child), including when tokens are interleaved after account switching — a token
   never answers with another account's name.
6. Logging out kills only that account's token; another account's token still works.
7. Auth responses (`/login`, `/me`) carry `Cache-Control: no-store`, so a browser or
   proxy on a shared device never replays one user's identity answer to the next.
8. The login page is served by the demo server.

## Screenshots (captured from the running demo server)

- `evidence-security-01-login.png` — the login page.
- `evidence-security-02-wrong-password.png` — wrong password rejected (same generic message).
- `evidence-security-03-inactive-account.png` — deactivated teacher account rejected.
- `evidence-security-04-role-access.png` — live API responses: no token → 401, child token
  on admin/staff routes → 403, admin token → 200.
- `evidence-security-05-test-results.png` (+ `evidence-security-test-results.txt`) — auth test
  run: 8 pass with per-test timings, plus login-endpoint timing (~46–47 ms after the first
  request; mostly scrypt hashing by design).

## How to demo it

1. Start the demo server: `node backend/src/dev/dashboardDemo.js` — the terminal prints
   a fresh password for each sample account (`admin`, `siti`, `aina`, `ahmad`).
2. Open `/src/interfaces/login/`, log in as `siti` (teacher) → you land on the Teacher
   Dashboard.
3. Log in as `aina` (child) → she lands on the child page, and the tests above show her
   token being refused (403) by the staff/admin routes.
4. Log in as `ahmad` → rejected (account deactivated).
5. Log in as `aina`, then press the browser Back arrow → the login page revalidates
   and shows "Already logged in as Aina (child)" with the red Log out button — never
   a previous account's name.

## Known shortcuts (prototype scope)

- Tokens are kept in server memory and reset on restart (same as the in-memory user
  store); 8-hour expiry. Upgrade: real session/database store.
- CSV download links carry the token as `?token=` because a plain browser link cannot
  send an `Authorization` header. Upgrade: download through `api()` instead.
- Static pages (HTML/JS) are served without login; the API enforces access. Page-level
  gating is a redirect on 401 from `apiClient.js`.
