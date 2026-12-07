# Member 1: Login & Security evidence

CKS221/CSE341 Assignment 2, Group 14. Quality attribute: **Security**.

## Security claim and evidence

> **Security** → password hashing, login sessions and role-based authorization → only authenticated users can access protected APIs, and each role receives permitted access → shown by automated tests and the local demo.

## Implemented flow

```text
Login page
  → POST /api/auth/login
  → username lookup and password verification
  → HttpOnly session cookie
  → authentication middleware
  → role authorization middleware
  → existing dashboard router
```

## Access rules

| Route | Permission |
|---|---|
| `/api/settings` | Public UI configuration |
| `/api/auth/login` | Public |
| `/api/auth/me` | Valid session |
| `/api/auth/logout` | Public; invalidates current session |
| `/api/students` | Teacher, Admin |
| `/api/progress` | Teacher, Admin |
| `/api/reports` | Teacher, Admin |
| `/api/users` | Admin |
| `/api/content` | Admin |
| `/api/sync` | Authenticated; child results must match linked student |

## Relevant files

```text
backend/src/modules/auth/authService.js     credential checking
backend/src/modules/auth/auth.js            login, me and logout routes
backend/src/modules/auth/sessionStore.js    short-lived in-memory sessions
backend/src/middleware/auth.js              authentication and role checks
backend/src/modules/users/passwordHasher.js scrypt password hashing
backend/src/dev/dashboardDemo.js            protected route mounting
frontend/src/interfaces/login/              login page
frontend/src/services/apiClient.js          same-origin session requests
frontend/src/offline/syncManager.js         authenticated offline sync
```

## Evidence tests

Run from project root in PowerShell:

```powershell
$files = Get-ChildItem -Path tests -Filter '*.test.js' | ForEach-Object { $_.FullName }
node --test $files
```

Current result:

```text
87 tests passed
0 tests failed
```

Important security tests cover:

- Correct login returns safe user data.
- Wrong credentials return `401` with one generic message.
- Inactive users cannot log in.
- Password hash is never returned.
- Session cookie is HttpOnly.
- `/api/auth/me` rejects missing sessions.
- Logout clears the session.
- Missing session returns `401`.
- Wrong role returns `403`.
- Admin can access admin routes.
- Anonymous and teacher requests cannot access admin routes.
- Child offline sync cannot submit results for another student.
- Existing dashboard and offline tests remain passing.

## Local demonstration

```text
node backend/src/dev/dashboardDemo.js
http://localhost:3000
```

1. Open `http://localhost:3000`.
2. Login page appears.
3. Use a password printed by the server for the current run.
4. Teacher can access students, progress and reports.
5. Admin can access user accounts and learning content.
6. Logout returns to login.
7. Direct API access without a session returns `401`.
8. Teacher access to `/api/users` returns `403`.

## Prototype limitation

```text
shortcut: sessions are stored in memory and reset on server restart; replace with shared persistent session storage before multi-instance deployment.
```

Demo passwords are generated at startup and are not committed to the repository.
