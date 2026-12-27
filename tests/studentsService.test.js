// Evidence for Maintainability: student rules are driven by one config file and the service
// is tested without Express or a database (runs with plain `node --test`, nothing to install).

// Node's built-in test runner.
const test = require('node:test');
// Node's built-in assertions (checks that fail the test if wrong).
const assert = require('node:assert/strict');
// The code being tested.
const { createStudentsService, validateSensory, defaultSensory, activityLevel, toChildSensory } = require('../backend/src/modules/students/studentsService');
// The in-memory student store used instead of a database.
const { createMemoryStudentRepo } = require('../backend/src/repositories/memoryStudentRepo');
// The dashboard settings.
const dashboardConfig = require('../backend/src/config/dashboardConfig');

test('a new student gets the default sensory settings from the config', () => {
  // A service with an empty store.
  const service = createStudentsService(createMemoryStudentRepo());
  // Add a student.
  const res = service.addStudent({ name: 'Aina', classGroup: 'Morning' });
  // It worked.
  assert.equal(res.ok, true);
  // The student got an id.
  assert.equal(typeof res.data.id, 'string');
  // The sensory settings are the defaults from the config.
  assert.deepEqual(res.data.sensory, defaultSensory());
});

test('a student without a name is rejected', () => {
  // A service with an empty store.
  const service = createStudentsService(createMemoryStudentRepo());
  // A name made only of spaces.
  const res = service.addStudent({ name: '   ' });
  // Refused with 400.
  assert.equal(res.ok, false);
  assert.equal(res.status, 400);
});

test('sensory values outside the config rules are rejected', () => {
  // Valid values: no errors.
  assert.deepEqual(validateSensory({ volume: 0.3, fontSize: 'large' }), []);
  // Volume above the maximum: one error.
  assert.equal(validateSensory({ volume: 5 }).length, 1);
  // A font size that is not an option: one error.
  assert.equal(validateSensory({ fontSize: 'tiny' }).length, 1);
  // A setting that does not exist: one error.
  assert.equal(validateSensory({ unknownSetting: true }).length, 1);
});

test('a new student starts at the default difficulty with no assigned activities', () => {
  // A service with an empty store.
  const service = createStudentsService(createMemoryStudentRepo());
  // Add a student without a level or activities.
  const res = service.addStudent({ name: 'Aina' });
  // The level is the default from the config.
  assert.equal(res.data.difficultyLevel, dashboardConfig.student.defaultDifficultyLevel);
  // No activities are assigned yet.
  assert.deepEqual(res.data.assignedActivities, []);
});

test('teacher can set difficulty and assign activities; repeated ids are kept once', () => {
  // A service with an empty store.
  const service = createStudentsService(createMemoryStudentRepo());
  // Add a student.
  const { data: student } = service.addStudent({ name: 'Aina' });
  // Set a level and assign activities, with one id repeated.
  const res = service.updateStudent(student.id, {
    difficultyLevel: 'medium',
    assignedActivities: ['numeracy-counting', 'literacy-letters', 'numeracy-counting'],
  });
  // It worked.
  assert.equal(res.ok, true);
  // The level was saved.
  assert.equal(res.data.difficultyLevel, 'medium');
  // The repeated id is kept only once, in the original order.
  assert.deepEqual(res.data.assignedActivities, ['numeracy-counting', 'literacy-letters']);
  // Fields that were not sent are unchanged.
  assert.equal(res.data.name, 'Aina');
});

test('invalid difficulty or activity list is rejected', () => {
  // A service with an empty store.
  const service = createStudentsService(createMemoryStudentRepo());
  // Add a student.
  const { data: student } = service.addStudent({ name: 'Aina' });
  // A level that does not exist: refused.
  assert.equal(service.updateStudent(student.id, { difficultyLevel: 'expert' }).status, 400);
  // Activities given as text instead of a list: refused.
  assert.equal(service.updateStudent(student.id, { assignedActivities: 'numeracy-counting' }).status, 400);
  // An empty activity id: refused.
  assert.equal(service.updateStudent(student.id, { assignedActivities: [''] }).status, 400);
  // Student details given as a list instead of an object: refused.
  assert.equal(service.addStudent([]).status, 400);
});

