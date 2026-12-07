// Demo server for the Teacher & Admin Dashboard (Member 4), filled with sample data.
// It is NOT the team's main server: it only puts the dashboard modules and pages together so
// they can be tried and recorded for the demo before all the parts are merged.
// Start it with:  node backend/src/dev/dashboardDemo.js   then open http://localhost:3000
// Login and role-based access are enabled for the demo server.

// Node's built-in libraries: path (build file paths) and crypto (make random passwords).
const path = require('node:path');
const crypto = require('node:crypto');
// The web framework.
const express = require('express');
// The dashboard settings.
const dashboardConfig = require('../config/dashboardConfig');
// The routers of the five dashboard modules, plus the settings route for the pages.
const { createStudentsRouter } = require('../modules/students/students');
const { createProgressRouter } = require('../modules/progress/progress');
const { createReportRouter } = require('../modules/report/report');
const { createUsersRouter } = require('../modules/users/users');
const { createContentRouter } = require('../modules/content/content');
const { createSettingsRouter } = require('../modules/settings/settings');
const { createSyncRouter } = require('../modules/sync/sync');
const { createAuthRouter } = require('../modules/auth/auth');
const { createSessionStore } = require('../modules/auth/sessionStore');
const { authenticate, authorize } = require('../middleware/auth');
// The in-memory stores (a real database can replace them later).
const { createMemoryStudentRepo } = require('../repositories/memoryStudentRepo');
const { createMemoryResultRepo } = require('../repositories/memoryResultRepo');
const { createMemoryUserRepo } = require('../repositories/memoryUserRepo');
const { createMemoryContentRepo } = require('../repositories/memoryContentRepo');
// Password hashing used by login and account management.
const { hashPassword } = require('../modules/users/passwordHasher');
// The sample data.
const { createDashboardSeed } = require('../../../database/seed/dashboardSeed');

// The folder with the web pages (frontend/), worked out from this file's location.
const FRONTEND_DIR = path.join(__dirname, '..', '..', '..', 'frontend');

// Builds the demo app. Returns the app and the passwords made for the sample accounts.
function createDemoApp(seed = createDashboardSeed()) {
  // A random password for each sample account (shown once in the terminal, never saved in the code).
  const passwords = {};
  // Give each sample user a hashed random password.
  const users = seed.users.map((u) => {
    // 12 random characters.
    passwords[u.username] = crypto.randomBytes(9).toString('base64url');
    // Store only the hash, like a real account.
    return { ...u, passwordHash: hashPassword(passwords[u.username]) };
  });

  // Fill the stores with the sample data.
  const studentRepo = createMemoryStudentRepo(seed.students);
  const resultRepo = createMemoryResultRepo(seed.results);
  const userRepo = createMemoryUserRepo(users);
  const contentRepo = createMemoryContentRepo(seed.content);
  const sessions = createSessionStore();

  // Make the app.
  const app = express();
  // Read JSON request bodies.
  app.use(express.json());
  // Mount each module at its address. The student and result stores are shared between modules.
  app.use('/api/settings', createSettingsRouter(dashboardConfig));
  app.use('/api/auth', createAuthRouter(userRepo, { sessions }));
  app.use('/api/sync', authenticate(sessions, userRepo), createSyncRouter(resultRepo, { studentRepo }));
  app.use('/api/students', authenticate(sessions, userRepo), authorize('teacher', 'admin'), createStudentsRouter(studentRepo, dashboardConfig));
  app.use('/api/progress', authenticate(sessions, userRepo), authorize('teacher', 'admin'), createProgressRouter(studentRepo, resultRepo, dashboardConfig));
  app.use('/api/reports', authenticate(sessions, userRepo), authorize('teacher', 'admin'), createReportRouter(studentRepo, resultRepo, dashboardConfig));
  app.use('/api/users', authenticate(sessions, userRepo), authorize('admin'), createUsersRouter(userRepo, dashboardConfig, { studentRepo }));
  app.use('/api/content', authenticate(sessions, userRepo), authorize('admin'), createContentRouter(contentRepo, dashboardConfig));
  // Any other /api address does not exist: answer with JSON instead of an HTML page.
  app.use('/api', (req, res) => res.status(404).json({ error: 'not found' }));
  // Serve the web pages from the frontend folder.
  app.use(express.static(FRONTEND_DIR));
  // The home address opens the login page.
  app.get('/', (req, res) => res.redirect('/src/interfaces/login/'));
  // If something goes wrong (e.g. the request body is not valid JSON), answer with a short JSON error.
  app.use((err, req, res, next) => {
    // Use the error's own status (400 for bad JSON), or 500 for anything unexpected.
    const status = err.status || err.statusCode || 500;
    // Do not show internal details for unexpected errors.
    res.status(status).json({ error: status === 500 ? 'something went wrong' : err.message });
  });

  // Give back the app and the passwords.
  return { app, passwords };
}

// Only start the server when this file is run directly (not when a test loads it).
if (require.main === module) {
  // The port to use: from the PORT environment variable, or 3000.
  const port = Number(process.env.PORT) || 3000;
  // Build the app with fresh sample data.
  const { app, passwords } = createDemoApp();
  // Start listening for requests.
  app.listen(port, () => {
    // Tell the user where to go.
    console.log(`Dashboard demo running at http://localhost:${port}`);
    console.log(`  Teacher Dashboard: http://localhost:${port}/src/interfaces/teacher/`);
    console.log(`  Admin Interface:   http://localhost:${port}/src/interfaces/admin/`);
    // Show the sample accounts' passwords (only useful once Member 1's login is added).
    console.log('Sample accounts for this run (passwords change every start):');
    for (const [username, password] of Object.entries(passwords)) console.log(`  ${username}: ${password}`);
  });
}

// Make the function available to tests.
module.exports = { createDemoApp };
