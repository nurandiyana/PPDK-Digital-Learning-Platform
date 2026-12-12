'use strict';
// EVIDENCE for Modularity / Extensibility:
// a brand-new activity is added by creating ONE new file (a test-only name, so it never clashes with real activities). No existing file is modified,
// yet the server manifest lists it and it loads, passes the contract, and is playable.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const Activities = require('../frontend/src/activities/core/activity-base.js');
const { scanActivityFiles } = require('../backend/src/modules/learning-activity/learning-activity');
const { ACTIVITIES_DIR, loadActivityFile } = require('./activities-helpers');

function snapshot(dir) {
  const out = {};
  (function walk(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, e.name);
      if (e.isDirectory()) walk(full);
      else out[path.relative(dir, full).split(path.sep).join('/')] = crypto.createHash('sha256').update(fs.readFileSync(full)).digest('hex');
    }
  })(dir);
  return out;
}

const NEW_ACTIVITY = `
(function (root) {
  var A = root.PPDKActivities;
  A.register(A.createMultipleChoiceActivity({
    id: 'test-only-check',
    title: 'Test Only Check',
    category: 'social',
    icon: '🤝',
    description: 'Choose the kind thing to do.',
    pool: function () {
      return [
        { prompt: 'Your friend has no toy. What do you do?', visual: '🧸', correct: 'Share', wrong: ['Hide it', 'Walk away'] },
        { prompt: 'Someone says hello. What do you say?', visual: '👋', correct: 'Hello!', wrong: ['Nothing', 'Go away'] }
      ];
    }
  }));
})(typeof window !== 'undefined' ? window : globalThis);
`;

test('adding one new file adds a new playable activity and changes no existing file', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ppdk-activities-'));
  fs.cpSync(ACTIVITIES_DIR, tmp, { recursive: true });

  const before = snapshot(tmp);
  const filesBefore = scanActivityFiles(tmp);

  fs.mkdirSync(path.join(tmp, 'social'), { recursive: true });
  fs.writeFileSync(path.join(tmp, 'social', 'test-only-check.js'), NEW_ACTIVITY);

  const after = snapshot(tmp);
  const added = Object.keys(after).filter((f) => !(f in before));
  const modified = Object.keys(before).filter((f) => after[f] !== before[f]);
  assert.deepEqual(added, ['social/test-only-check.js']);
  assert.deepEqual(modified, [], 'no existing file may change');

  const filesAfter = scanActivityFiles(tmp);
  assert.equal(filesAfter.length, filesBefore.length + 1);
  assert.ok(filesAfter.includes('social/test-only-check.js'));

  // load everything fresh, like a browser would after reading the manifest
  Activities.reset();
  filesAfter.forEach((f) => loadActivityFile(path.join(tmp, f)));
  assert.equal(Activities.list().length, filesBefore.length + 1);
  const fresh = Activities.get('test-only-check');
  assert.ok(fresh, 'new activity is registered');
  const q = fresh.getQuestions(1)[0];
  assert.equal(fresh.checkAnswer(q, q.answerId), true);

  console.log(`EVIDENCE: files added = ${JSON.stringify(added)}, existing files modified = ${modified.length}, activities ${filesBefore.length} -> ${filesAfter.length}`);
  fs.rmSync(tmp, { recursive: true, force: true });
});