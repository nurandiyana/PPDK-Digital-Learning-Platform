// Evidence for Maintainability: the account rules are tested without Express or a database,
// and the password hasher and student store are passed in, so Member 1's hasher or a real
// database can replace them without changing usersService.js.

// Node's built-in test runner.
const test = require('node:test');
// Node's built-in assertions (checks that fail the test if wrong).
const assert = require('node:assert/strict');
// The code being tested.
const { createUsersService, validateUser } = require('../backend/src/modules/users/usersService');
// The placeholder hasher, to check that stored hashes really match the passwords.
const { verifyPassword } = require('../backend/src/modules/users/passwordHasher');
// In-memory stores used instead of a database.
const { createMemoryUserRepo } = require('../backend/src/repositories/memoryUserRepo');
const { createMemoryStudentRepo } = require('../backend/src/repositories/memoryStudentRepo');
// The dashboard settings.
const dashboardConfig = require('../backend/src/config/dashboardConfig');

// Makes a fresh service with one student profile (s1) and empty user store for each test.
function setup() {
  // The user store, kept so tests can look inside it.
  const userRepo = createMemoryUserRepo();
  // One student profile that child accounts can link to.
  const studentRepo = createMemoryStudentRepo([{ id: 's1', name: 'Aina' }]);
  // The service under test.
  const service = createUsersService(userRepo, dashboardConfig, { studentRepo });
  // Give both back to the test.
  return { service, userRepo };
}

// Valid details for a teacher account, reused by several tests.
const teacher = { name: 'Cikgu Siti', username: 'Siti', password: 'secret-pass', role: 'teacher' };

test('admin can add a teacher; the password is stored only as a hash and never sent back', () => {
  // Fresh service.
  const { service, userRepo } = setup();
  // Add the teacher.
  const res = service.addUser(teacher);
  // It worked.
  assert.equal(res.ok, true);
  // The username is stored in lowercase.
  assert.equal(res.data.username, 'siti');
  // New accounts are active.
  assert.equal(res.data.active, true);
  // The response contains no password and no hash.
  assert.equal(res.data.password, undefined);
  assert.equal(res.data.passwordHash, undefined);
  // Inside the store, the hash is not the plain password...
  const stored = userRepo.get(res.data.id);
  assert.notEqual(stored.passwordHash, 'secret-pass');
  // ...but it does match the password when checked.
  assert.equal(verifyPassword('secret-pass', stored.passwordHash), true);
  assert.equal(verifyPassword('wrong-pass', stored.passwordHash), false);
});

test('usernames must be unique, ignoring capital letters', () => {
  // Fresh service.
  const { service } = setup();
  // First account works.
  service.addUser(teacher);
  // Same username in capitals is refused with 409 (conflict).
  assert.equal(service.addUser({ ...teacher, username: 'SITI' }).status, 409);
});

test('invalid details are rejected with every problem listed', () => {
  // Bad name, username, password and role all at once.
  const errors = validateUser({ name: '', username: 'a', password: 'short', role: 'parent' });
  // All four problems are reported.
  assert.equal(errors.length, 4);
  // A list instead of an object is refused.
  assert.deepEqual(validateUser([]), ['user details must be an object']);
});

test('a child account must be linked to one existing student', () => {
  // Fresh service.
  const { service } = setup();
  // Child details without the student link.
  const child = { name: 'Aina', username: 'aina', password: 'secret-pass', role: 'child' };
  // No studentId: refused.
  assert.equal(service.addUser(child).status, 400);
  // A studentId that does not exist: refused.
  assert.equal(service.addUser({ ...child, studentId: 'nobody' }).status, 400);
  // The real student: accepted.
  assert.equal(service.addUser({ ...child, studentId: 's1' }).ok, true);
  // A second account for the same student: refused with 409.
  assert.equal(service.addUser({ ...child, username: 'aina2', studentId: 's1' }).status, 409);
  // A teacher with a studentId: refused.
  assert.equal(service.addUser({ ...teacher, studentId: 's1' }).status, 400);
});

