// Routes for student management and sensory settings (Teacher Dashboard).
// The router only handles HTTP; all the rules live in studentsService.js.

// Express is the web framework that matches URLs to functions.
const express = require('express');
// The service that holds the student rules.
const { createStudentsService } = require('./studentsService');

// Sends a service result as an HTTP response.
function send(res, result, successStatus = 200) {
  // Failed: send the error status (400, 404...) and the message.
  if (!result.ok) return res.status(result.status).json({ error: result.error });
  // Worked: send the data with the success status (200, or 201 when something was created).
  return res.status(successStatus).json(result.data);
}

// Creates the students router.
// repo = { list(), get(id), save(student) }  -> plugged into the real database later.
// options.activities = { exists(id) }       -> plugged into Member 3's activity registry later.
// Difficulty level and assigned activities are edited through POST / and PUT /:id.
function createStudentsRouter(repo, config, options) {
  // Make the service that the routes below will call.
  const service = createStudentsService(repo, config, options);
  // A router is a small group of routes that is later mounted at /api/students.
  const router = express.Router();

  // GET /api/students: list all students.
  router.get('/', (req, res) => send(res, service.listStudents()));
  // POST /api/students: add a student. 201 = "created".
  router.post('/', (req, res) => send(res, service.addStudent(req.body), 201));
  // GET /api/students/:id: one student.
  router.get('/:id', (req, res) => send(res, service.getStudent(req.params.id)));
  // PUT /api/students/:id: change name, class group, difficulty level or assigned activities.
  router.put('/:id', (req, res) => send(res, service.updateStudent(req.params.id, req.body)));

  // GET /api/students/:id/sensory: read by the child interface (Member 2) to apply the child's settings.
  router.get('/:id/sensory', (req, res) => send(res, service.getSensory(req.params.id)));
  // PUT /api/students/:id/sensory: the teacher changes some or all sensory settings.
  router.put('/:id/sensory', (req, res) => send(res, service.updateSensory(req.params.id, req.body)));

  // Give the router back so the app can mount it.
  return router;
}

// Creates the router a logged-in child uses to read their own settings (mounted at /api/me).
// The login (Member 1) has already put the child's account in req.user, including its studentId,
// so a child can only ever read their own profile, never another child's.
function createChildRouter(repo, config, options) {
  // Make the same students service the teacher pages use.
  const service = createStudentsService(repo, config, options);
  // A small group of routes.
  const router = express.Router();
  // GET /api/me: the child's level, assigned activities and the teacher's sensory settings.
  router.get('/', (req, res) => send(res, service.getChildView(req.user && req.user.studentId)));
  // Give the router back so the app can mount it.
  return router;
}

// Make the functions available to other files.
module.exports = { createStudentsRouter, createChildRouter };
