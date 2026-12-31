// Demo server for the whole platform, filled with sample data (built by Member 4).
// It puts every member's modules together on ONE server and ONE shared result store, so a round
// a child plays (Member 3) or syncs from offline (Member 5) shows up straight away on the dashboards.
// Start it with:  node backend/src/dev/dashboardDemo.js   then open http://localhost:3000
// Login and access control (Member 1): /api/auth/login issues tokens; the routes below
// require a token, and some routes require a specific role (admin/teacher).

// Node's built-in libraries: path (build file paths) and crypto (make random passwords).
const path = require('node:path');
const crypto = require('node:crypto');
// The web framework.
const express = require('express');
// The dashboard settings.
const dashboardConfig = require('../config/dashboardConfig');
// The routers of the five dashboard modules, plus the settings route for the pages.
const { createStudentsRouter, createChildRouter } = require('../modules/students/students');
const { createProgressRouter } = require('../modules/progress/progress');
const { createReportRouter } = require('../modules/report/report');
const { createUsersRouter, createProfileRouter } = require('../modules/users/users');
const { createContentRouter } = require('../modules/content/content');
const { createSettingsRouter } = require('../modules/settings/settings');
const { createAuth } = require('../modules/auth/auth');
// The teammates' routers that save results: activities (Member 3) and offline sync (Member 5).
const { createLearningActivityRouter } = require('../modules/learning-activity/learning-activity');
const { createSyncRouter } = require('../modules/sync/sync');
// The in-memory stores (a real database can replace them later).
const { createMemoryStudentRepo } = require('../repositories/memoryStudentRepo');
const { createMemoryResultRepo } = require('../repositories/memoryResultRepo');
const { createMemoryUserRepo } = require('../repositories/memoryUserRepo');
const { createMemoryContentRepo } = require('../repositories/memoryContentRepo');
// The password hasher (Member 1, Login & Security).
const { hashPassword } = require('../modules/users/passwordHasher');
// The sample data.
const { createDashboardSeed } = require('../../../database/seed/dashboardSeed');

// The folder with the web pages (frontend/), worked out from this file's location.
const FRONTEND_DIR = path.join(__dirname, '..', '..', '..', 'frontend');