test('admin can change role, deactivate and reset a password, but not the username', () => {
  // Fresh service.
  const { service, userRepo } = setup();
  // Two admins, so one can be changed safely.
  service.addUser({ ...teacher, username: 'boss', role: 'admin' });
  const { data: user } = service.addUser({ ...teacher, role: 'admin' });
  // Change the second admin to a teacher and deactivate the account.
  const res = service.updateUser(user.id, { role: 'teacher', active: false });
  // Both changes were saved.
  assert.equal(res.data.role, 'teacher');
  assert.equal(res.data.active, false);
  // Reset the password.
  service.updateUser(user.id, { password: 'new-secret-pass' });
  // The new password works and the old one does not.
  assert.equal(verifyPassword('new-secret-pass', userRepo.get(user.id).passwordHash), true);
  assert.equal(verifyPassword('secret-pass', userRepo.get(user.id).passwordHash), false);
  // Changing the username is refused.
  assert.equal(service.updateUser(user.id, { username: 'other' }).status, 400);
  // An unknown id gives 404.
  assert.equal(service.updateUser('nobody', { name: 'X' }).status, 404);
});

test('the last active admin cannot be demoted or deactivated', () => {
  // Fresh service.
  const { service } = setup();
  // Only one admin.
  const { data: admin } = service.addUser({ ...teacher, role: 'admin' });
  // Making them a teacher is refused.
  assert.equal(service.updateUser(admin.id, { role: 'teacher' }).status, 409);
  // Deactivating them is refused.
  assert.equal(service.updateUser(admin.id, { active: false }).status, 409);
  // After adding a second admin, the first can be deactivated.
  service.addUser({ ...teacher, username: 'boss', role: 'admin' });
  assert.equal(service.updateUser(admin.id, { active: false }).ok, true);
});

test('list can be filtered by role and never shows password hashes', () => {
  // Fresh service.
  const { service } = setup();
  // One teacher and one admin.
  service.addUser(teacher);
  service.addUser({ ...teacher, name: 'Encik Ali', username: 'ali', role: 'admin' });
  // Only teachers.
  const res = service.listUsers({ role: 'teacher' });
  assert.deepEqual(res.data.map((u) => u.username), ['siti']);
  // No hash anywhere in the list.
  assert.ok(service.listUsers().data.every((u) => u.passwordHash === undefined));
  // An unknown role filter is refused.
  assert.equal(service.listUsers({ role: 'parent' }).status, 400);
});

test("Member 1's hasher can be plugged in without changing the service", () => {
  // A stand-in hasher, like the one Member 1 will provide.
  const fakeHasher = { hashPassword: (p) => `member1:${p.length}` };
  // The same service code, with the other hasher passed in.
  const userRepo = createMemoryUserRepo();
  const service = createUsersService(userRepo, dashboardConfig, { hasher: fakeHasher });
  // Add an account.
  const { data } = service.addUser(teacher);
  // The stored hash came from the plugged-in hasher.
  assert.equal(userRepo.get(data.id).passwordHash, 'member1:11');
});

test('adding a new role only needs a change in the config', () => {
  // Copy the config and add one role.
  const extended = { ...dashboardConfig, users: { ...dashboardConfig.users, roles: [...dashboardConfig.users.roles, 'therapist'] } };
  // The same service code, with the new config.
  const service = createUsersService(createMemoryUserRepo(), extended);
  // The new role is accepted.
  assert.equal(service.addUser({ ...teacher, role: 'therapist' }).ok, true);
});

