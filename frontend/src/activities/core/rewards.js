/*
 * Client-side reward calculation so a child sees points straight away, even offline.
 * The server (backend/src/modules/reward/reward.js) recomputes the same rules and is the
 * source of truth. tests/reward.test.js checks the two copies always agree.
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) { module.exports = api; }
  root.PPDKReward = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  var POINTS = { firstTry: 10, afterRetry: 5, levelBonus: 2, completion: 10 };

  function clamp(n, min, max) { n = Math.floor(Number(n)); if (!isFinite(n)) n = min; return Math.min(Math.max(n, min), max); }

  // input: { totalQuestions, solved, firstTryCorrect, level }
  function calculate(r) {
    var total = clamp(r.totalQuestions, 0, 50);
    var solved = clamp(r.solved, 0, total);
    var firstTry = clamp(r.firstTryCorrect, 0, solved);
    var level = clamp(r.level, 1, 5);
    var retrySolved = solved - firstTry;
    var finished = total > 0 && solved === total;
    var points = firstTry * POINTS.firstTry + retrySolved * POINTS.afterRetry +
      solved * (level - 1) * POINTS.levelBonus + (finished ? POINTS.completion : 0);
    var badges = [];
    if (finished && firstTry === total) badges.push('perfect-star');
    if (finished && retrySolved > 0) badges.push('never-give-up');
    return { points: points, badges: badges };
  }

  return { POINTS: POINTS, calculate: calculate };
});
