// Routes for the Progress Tracker (Teacher Dashboard).
// The router only handles HTTP; the progress rules live in progressService.js.

// Express is the web framework that matches URLs to functions.
const express = require('express');
// The service that builds the progress summary.
const { createProgressService } = require('./progressService');

// Creates the progress router.
// studentRepo = { get(id) }                   -> same student store as the students module.
// resultRepo  = { listByStudent(studentId) }  -> the results written by Learning Activity and Sync.
function createProgressRouter(studentRepo, resultRepo, config) {
  // Make the service that the route below will call.
  const service = createProgressService(studentRepo, resultRepo, config);
  // A router is a small group of routes that is later mounted at /api/progress.
  const router = express.Router();

  // GET /api/progress/:studentId  (teacher): the progress summary of one student.
  router.get('/:studentId', (req, res) => {
    // Build the summary for the student in the URL.
    const result = service.getProgress(req.params.studentId);
    // Failed (e.g. unknown student): send the error status and message.
    if (!result.ok) return res.status(result.status).json({ error: result.error });
    // Worked: send the summary as JSON.
    return res.json(result.data);
  });

  // Give the router back so the app can mount it.
  return router;
}

// Make the function available to other files.
module.exports = { createProgressRouter };
