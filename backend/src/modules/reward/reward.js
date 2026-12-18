'use strict';
/*
 * Reward and Points (server side, source of truth).
 * Same rules as frontend/src/activities/core/rewards.js; tests/reward.test.js keeps them in step.
 */
const POINTS = { firstTry: 10, afterRetry: 5, levelBonus: 2, completion: 10 };

function clamp(n, min, max) {
  n = Math.floor(Number(n));
  if (!Number.isFinite(n)) n = min;
  return Math.min(Math.max(n, min), max);
}

// input: { totalQuestions, solved, firstTryCorrect, level }  ->  { points, badges }
function calculate(r) {
  const total = clamp(r.totalQuestions, 0, 50);
  const solved = clamp(r.solved, 0, total);
  const firstTry = clamp(r.firstTryCorrect, 0, solved);
  const level = clamp(r.level, 1, 5);
  const retrySolved = solved - firstTry;
  const finished = total > 0 && solved === total;
  const points = firstTry * POINTS.firstTry + retrySolved * POINTS.afterRetry +
    solved * (level - 1) * POINTS.levelBonus + (finished ? POINTS.completion : 0);
  const badges = [];
  if (finished && firstTry === total) badges.push('perfect-star');
  if (finished && retrySolved > 0) badges.push('never-give-up');
  return { points, badges };
}

module.exports = { POINTS, calculate };
