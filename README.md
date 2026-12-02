# PPDK Digital Learning Platform

CKS221/CSE341 Software Architecture and Design – Assignment 2 (Group 14)
Quality-driven prototype based on our Assignment 1 architecture (4+1 View Model).

## Folder structure
```
frontend/   Presentation layer (child, teacher, admin interfaces, activities, offline code)
backend/    Application layer (API routes, middleware, modules, repositories)
database/   Data layer (seed data, migrations)
tests/      Unit and integration tests
docs/       Shared rules, evidence (screenshots, test results), notes
```

## Who does what
Each member picks ONE part. Write your name in the last column.

| No. | Part | Scope of work | Quality attribute to demonstrate | Member |
|---|---|---|---|---|
| 1 | Login & Security | Login, authentication and role-based access (Child, Teacher, Admin) | Security | |
| 2 | Child Interface & UI/UX | Children's homepage, large buttons, simple navigation, audio/visual feedback | Usability / Accessibility | |
| 3 | Learning Activities | Interactive exercises, literacy, numeracy, answer checking, reward points | Modularity / Extensibility | |
| 4 | Teacher & Admin Dashboard | Manage students, user accounts, learning content, progress and reports | Maintainability (plus tests) | |
| 5 | Offline Functionality & Performance | Local storage, offline data saving, synchronisation, system performance | Reliability / Performance | |

## Team rules
1. Never work directly on `main`. Create your own branch, e.g. `security-yourname`.
2. Only edit the files for your own part. If you need a change in someone else's part, ask them.
3. Commit often with clear messages (e.g. `Add login route`). Push your branch, then open a Pull Request. The leader merges.
4. Pull the latest `main` before you start work each day.
5. Never commit `node_modules/` or passwords.
6. Every member must collect evidence for their quality attribute (screenshots, test results, timings) and save it in `docs/`.
7. Follow `docs/shared-rules.md` so our parts fit together.