// Builds the demo app. Returns the app and the passwords made for the sample accounts.
function createDemoApp(seed = createDashboardSeed()) {
  // A random password for each sample account (shown once in the terminal, never saved in the code).
  const passwords = {};
  // Fixed demo passwords from .env.local if set (loaded on `npm start` only); else random per run.
  const fixedPasswords = {
    admin: process.env.DEMO_ADMIN_PASSWORD,
    siti: process.env.DEMO_SITI_PASSWORD,
    ahmad: process.env.DEMO_AHMAD_PASSWORD,
    aina: process.env.DEMO_AINA_PASSWORD,
  };
  // Give each sample user a hashed password.
  const users = seed.users.map((u) => {
    passwords[u.username] = fixedPasswords[u.username] || crypto.randomBytes(9).toString('base64url');
    // Store only the hash, like a real account.
    return { ...u, passwordHash: hashPassword(passwords[u.username]) };
  });

  // Fill the stores with the sample data.
  const studentRepo = createMemoryStudentRepo(seed.students);
  const resultRepo = createMemoryResultRepo(seed.results);
  const userRepo = createMemoryUserRepo(users);
  const contentRepo = createMemoryContentRepo(seed.content);

  // Make the app.
  const app = express();
  // Read JSON request bodies.
  app.use(express.json());
  // Login (Member 1) + the access rules for each module (role-based access control).
  const auth = createAuth(userRepo);
  const staffOnly = [auth.requireLogin, auth.requireRole('teacher', 'admin')];
  const adminOnly = [auth.requireLogin, auth.requireRole('admin')];
  // Mount each module at its address. The student and result stores are shared between modules.
  app.use('/api/auth', auth.router);
  app.use('/api/settings', ...staffOnly, createSettingsRouter(dashboardConfig));
  app.use('/api/students', ...staffOnly, createStudentsRouter(studentRepo, dashboardConfig));
  app.use('/api/progress', ...staffOnly, createProgressRouter(studentRepo, resultRepo, dashboardConfig));
  app.use('/api/reports', ...staffOnly, createReportRouter(studentRepo, resultRepo, dashboardConfig));
  app.use('/api/users', ...adminOnly, createUsersRouter(userRepo, dashboardConfig, { studentRepo }));
  // My profile: any logged-in teacher or admin changes their own name, avatar and password.
  app.use('/api/profile', ...staffOnly, createProfileRouter(userRepo, dashboardConfig, { studentRepo }));
  // Content: any logged-in user may read it (the child interface needs published items); only admin may change it.
  app.use('/api/content', (req, res, next) => (req.method === 'GET'
    ? auth.requireLogin(req, res, next)
    : auth.requireLogin(req, res, () => auth.requireRole('admin')(req, res, next))), createContentRouter(contentRepo, dashboardConfig));
  // The logged-in child's own level, activities and the teacher's sensory settings (read by the child interface).
  app.use('/api/me', auth.requireLogin, auth.requireRole('child'), createChildRouter(studentRepo, dashboardConfig));
    // Results need a login (the activity list stays open). A child may only send or read their own.
    const ownResultsOnly = (req, res, next) => {
      if (req.user.role !== 'child') return next();
      const own = req.method === 'POST'
        ? req.body?.studentId === req.user.studentId
        : req.path === `/${encodeURIComponent(req.user.studentId)}`;
      return own ? next() : res.status(403).json({ error: 'you do not have permission to do that' });
    };
    app.use('/api/learning/results', auth.requireLogin, ownResultsOnly);
    // Activities (Member 3): the list of activity files and saving finished rounds, into the SAME result store
    // the progress pages read. Offline results (Member 5) are sent here too, so the server recomputes points.
    app.use('/api/learning', createLearningActivityRouter(resultRepo, {
      activitiesDir: path.join(FRONTEND_DIR, 'src', 'activities'), // where the activity files are
      publicPath: '/src/activities',                               // the web address of that folder
    }));
    // Batch import of results (Member 5).
    // Staff only: this route stores the points it is given, so child accounts must not use it.
    app.use('/api/sync', ...staffOnly, createSyncRouter(resultRepo));
  // Any other /api address does not exist: answer with JSON instead of an HTML page.
  app.use('/api', (req, res) => res.status(404).json({ error: 'not found' }));
  // Serve the web pages from the frontend folder.
  app.use(express.static(FRONTEND_DIR));
  // The home address opens a small page with links to all the interfaces.
  app.get('/', (req, res) => res.type('html').send(
    '<!doctype html><meta charset="utf-8"><title>PPDK Learn dashboards</title>'
    + '<h1>PPDK Learn</h1><ul>'
    + '<li><a href="/src/interfaces/login/">Login</a></li>'
    + '<li><a href="/src/interfaces/teacher/">Teacher Dashboard</a></li>'
    + '<li><a href="/src/interfaces/admin/">Admin Interface</a></li>'
    + '<li><a href="/src/interfaces/child/">Child Interface</a></li></ul>'));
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
  try { process.loadEnvFile(path.join(__dirname, '..', '..', '..', '.env.local')); } catch { /* optional: random passwords then */ }
  // The port to use: from the PORT environment variable, or 3000.
  const port = Number(process.env.PORT) || 3000;
  // Build the app with fresh sample data.
  const { app, passwords } = createDemoApp();
  // Start listening for requests.
  app.listen(port, () => {
    // Tell the user where to go.
    console.log(`Dashboard demo running at http://localhost:${port}`);
    console.log(`  Login:             http://localhost:${port}/src/interfaces/login/`);
    console.log(`  Teacher Dashboard: http://localhost:${port}/src/interfaces/teacher/`);
    console.log(`  Admin Interface:   http://localhost:${port}/src/interfaces/admin/`);
    console.log(`  Child Interface:   http://localhost:${port}/src/interfaces/child/`);
    // Show the sample accounts' passwords, to log in with on the login page.
    console.log(process.env.DEMO_ADMIN_PASSWORD
        ? 'Sample accounts:'
        : 'Sample accounts for this run (passwords change every start):');
    for (const [username, password] of Object.entries(passwords)) console.log(`  ${username}: ${password}`);
});
}

// Make the function available to tests.
module.exports = { createDemoApp };
