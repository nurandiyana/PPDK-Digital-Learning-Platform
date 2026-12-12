'use strict';
/*
 * Learning Activity module (server side). Owner: Member 3.
 *
 *   const router = createLearningActivityRouter(repo, { activitiesDir, publicPath, guard, onResultRecorded });
 *   app.use('/api/learning', router);
 *
 * repo needs: saveResult(result), findByClientId(id), listByStudent(studentId)
 *
 * Routes
 *   GET  /activities/manifest   lists activity script files so new activities appear automatically
 *   POST /results               validates a finished session, recomputes points, stores it (idempotent)
 *   GET  /results/:studentId    results for one student
 *
 * Options
 *   activitiesDir      folder that holds the activity files (frontend/src/activities)
 *   publicPath         URL prefix that serves that folder (default /src/activities)
 *   guard              middleware from Member 1 (authenticate + authorize). Default allows everything.
 *   onResultRecorded   async hook called after a result is stored, for the Progress Tracker.
 */
const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const reward = require('../reward/reward');

const CATEGORIES = ['literacy', 'numeracy', 'cognitive', 'communication', 'daily-living', 'social'];

// Every .js file under activitiesDir except core/, as paths relative to it (sorted).
function scanActivityFiles(dir) {
  const found = [];
  (function walk(current) {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) {
        if (current === dir && entry.name === 'core') continue;
        walk(full);
      } else if (entry.isFile() && entry.name.endsWith('.js')) {
        found.push(path.relative(dir, full).split(path.sep).join('/'));
      }
    }
  })(dir);
  return found.sort();
}

function isInt(n, min, max) { return Number.isInteger(n) && n >= min && n <= max; }

function validateResult(b) {
  const problems = [];
  if (!b || typeof b !== 'object') return ['body must be a JSON object'];
  if (typeof b.clientResultId !== 'string' || b.clientResultId.length < 8 || b.clientResultId.length > 64) problems.push('clientResultId must be 8-64 characters');
  if (typeof b.studentId !== 'string' || !b.studentId || b.studentId.length > 64) problems.push('studentId is required');
  if (typeof b.activityId !== 'string' || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(b.activityId)) problems.push('activityId must be kebab-case');
  if (!CATEGORIES.includes(b.category)) problems.push('category is not valid');
  if (!isInt(b.level, 1, 5)) problems.push('level must be 1-5');
  if (!isInt(b.totalQuestions, 1, 50)) problems.push('totalQuestions must be 1-50');
  if (isInt(b.totalQuestions, 1, 50)) {
    if (!isInt(b.solved, 0, b.totalQuestions)) problems.push('solved must be between 0 and totalQuestions');
    else if (!isInt(b.firstTryCorrect, 0, b.solved)) problems.push('firstTryCorrect must be between 0 and solved');
    else if (!isInt(b.attempts, b.solved, 1000)) problems.push('attempts must be at least solved');
  }
  return problems;
}

function createLearningActivityRouter(repo, options = {}) {
  const { activitiesDir, publicPath = '/src/activities', guard = (req, res, next) => next(), onResultRecorded } = options;
  const router = express.Router();
  router.use(express.json({ limit: '20kb' }));

  router.get('/activities/manifest', guard, (req, res) => {
    if (!activitiesDir) return res.status(500).json({ error: 'activitiesDir is not configured' });
    const scripts = scanActivityFiles(activitiesDir).map((file) => `${publicPath}/${file}`);
    res.json({ scripts });
  });

  router.post('/results', guard, async (req, res) => {
    const problems = validateResult(req.body);
    if (problems.length) return res.status(400).json({ error: 'Invalid result', details: problems });

    const existing = await repo.findByClientId(req.body.clientResultId);
    if (existing) return res.status(200).json({ result: existing, duplicate: true });

    const b = req.body;
    // Points are always recomputed here; any points sent by the client are ignored.
    const { points, badges } = reward.calculate(b);
    const result = {
      clientResultId: b.clientResultId,
      studentId: b.studentId,
      activityId: b.activityId,
      category: b.category,
      level: b.level,
      totalQuestions: b.totalQuestions,
      solved: b.solved,
      firstTryCorrect: b.firstTryCorrect,
      attempts: b.attempts,
      completed: b.solved === b.totalQuestions,
      points,
      badges,
      durationMs: isInt(b.durationMs, 0, 86400000) ? b.durationMs : null,
      startedAt: typeof b.startedAt === 'string' ? b.startedAt : null,
      finishedAt: typeof b.finishedAt === 'string' ? b.finishedAt : null,
      receivedAt: new Date().toISOString()
    };
    await repo.saveResult(result);
    if (typeof onResultRecorded === 'function') {
      try { await onResultRecorded(result); } catch (err) { console.error('onResultRecorded failed:', err.message); }
    }
    res.status(201).json({ result, duplicate: false });
  });

  router.get('/results/:studentId', guard, async (req, res) => {
    res.json({ results: await repo.listByStudent(req.params.studentId) });
  });

  return router;
}

module.exports = { createLearningActivityRouter, scanActivityFiles };
