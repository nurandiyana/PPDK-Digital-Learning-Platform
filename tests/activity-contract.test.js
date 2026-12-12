'use strict';
// Every activity found in frontend/src/activities/ is checked automatically against the ActivityBase contract.
// A new activity file is covered by these tests without editing this file.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const Activities = require('../frontend/src/activities/core/activity-base.js');
const { scanActivityFiles } = require('../backend/src/modules/learning-activity/learning-activity');
const { ACTIVITIES_DIR, loadActivityFile } = require('./activities-helpers');

const files = scanActivityFiles(ACTIVITIES_DIR);
files.forEach((f) => loadActivityFile(path.join(ACTIVITIES_DIR, f)));

test('at least two learning categories are implemented', () => {
  const categories = new Set(Activities.list().map((a) => a.category));
  assert.ok(Activities.list().length >= 3, 'expected at least 3 activities');
  assert.ok(categories.size >= 3, 'expected at least 3 categories');
});

test('every activity file registers exactly one activity', () => {
  assert.equal(Activities.list().length, files.length);
});

for (const summary of Activities.list()) {
  test(`contract: ${summary.id}`, () => {
    const activity = Activities.get(summary.id);
    for (let level = 1; level <= activity.levels; level++) {
      for (let run = 0; run < 25; run++) { // questions are random, so repeat
        const questions = activity.getQuestions(level);
        assert.ok(questions.length >= 1);
        for (const q of questions) {
          const labels = q.options.map((o) => o.label);
          assert.equal(new Set(labels).size, labels.length, 'option labels must be unique');
          assert.ok(q.options.length >= 2);
          assert.equal(activity.checkAnswer(q, q.answerId), true);
          for (const o of q.options.filter((x) => x.id !== q.answerId)) {
            assert.equal(activity.checkAnswer(q, o.id), false);
          }
        }
      }
    }
  });
}

test('an invalid activity is rejected with a clear message', () => {
  assert.throws(() => Activities.register({ id: 'Bad Id' }), /kebab-case/);
  assert.throws(() => Activities.register({ id: 'ok-id', title: 'x', category: 'nonsense', levels: 1 }), /category/);
});

test('duplicate ids are rejected', () => {
  const again = Activities.createMultipleChoiceActivity({
    id: 'numeracy-counting', title: 'Dup', category: 'numeracy',
    pool: () => [{ prompt: 'p', correct: '1', wrong: ['2'] }]
  });
  assert.throws(() => Activities.register(again), /already registered/);
});