test('when an activity catalogue is plugged in, unknown activities are rejected', () => {
  // Stand-in for Member 3's activity registry: the service only needs exists(id).
  const activities = { exists: (id) => ['numeracy-counting', 'literacy-letters'].includes(id) };
  // A service with the catalogue plugged in.
  const service = createStudentsService(createMemoryStudentRepo(), dashboardConfig, { activities });
  // A known activity is accepted.
  const { data: student } = service.addStudent({ name: 'Aina', assignedActivities: ['literacy-letters'] });
  assert.deepEqual(student.assignedActivities, ['literacy-letters']);
  // An unknown activity is refused...
  const res = service.updateStudent(student.id, { assignedActivities: ['literacy-letters', 'made-up'] });
  assert.equal(res.status, 400);
  // ...and the error names it.
  assert.match(res.error, /made-up/);
});

test('adding a difficulty level only needs a change in the config', () => {
  // A level name that is never in the real config, so this test works whatever the config holds.
  const newLevel = 'test-only-level';
  // Copy the config and add the level.
  const extended = JSON.parse(JSON.stringify(dashboardConfig));
  extended.difficultyLevels.push(newLevel);
  // A service with the normal config refuses it.
  const normal = createStudentsService(createMemoryStudentRepo());
  const { data: first } = normal.addStudent({ name: 'Aina' });
  assert.equal(normal.updateStudent(first.id, { difficultyLevel: newLevel }).status, 400);
  // The same service code, with the new config.
  const service = createStudentsService(createMemoryStudentRepo(), extended);
  // Add a student.
  const { data: student } = service.addStudent({ name: 'Aina' });
  // The new level is accepted.
  assert.equal(service.updateStudent(student.id, { difficultyLevel: newLevel }).ok, true);
});

test('adding a sensory option only needs a change in the config', () => {
  // A theme name that is never in the real config, so this test works whatever the config holds.
  const newTheme = 'test-only-theme';
  // Copy the config and add the theme.
  const extended = JSON.parse(JSON.stringify(dashboardConfig));
  extended.sensorySettings.colourTheme.options.push(newTheme);
  // With the normal config, the theme is refused.
  assert.equal(validateSensory({ colourTheme: newTheme }).length, 1);
  // With the new config, the same code accepts it.
  assert.deepEqual(validateSensory({ colourTheme: newTheme }, extended), []);
});

test('the child view turns the teacher choices into the child page and activity formats', () => {
  // A store with one student set to "medium", calm colours and large text.
  const repo = createMemoryStudentRepo([{ id: 's1', name: 'Aina', difficultyLevel: 'medium', assignedActivities: ['numeracy-counting'],
    sensory: { soundOn: false, volume: 0.4, animations: 'reduced', fontSize: 'large', colourTheme: 'calm' } }]);
  // The service on that store.
  const service = createStudentsService(repo);
  // The child's view of their own profile.
  const view = service.getChildView('s1').data;
  // "medium" is level 2 for Member 3's activities.
  assert.equal(view.level, 2);
  // Their assigned activities are passed on.
  assert.deepEqual(view.assignedActivities, ['numeracy-counting']);
  // The sensory settings use the child page's own names and values (Member 2's "ppdk_sensory").
  assert.deepEqual(view.sensory, { sound: false, volume: '0.4', textSize: '24px', contrast: false, calm: true });
  // No student linked to the account: not found.
  assert.equal(service.getChildView(null).status, 404);
});

test('activity levels and text sizes come from the config, so a new level needs no code change', () => {
  // An unknown level starts at 1.
  assert.equal(activityLevel('unknown'), 1);
  // A config with a fourth difficulty level and a top activity level of 3.
  const extended = { ...dashboardConfig, difficultyLevels: [...dashboardConfig.difficultyLevels, 'expert'],
    childInterface: { ...dashboardConfig.childInterface, maxActivityLevel: 3 } };
  // "expert" would be level 4, but is capped at the activities' highest level.
  assert.equal(activityLevel('expert', extended), 3);
  // High contrast turns on the child page's contrast mode.
  assert.equal(toChildSensory({ colourTheme: 'high-contrast', fontSize: 'normal' }).contrast, true);
  // Turning animations off turns on calm mode.
  assert.equal(toChildSensory({ colourTheme: 'default', animations: 'none' }).calm, true);
});
