# Shared Rules (agree as a group BEFORE coding)

Edit anything below that the group decides differently. Once agreed, everyone follows it.

## 1. Tech stack
- Backend: Node.js + Express (REST API, JSON)
- Frontend: HTML, CSS and JavaScript (no framework)
- Database: _decide: JSON file / SQLite / MySQL_
- Authentication: _decide: JWT token or session_
- Editor: IntelliJ IDEA / WebStorm / VS Code (each member's choice)

## 2. Roles
`child`, `teacher`, `admin`

## 3. API list (who builds it → who uses it)
| Method | Endpoint | Who can use it | Purpose | Built by (part) |
|---|---|---|---|---|
| POST | /api/login | everyone | Log in, return token + role | 1 |
| GET | /api/activities | child | List activities assigned to the child | 3 |
| POST | /api/results | child | Save a completed activity result | 3 |
| GET | /api/progress/:studentId | teacher | View a student's progress | 4 |
| GET | /api/reports | teacher | Class report | 4 |
| GET/POST | /api/users | admin | List / create user accounts | 4 |
| POST | /api/sync | child | Upload results saved while offline | 5 |

Add or change rows as a group. Do not rename an endpoint without telling everyone.

## 4. Data fields
**User:** id, name, username, passwordHash, role
**Student:** id, name, difficultyLevel, assignedActivities
**Activity:** id, title, type (literacy / numeracy / cognitive ...), difficulty
**Result:** id, studentId, activityId, correct (true/false), attempts, points, timestamp

## 5. Naming and style
- Folders and files: lowercase with hyphens (e.g. `learning-activity`)
- JavaScript variables and functions: camelCase
- Comment your code so you can explain it to the lecturer
