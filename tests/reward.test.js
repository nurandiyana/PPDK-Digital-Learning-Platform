'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const server = require('../backend/src/modules/reward/reward');
const client = require('../frontend/src/activities/core/rewards.js');

test('first-try answers earn 10, retries 5, level bonus 2 per solved per extra level, completion 10', () => {
  assert.deepEqual(server.calculate({ totalQuestions: 5, solved: 5, firstTryCorrect: 5, level: 1 }), { points: 60, badges: ['perfect-star'] });
  assert.deepEqual(server.calculate({ totalQuestions: 5, solved: 5, firstTryCorrect: 3, level: 1 }), { points: 50, badges: ['never-give-up'] });
  assert.equal(server.calculate({ totalQuestions: 5, solved: 5, firstTryCorrect: 5, level: 3 }).points, 80);
});

test('finishing early earns points for solved questions but no completion bonus or badge', () => {
  assert.deepEqual(server.calculate({ totalQuestions: 5, solved: 2, firstTryCorrect: 2, level: 1 }), { points: 20, badges: [] });
  assert.deepEqual(server.calculate({ totalQuestions: 5, solved: 0, firstTryCorrect: 0, level: 1 }), { points: 0, badges: [] });
});

test('nonsense input is clamped and never gives negative or huge points', () => {
  const r = server.calculate({ totalQuestions: 5, solved: 99, firstTryCorrect: -4, level: 100 });
  assert.ok(r.points >= 0 && r.points < 1000);
  assert.deepEqual(server.calculate({}), { points: 0, badges: [] });
});

test('server and client reward rules always agree', () => {
  for (let total = 0; total <= 8; total++)
    for (let solved = 0; solved <= total; solved++)
      for (let first = 0; first <= solved; first++)
        for (let level = 1; level <= 5; level++) {
          const input = { totalQuestions: total, solved, firstTryCorrect: first, level };
          assert.deepEqual(client.calculate(input), server.calculate(input), JSON.stringify(input));
        }
});
