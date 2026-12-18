'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ACTIVITIES_DIR = path.join(__dirname, '..', 'frontend', 'src', 'activities');

// Runs an activity file the way a browser would (it registers itself in PPDKActivities).
function loadActivityFile(file) {
  vm.runInThisContext(fs.readFileSync(file, 'utf8'), { filename: file });
}

module.exports = { ACTIVITIES_DIR, loadActivityFile };
