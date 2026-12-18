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
  The page uses the child interface's design tokens (`login.css`), premium-polished:
  double-bezel card (Stitch concept `projects/5275480679623711660` as reference),
  role chips, button-in-button arrow, staggered entrance, show/hide password,
  `aria-live` error box, and it honours the child's saved sensory settings
  (`ppdk_sensory`: text size + high contrast).
- Password hashes are never stored in plain text and never included in any response.

## Evidence (tests)

`tests/auth.test.js` (run with the full suite: `node --test 'tests/*.test.js'` → **76 pass, 0 fail**):

1. Correct login works for admin, teacher and child; response contains no password hash.
2. Wrong password, unknown username, and a deactivated account all get 401 with the
   identical error message.
3. No token → 401. Child/teacher token on the admin-only user routes → 403.
   Child token on staff routes (students, reports) → 403. Teacher adding content → 403.
   Admin adding content → 201. Child reading published content → 200.
4. `/api/auth/me` returns the logged-in user (no hash); after logout the same token
   gets 401 everywhere.
5. The login page is served by the demo server.

## Screenshots (captured from the running demo server)

- `evidence-security-01-login.png` — the login page.
- `evidence-security-02-wrong-password.png` — wrong password rejected (same generic message).
- `evidence-security-03-inactive-account.png` — deactivated teacher account rejected.
- `evidence-security-04-teacher-login.png` — successful teacher login lands on the Teacher Dashboard.
- `evidence-security-05-role-access.png` — live API responses: no token → 401, child token
  on admin/staff routes → 403, admin token → 200.
- `evidence-security-06-test-results.png` (+ `evidence-security-test-results.txt`) — auth test
  run: 5 pass with per-test timings, plus login-endpoint timing (~42–46 ms after the first
  request; mostly scrypt hashing by design).

## How to demo it

1. Start the demo server: `node backend/src/dev/dashboardDemo.js` — the terminal prints
   a fresh password for each sample account (`admin`, `siti`, `aina`, `ahmad`).
2. Open `/src/interfaces/login/`, log in as `siti` (teacher) → you land on the Teacher
   Dashboard.
3. Log in as `aina` (child) → she lands on the child page, and the tests above show her
   token being refused (403) by the staff/admin routes.
4. Log in as `ahmad` → rejected (account deactivated).

## Known shortcuts (prototype scope)

- Tokens are kept in server memory and reset on restart (same as the in-memory user
  store); 8-hour expiry. Upgrade: real session/database store.
- CSV download links carry the token as `?token=` because a plain browser link cannot
  send an `Authorization` header. Upgrade: download through `api()` instead.
- Static pages (HTML/JS) are served without login; the API enforces access. Page-level
  gating is a redirect on 401 from `apiClient.js`.
