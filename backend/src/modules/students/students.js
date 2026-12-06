// Routes for student management and sensory settings (Teacher Dashboard).
// The router only handles HTTP; all rules live in studentsService.js.
const express = require('express');
const { createStudentsService } = require('./studentsService');

// Sends a service result as an HTTP response.
function send(res, result, successStatus = 200) {
  if (!result.ok) return res.status(result.status).json({ error: result.error });
  return res.status(successStatus).json(result.data);
}

// repo = { list(), get(id), save(student) }  -> plugged into the real database later.
// options.activities = { exists(id) }       -> plugged into Member 3's activity registry later.
// Difficulty level and assigned activities are edited through POST / and PUT /:id.
function createStudentsRouter(repo, config, options) {
  const service = createStudentsService(repo, config, options);
  const router = express.Router();

  router.get('/', (req, res) => send(res, service.listStudents()));
  router.post('/', (req, res) => send(res, service.addStudent(req.body), 201));
  router.get('/:id', (req, res) => send(res, service.getStudent(req.params.id)));
  router.put('/:id', (req, res) => send(res, service.updateStudent(req.params.id, req.body)));

  // Read by the child interface (Member 2) to apply the child's sensory settings.
  router.get('/:id/sensory', (req, res) => send(res, service.getSensory(req.params.id)));
  router.put('/:id/sensory', (req, res) => send(res, service.updateSensory(req.params.id, req.body)));

  return router;
}

module.exports = { createStudentsRouter };