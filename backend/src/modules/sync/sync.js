// Server side of the Sync Manager: receives results that were saved on the device while offline.
const express = require('express');

// A result is only accepted if every field has the expected type (see docs/shared-rules.md).
function isValid(r) {
  return !!r
    && typeof r.id === 'string' && r.id.length > 0 && r.id.length <= 64
    && typeof r.studentId === 'string'
    && typeof r.activityId === 'string'
    && typeof r.correct === 'boolean'
    && Number.isInteger(r.attempts) && r.attempts >= 1
    && Number.isInteger(r.points) && r.points >= 0;
}

// repo = { exists(id), save(result) }  -> plugged into the real database later.
// options.studentRepo = { get(id) } -> checks result ownership and student existence.
function createSyncRouter(repo, { studentRepo } = {}) {
  const router = express.Router();
  router.post('/', (req, res) => {
    const results = req.body && req.body.results;
    if (!Array.isArray(results) || results.length > 500) {
      return res.status(400).json({ error: 'results must be an array of at most 500 items' });
    }
    const accepted = [];
    const rejected = [];
    for (const r of results) {
      if (!isValid(r)) { rejected.push(r && r.id ? r.id : null); continue; }
      if (req.user?.role === 'child' && r.studentId !== req.user.studentId) { rejected.push(r.id); continue; }
      if (studentRepo && !studentRepo.get(r.studentId)) { rejected.push(r.id); continue; }
      // Idempotent: if we already stored this id (e.g. the first response was lost), do not store it again.
      if (!repo.exists(r.id)) repo.save({ ...r, synced: true, receivedAt: Date.now() });
      accepted.push(r.id);
    }
    res.json({ accepted, rejected });
  });
  return router;
}

module.exports = { createSyncRouter };