test('My profile: a user can change their own name and avatar, but nothing else', () => {
  // Fresh service with one teacher.
  const { service } = setup();
  // Add the teacher and keep their id.
  const { id } = service.addUser(teacher).data;
  // Change the name and pick an avatar.
  const res = service.updateOwnProfile(id, { name: '  Cikgu Siti Aminah ', avatar: { icon: 'owl', colour: 'sky' } });
  // It worked.
  assert.equal(res.ok, true);
  // The name was saved without the extra spaces.
  assert.equal(res.data.name, 'Cikgu Siti Aminah');
  // The avatar was saved.
  assert.deepEqual(res.data.avatar, { icon: 'owl', colour: 'sky' });
  // The password hash is never sent back.
  assert.equal(res.data.passwordHash, undefined);
  // Trying to change the role here is refused, so nobody can make themselves an admin.
  const promote = service.updateOwnProfile(id, { name: 'Siti', role: 'admin' });
  // Refused with 400, naming the field.
  assert.equal(promote.ok, false);
  assert.equal(promote.status, 400);
  assert.match(promote.error, /role/);
  // The role did not change.
  assert.equal(service.getUser(id).data.role, 'teacher');
  // An empty name is refused, with the same rule the admin form uses.
  assert.equal(service.updateOwnProfile(id, { name: '   ' }).status, 400);
  // An unknown account is "not found".
  assert.equal(service.updateOwnProfile('nobody', { name: 'X' }).status, 404);
});

test('My profile: the avatar must be a picture and colour from the config, and new ones only need the config', () => {
  // Fresh service with one teacher.
  const { service, userRepo } = setup();
  // Add the teacher and keep their id.
  const { id } = service.addUser(teacher).data;
  // A picture that is not in the config is refused, and the error lists the allowed ones.
  const bad = service.updateOwnProfile(id, { avatar: { icon: 'dragon-test-only', colour: 'sun' } });
  assert.equal(bad.status, 400);
  assert.match(bad.error, /avatar icon must be one of/);
  // A colour that is not in the config is refused too.
  assert.equal(service.updateOwnProfile(id, { avatar: { icon: 'owl', colour: 'not-a-colour' } }).status, 400);
  // A name that only looks like a property of every object is not accepted as a picture.
  assert.equal(service.updateOwnProfile(id, { avatar: { icon: 'toString', colour: 'sun' } }).status, 400);
  // Add a test-only picture to a copy of the config: no change to the service is needed.
  const config = structuredClone(dashboardConfig);
  // The new picture.
  config.users.avatar.icons['dragon-test-only'] = '🐉';
  // A service using the changed config, on the same store.
  const changed = createUsersService(userRepo, config);
  // Now the new picture is accepted.
  assert.equal(changed.updateOwnProfile(id, { avatar: { icon: 'dragon-test-only', colour: 'sun' } }).ok, true);
});

test('My profile: changing your own password needs the current password', () => {
  // Fresh service with one teacher.
  const { service, userRepo } = setup();
  // Add the teacher and keep their id.
  const { id } = service.addUser(teacher).data;
  // The wrong current password is refused.
  const wrong = service.changeOwnPassword(id, { currentPassword: 'not-my-password', newPassword: 'brand-new-pass' });
  assert.equal(wrong.status, 400);
  assert.match(wrong.error, /current password/);
  // A new password that is too short is refused with the length rule.
  const short = service.changeOwnPassword(id, { currentPassword: teacher.password, newPassword: 'abc' });
  assert.equal(short.status, 400);
  assert.match(short.error, /password must be/);
  // The same password again is refused.
  assert.equal(service.changeOwnPassword(id, { currentPassword: teacher.password, newPassword: teacher.password }).status, 400);
  // The right current password and a good new one work.
  const res = service.changeOwnPassword(id, { currentPassword: teacher.password, newPassword: 'brand-new-pass' });
  assert.equal(res.ok, true);
  // The stored hash now matches the new password and not the old one.
  assert.equal(verifyPassword('brand-new-pass', userRepo.get(id).passwordHash), true);
  assert.equal(verifyPassword(teacher.password, userRepo.get(id).passwordHash), false);
});
