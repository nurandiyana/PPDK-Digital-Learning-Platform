// Routes for the Progress Tracker (Teacher Dashboard).
// The router only handles HTTP; the progress rules live in progressService.js.
const express = require('express');
const { createProgressService } = require('./progressService');

// studentRepo = { get(id) }                   -> same student store as the students module.
// resultRepo  = { listByStudent(studentId) }  -> the results written by Learning Activity and Sync.
function createProgressRouter(studentRepo, resultRepo, config) {
  const service = createProgressService(studentRepo, resultRepo, config);
  const router = express.Router();

  // GET /api/progress/:studentId  (teacher)
  router.get('/:studentId', (req, res) => {
    const result = service.getProgress(req.params.studentId);
    if (!result.ok) return res.status(result.status).json({ error: result.error });
    return res.json(result.data);
  });

  return router;
}

module.exports = { createProgressRouter };
