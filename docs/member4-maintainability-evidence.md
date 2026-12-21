# Member 4: Teacher & Admin Dashboard: Maintainability evidence

CKS221/CSE341 Assignment 2, Group 14. Quality attribute: **Maintainability**.

Following the assignment brief, this document does not just claim the attribute. It shows the architecture decisions, the code that implements them, and the evidence that they work:

> **Maintainability** → **layered modules (routes → services → repositories) driven by one config file** → **a change is made in one place, and parts can be swapped without editing the others** → shown by an automatic architecture test, measured change scenarios, a real integration (Member 1's login added without changing any service), and 71 passing tests.

All evidence files are in this `docs/` folder. Section 7 explains how to reproduce everything.

---

## 1. What was built

| Assignment 1 use case | Actor | API (backend) | Page (frontend) |
|---|---|---|---|
| Manage Student Profiles | Teacher | `GET/POST /api/students`, `GET/PUT /api/students/:id` | Teacher Dashboard → *Students* list, *Add student* page, and each student's *Profile & activities* tab |
| Assign Activities and Levels | Teacher | `PUT /api/students/:id` (`difficultyLevel`, `assignedActivities`) | same tab |
| Manage Sensory Settings | Teacher | `GET/PUT /api/students/:id/sensory` (the child interface reads the GET) | *Sensory settings* tab |
| Track Student Progress | Teacher | `GET /api/progress/:studentId` | *Progress* tab |
| View or Export Reports | Teacher | `GET /api/reports`, `GET /api/reports/students/:id` (`?classGroup`, `?from`, `?to`, `?format=csv`) | *Class reports* + CSV download links |
| Manage User Accounts (assign roles) | Admin | `GET/POST /api/users`, `GET/PUT /api/users/:id` | Admin Interface → *User accounts* |
| Manage Activity Content (publish/retire) | Admin | `GET/POST /api/content`, `GET/PUT /api/content/:id`, `PUT /api/content/:id/status` | Admin Interface → *Learning content* |
| Staff Login (log out, own account) | Teacher, Admin | Login is Member 1's (`/api/auth`). Member 4 adds `GET/PUT /api/profile` and `PUT /api/profile/password` | Account menu in the top bar → *My profile* and *Log out* |

Code locations follow the Assignment 1 Development View (section 6.1):

```
backend/src/config/dashboardConfig.js      one config file for every dashboard rule
backend/src/modules/<module>/<module>.js   routes (HTTP only)
backend/src/modules/<module>/<module>Service.js   business rules (no HTTP, no database)
backend/src/repositories/memory*Repo.js    data access (in-memory until the team picks a database)
frontend/src/interfaces/teacher|admin/     the two pages
frontend/src/services/apiClient.js         the only place pages call the server
frontend/src/shared/ui.js, dashboard.css   shared page helpers and styles
frontend/src/shared/account.js, profile.js account menu, Log out and My profile (shared by both pages)
```

Modules: `students` (263 lines), `progress` (177), `report` (310), `users` (379), `content` (286), `settings` (43). Every line is commented.

`evidence-dashboard-15-folder-structure.png` shows every Member 4 file with the layer it belongs to.

The Teacher Dashboard has a separate address for each page: `#/students` (list with search and class filter), `#/students/new` (add a student), `#/students/<id>/profile|sensory|progress` (one student) and `#/reports`. Each page can be bookmarked, and the browser's Back button works.

Both staff pages share the look of the child interface (Member 2): an ocean-blue top bar and welcome banner, a cream background, rounded cards and pill buttons. All of it is in one shared stylesheet, `dashboard.css`, so the two pages always match. The top bar shows the logged-in user's avatar, name and role. Clicking it opens a menu with *My profile* (change your own name, avatar and password) and *Log out*.

---

## 2. Architecture decisions and how they support maintainability

These decisions put Assignment 1's Table 9.0 decision, *"Three-layer architecture (Layered style) → Maintainability, Modifiability"*, into practice inside each module.

| # | Decision | Where | What it makes easy | Evidence |
|---|---|---|---|---|
| D1 | **Each module is split into router → service → repository.** Routers only handle HTTP. Services hold the rules and contain no Express or database code. Repositories hold the data. A lower layer never depends on a higher one. | every module | Changing the web layer, the rules or the storage without touching the other two | `tests/architecture.test.js` (section 3) |
| D2 | **Dependencies are passed in, not hard-coded.** Each service receives its repositories. Users also receive the password hasher, and students receive an optional activity catalogue. | `create…Service(repo, config, options)` | Swapping in a real database, Member 1's hasher, or Member 3's activity registry with no change to the service | Tests: *"any result store with listByStudent works, so the database can be swapped"*, *"Member 1's hasher can be plugged in without changing the service"*, *"when an activity catalogue is plugged in, unknown activities are rejected"* |
| D3 | **One config file is the single source of every rule.** It defines difficulty levels, sensory options, roles, content types and categories, allowed publish/retire steps, limits and the time zone. Validation, defaults, reports **and the web pages** (via `GET /api/settings`) all read it. | `dashboardConfig.js`, `settings.js` | Adding an option means editing one file | Change scenario (section 4), plus 6 "only needs a change in the config" tests |
| D4 | **Calculations are reused, not duplicated.** Reports call the Progress Tracker's `summarizeProgress`. | `reportService.js` | A rule is fixed once, and progress and reports can never disagree | Test: *"class report numbers match the Progress Tracker for each student"* |
| D5 | **The frontend has one API client.** Pages never call `fetch` directly. | `apiClient.js` | Adding Member 1's login token or changing the server address means editing one file | `architecture.test.js`: *"the dashboard pages talk to the server only through apiClient"* |
| D6 | **Each layer is tested on its own.** Service tests need no server or database, and route tests start a throw-away server. | `tests/*Service.test.js`, `tests/*.test.js` | Fast and safe changes: a mistake shows up immediately | 71 tests (section 5) |

**Trade-off** (as predicted in Assignment 1): more files per feature (router + service + repository + tests) than putting everything in one file. For a five-person team working in parallel, the clearer boundaries are worth it.

---

## 3. Evidence A: the layering rules are checked automatically

`tests/architecture.test.js` reads the source code and checks seven rules:

1. every dashboard module has a router, and the business modules have a service
2. services contain no web code (`express`) and no database code (repositories)
3. services share code only through other services, never through routes
4. routers do not load repositories (repositories are passed in)
5. repositories are the bottom layer and load nothing else
6. the config file depends on nothing
7. pages use `apiClient` (no direct `fetch`) and never use `innerHTML`

**Does the test really catch violations?** To check, two rules were broken on purpose and the test was run again:

```
+ const express = require('express');                               (added to progressService.js)
+ const x = require('../repositories/memoryStudentRepo');           (added to content.js)

ℹ pass 5
ℹ fail 2
  AssertionError: backend/src/modules/progress/progressService.js must not load express
  AssertionError: backend/src/modules/content/content.js must not load a repository
```

Both violations were caught, and the files were then restored. Anyone who breaks the architecture in future will see the test fail.

The check was repeated for the screenshot `evidence-dashboard-13-architecture-test-catches-broken-rule.png`. It shows three steps:

1. A realistic shortcut was added: `studentsService.js` loads the in-memory store directly instead of having it passed in.
2. The test failed with `studentsService.js must not load a repository` (6 passed, 1 failed).
3. After the shortcut was undone, all 7 tests passed again.

Node's internal stack-trace lines were removed from the screenshot to keep it readable. Nothing else was removed.

---

## 4. Evidence B: measured change scenario

**Scenario:** the centre asks for a new difficulty level, *Challenge*, and a new colour theme, *Dark*, for children who are sensitive to bright screens.

**The whole change:**

```diff
 backend/src/config/dashboardConfig.js | 4 ++--
 1 file changed, 2 insertions(+), 2 deletions(-)

-  difficultyLevels: ['easy', 'medium', 'hard'],
+  difficultyLevels: ['easy', 'medium', 'hard', 'challenge'],
-    colourTheme: { type: 'choice', options: ['default', 'calm', 'high-contrast'], default: 'calm' },
+    colourTheme: { type: 'choice', options: ['default', 'calm', 'high-contrast', 'dark'], default: 'calm' },
```

| Measure | Result |
|---|---|
| Files changed | **1** (the config) |
| Lines changed | **2** |
| Changes to routes, services, repositories, HTML or page JavaScript | **0** |
| New options shown in the pages | Difficulty dropdown: `Easy, Medium, Hard, Challenge`. Colour theme dropdown: `Default, Calm, High contrast, Dark`. |
| Saved and checked by the server | Danial saved as *Challenge*. The server returned `"colourTheme":"dark"`. |
| Tests after the change | 102 / 102 pass (Member 4's 71 and the team's other tests) |

Screenshots:

- `evidence-dashboard-12-config-change-diff.png`: the real `git diff` of the change (1 file, 2 lines), and the full test run with the change in place (102 / 102 pass).
- `evidence-dashboard-08-change-new-difficulty-level.png`: taken from the running app with the changed config. Danial is set to *Challenge* and saved, and the line under his name shows "Morning · Challenge".
- `evidence-dashboard-09-change-new-colour-theme.png`: Danial's colour theme set to *Dark* and saved.

**A finding while doing this:** the first run after the change had **2 failing tests**. Both had today's config values written into them: one expected exactly `easy, medium, hard`, and one assumed `dark` could never be valid. Those tests would have punished exactly the kind of change the design is meant to allow. They were fixed to read from the config, or to use a test-only value that can never be in the config. After the fix, every test passes with both the original and the changed config. The change was then undone, because the scenario was only a demonstration.

**Other changes shown by tests to need only the config file:**

| Change | Test |
|---|---|
| Add a difficulty level | `studentsService.test.js`: *adding a difficulty level only needs a change in the config* |
| Add a sensory option | `studentsService.test.js`: *adding a sensory option only needs a change in the config* |
| Add a user role (e.g. therapist) | `usersService.test.js`: *adding a new role only needs a change in the config* |
| Add an avatar picture or colour | `usersService.test.js`: *My profile: the avatar must be a picture and colour from the config, and new ones only need the config* |
| Add a content type (e.g. video) and a new publish/retire step | `contentService.test.js`: *adding a content type or a status step only needs a change in the config* |
| Change the report time zone | `reportService.test.js`: *changing the time zone only needs a change in the config* |
| Change how many recent results are shown | `progressService.test.js`: *recent results are newest first and limited by the config* |

---

## 4b. Evidence E: a real change by another member (Member 1's login)

The strongest test of maintainability is a real change made by someone else. Member 1 (Login & Security) added login and role checks to the dashboard. Decisions D1, D2 and D5 predicted where this would go: in front of the routes, in the wiring file, and in the one API client.

Measured with `git diff` on Member 4's files, from before the login (`ce67105`) to after it (`560b7b4`):

| File | Lines added / removed | What changed |
|---|---|---|
| `backend/src/dev/dashboardDemo.js` (wiring) | 25 / 11 | The login check is placed in front of each router (`staffOnly`, `adminOnly`) |
| `frontend/src/services/apiClient.js` (the one API client) | 19 / 5 | Every request sends the login token; a 401 goes to the login page |
| `users.js`, `content.js`, `passwordHasher.js` | comments only | No code lines changed |
| **Every service, repository, router's logic and page script** | **0 / 0** | **Nothing** |

So adding login to all six modules and both pages needed **no change to any business rule or page**. Every test kept passing. The only test that changed was `dashboardDemo.test.js`, which now logs in first.

Building *My profile* afterwards followed the same pattern. The new rules went in `usersService.js`, a small router in `users.js` uses Member 1's `req.user`, one line in the wiring mounts it at `/api/profile`, and the avatar choices live in the config.

---

## 5. Evidence C: automated tests

Full output: `evidence-dashboard-test-results.txt` (run with `node --test --test-reporter=spec tests/*.test.js`). The same run is shown in the screenshot `evidence-dashboard-14-all-tests-pass.png`.

**Member 4's tests: 71, all passing.** The whole team's suite (102 tests, including Members 1, 3 and 5) also passes.

| Test file | Tests | What it covers |
|---|---|---|
| `architecture.test.js` | 7 | Layering rules (section 3) |
| `studentsService.test.js` / `students.test.js` | 9 / 4 | Students, difficulty, assigned activities, sensory settings |
| `progressService.test.js` / `progress.test.js` | 7 / 2 | Progress totals, per-activity progress, offline-synced results, swapping the store |
| `reportService.test.js` / `report.test.js` | 9 / 4 | Class and student reports, date filters in Malaysian time, CSV export and escaping |
| `usersService.test.js` / `users.test.js` | 12 / 2 | Accounts, roles, password hashing, last-admin protection, swapping the hasher, My profile (own name, avatar, password) |
| `contentService.test.js` / `content.test.js` | 7 / 2 | Content types, safe file links, publish/retire steps |
| `dashboardDemo.test.js` | 6 | All modules and pages working together behind Member 1's login, and My profile end to end |

---

## 6. Evidence D: screenshots of the working dashboard

Taken from the running app (`node backend/src/dev/dashboardDemo.js`) in Microsoft Edge with the sample data, logged in as the teacher *siti* (Teacher Dashboard) or *admin* (Admin Interface):

| File | Shows |
|---|---|
| `evidence-dashboard-10-student-list.png` | Students page: the student list filtered by class group (Morning), with links to each student's profile and progress |
| `evidence-dashboard-11-add-student.png` | Add student page with the form filled in (the difficulty dropdown comes from the config) |
| `evidence-dashboard-01-student-profile.png` | A student's page, *Profile & activities* tab: difficulty level and assigned activities. A repeated activity id was removed when saving. |
| `evidence-dashboard-02-sensory-settings.png` | *Sensory settings* tab: the form (built from the config) saved |
| `evidence-dashboard-03-progress.png` | *Progress* tab: totals, assigned activities not started, per-activity table, latest results, CSV download |
| `evidence-dashboard-04-class-report.png` | Class reports page with class totals and CSV download. The student added in screenshot 11 (Farah) appears. |
| `evidence-dashboard-05-admin-users.png` | User accounts with roles, active status and password reset |
| `evidence-dashboard-06-last-admin-refused.png` | The server refuses to deactivate the last active admin, and the page shows why |
| `evidence-dashboard-07-admin-content.png` | Content library with draft, published and retired items and the allowed Publish/Retire buttons |
| `evidence-dashboard-16-account-menu.png` | The account menu open in the top bar: who is logged in, *My profile* and *Log out* |
| `evidence-dashboard-17-my-profile.png` | *My profile*: display name, avatar picture and colour (from the config) saved, and the change-password form |
| `evidence-dashboard-08-…`, `09-…`, `12-…` | The change scenario (section 4) |
| `evidence-dashboard-13-…` | The architecture test catching a broken layering rule (section 3) |
| `evidence-dashboard-14-…` | The full test run passing: 102 tests, 71 of them Member 4's (section 5) |
| `evidence-dashboard-15-…` | The folder structure, with each file's layer (section 1) |

Screenshots 12–15 show real terminal output, captured and displayed in a terminal-style frame. In screenshot 15, the layer labels on the right were added for the figure.

---

## 7. How to reproduce

```bash
npm install                              # once; express is the only dependency
node --test tests/*.test.js              # all tests (102, of which 71 are Member 4's)
node --test tests/architecture.test.js   # just the layering rules
node backend/src/dev/dashboardDemo.js    # then open http://localhost:3000/src/interfaces/login/
                                         # and log in with a sample account printed in the terminal
```

For the change scenario: add `'challenge'` to `difficultyLevels` and `'dark'` to `colourTheme.options` in `backend/src/config/dashboardConfig.js`, restart the demo, and the new options appear in the Teacher Dashboard.

---

## 8. Known limitations and integration points

- **Login and role-based access** come from Member 1 and are now in place (section 4b). Teachers and admins can use the Teacher Dashboard, only admins can use the Admin Interface, and a user on the wrong page sees a friendly notice.
- **My profile** changes your own name, avatar and password. Changing the password does not log out other open sessions; that would belong in Member 1's login code. There is no photo upload: the avatar is a picture and colour from the config, because the prototype has no file uploads.
- **Storage is in memory.** A database repository only needs the same small interfaces (`list/get/save`, plus `listByStudent` for results).
- **Activity ids** are free text until Member 3's activity registry is plugged in (decision D2). **Activity results** are read from the shared result store that Members 3 and 5 write to.
- **Content** stores file links. Uploading the files themselves is not part of this prototype.
- **The demo server** (`backend/src/dev/dashboardDemo.js`) runs only the dashboard modules. The team's main server mounts the same routers in the same way.
