// Routes for user accounts (Admin Interface).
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

// Make the function available to other files.
module.exports = { createUsersRouter };
