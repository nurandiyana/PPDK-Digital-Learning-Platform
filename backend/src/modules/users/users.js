// Routes for user accounts (Admin Interface), and "My profile" for any logged-in teacher or admin.
// The router only handles HTTP; all the account rules live in usersService.js.
// Admin-only access is enforced where this router is mounted (Member 1's auth middleware).

// Express is the web framework that matches URLs to functions.
const express = require('express');
// The service that holds the account rules.
const { createUsersService } = require('./usersService');

// Sends a service result as an HTTP response.
function send(res, result, successStatus = 200) {
  // Failed: send the error status (400, 404, 409...) and the message.
  if (!result.ok) return res.status(result.status).json({ error: result.error });
  // Worked: send the data with the success status (200, or 201 when something was created).
  return res.status(successStatus).json(result.data);
}

// Creates the users router.
// userRepo = { list(), get(id), findByUsername(username), save(user) }
// options  = { studentRepo, hasher }, passed straight to the service.
function createUsersRouter(userRepo, config, options) {
  // Make the service that the routes below will call.
  const service = createUsersService(userRepo, config, options);
  // A router is a small group of routes that is later mounted at /api/users.
  const router = express.Router();

  // GET /api/users (optionally ?role=teacher): list accounts.
  router.get('/', (req, res) => send(res, service.listUsers({ role: req.query.role })));
  // POST /api/users: add an account. 201 = "created".
  router.post('/', (req, res) => send(res, service.addUser(req.body), 201));
  // GET /api/users/:id: one account.
  router.get('/:id', (req, res) => send(res, service.getUser(req.params.id)));
  // PUT /api/users/:id: change name, role, active, password or student link.
  router.put('/:id', (req, res) => send(res, service.updateUser(req.params.id, req.body)));

  // Give the router back so the app can mount it.
  return router;
}

// Creates the "My profile" router: a logged-in teacher or admin changes their OWN account.
// It must be mounted after Member 1's requireLogin, which tells us who is logged in (req.user).
// Same service and rules as the admin routes above, but only for the logged-in user's own id.
function createProfileRouter(userRepo, config, options) {
  // Make the service that the routes below will call.
  const service = createUsersService(userRepo, config, options);
  // A router that is later mounted at /api/profile.
  const router = express.Router();
  // Every profile route needs to know who is logged in.
  router.use((req, res, next) => (req.user ? next() : res.status(401).json({ error: 'please log in first' })));

  // GET /api/profile: my own account.
  router.get('/', (req, res) => send(res, service.getUser(req.user.id)));
  // PUT /api/profile: change my own name and/or avatar.
  router.put('/', (req, res) => send(res, service.updateOwnProfile(req.user.id, req.body)));
  // PUT /api/profile/password: change my own password (the current one is needed).
  router.put('/password', (req, res) => send(res, service.changeOwnPassword(req.user.id, req.body)));

  // Give the router back so the app can mount it.
  return router;
}

// Make the functions available to other files.
module.exports = { createUsersRouter, createProfileRouter };
