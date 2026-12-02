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

## Task division
| Member | Task / Part | Scope of Work | Quality Attribute |
|---|---|---|---|
| Member 1 | Login & Security | Login, authentication, role-based access (Child, Teacher, Admin) and access permissions. | Security |
| Member 2 | Child Interface & UI/UX | Children's homepage, large buttons, simple navigation, audio/visual feedback and child-friendly design. | Usability / Accessibility |
| Member 3 | Learning Activities | Interactive exercises for literacy, numeracy, cognitive, communication, daily living and social skills, answer checking and reward points. | Modularity / Extensibility |
| Member 4 | Teacher & Admin Dashboard | Manage students, user accounts, learning content, activity assignments, difficulty levels, sensory settings, student progress and reports. | Maintainability |
| Member 5 | Offline Functionality & Performance | Local storage, offline data saving, caching, data synchronisation and system performance optimisation. | Reliability / Performance |


### Where parts overlap (talk to each other!)
- **Sensory settings:** Member 4 builds the teacher controls, Member 2 makes the child interface obey them.
- **Performance (<100 ms feedback):** Member 5 measures and optimises, Member 2's interface is what is measured.
- **Reward points:** Member 3 calculates them, Member 4 shows them in reports, Member 5 syncs them when offline.
- **Activities:** Member 3 should build 2-3 working categories first, in a structure that makes adding the rest easy.

## Team rules
1. Never work directly on `main`. Create your own branch, e.g. `security-yourname`.
2. Only edit the files for your own part. If you need a change in someone else's part, ask them.
3. Commit often with clear messages (e.g. `Add login route`). Push your branch, then open a Pull Request. The leader merges.
4. Pull the latest `main` before you start work each day.
5. Never commit `node_modules/` or passwords.
6. Every member must collect evidence for their quality attribute (screenshots, test results, timings) and save it in `docs/`.
7. Follow `docs/shared-rules.md` so our parts fit together.
