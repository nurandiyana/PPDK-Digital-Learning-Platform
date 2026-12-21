// Business rules for user accounts (Admin Interface: "Manage User Accounts" and "assign roles").
// No Express and no database code here: the service only talks to what it is given
// (the user store, the student store and the password hasher), so each can be swapped.

// Node's built-in crypto library, used to make unique ids.
const crypto = require('node:crypto');
// The dashboard settings (roles, username rules, password length...).
const defaultConfig = require('../../config/dashboardConfig');
// The placeholder password hasher, used unless Member 1's hasher is passed in.
const defaultHasher = require('./passwordHasher');

// Every service function returns { ok: true, data } when it worked...
const ok = (data) => ({ ok: true, data });
// ...or { ok: false, status, error } when it did not (status is the HTTP status code to send).
const fail = (status, error) => ({ ok: false, status, error });

// Removes the password hash before a user is sent out, so it never leaves the server.
function publicUser(user) {
  // Take passwordHash out and keep every other field in `rest`.
  const { passwordHash, ...rest } = user;
  // Send back only the safe fields.
  return rest;
}

// Checks the fields an admin typed. `partial` = true is for updates, where fields can be left out.
// Returns a list of error messages; an empty list means everything is valid.
function validateUser(input, config = defaultConfig, partial = false) {
  // The details must be a plain object such as { name: 'Aina', ... }.
  if (!input || typeof input !== 'object' || Array.isArray(input)) return ['user details must be an object'];
  // Collect every problem, so the admin sees them all at once.
  const errors = [];
  // Read the rules from the config, so changing a rule only needs a change there.
  const { roles, nameMaxLength, usernamePattern, passwordMinLength, passwordMaxLength } = config.users;

  // Name: required when adding, optional when updating.
  if (!partial || input.name !== undefined) {
    // It must be text, not empty, and not too long.
    if (typeof input.name !== 'string' || input.name.trim().length === 0 || input.name.length > nameMaxLength) {
      // Explain the rule in the error.
      errors.push(`name is required (at most ${nameMaxLength} characters)`);
    }
  }
  // Username: only checked when adding. It cannot be changed later, because people log in with it.
  if (!partial) {
    // It must be text that matches the allowed pattern (checked in lowercase).
    if (typeof input.username !== 'string' || !usernamePattern.test(input.username.toLowerCase())) {
      // Explain the rule in the error.
      errors.push('username must be 3-30 characters: letters, numbers, dot, underscore or hyphen');
    }
  }
  // Password: required when adding, optional when updating (sent only to reset it).
  if (!partial || input.password !== undefined) {
    // It must be text with a length inside the allowed range.
    if (typeof input.password !== 'string' || input.password.length < passwordMinLength || input.password.length > passwordMaxLength) {
      // Explain the rule in the error.
      errors.push(`password must be ${passwordMinLength}-${passwordMaxLength} characters`);
    }
  }
  // Role: required when adding, optional when updating.
  if (!partial || input.role !== undefined) {
    // It must be one of the roles listed in the config.
    if (!roles.includes(input.role)) errors.push(`role must be one of: ${roles.join(', ')}`);
  }
  // Active: optional, but if given it must be true or false.
  if (input.active !== undefined && typeof input.active !== 'boolean') errors.push('active must be true or false');
  // studentId: optional here (the role rules below decide if it is needed), but must be text or null.
  if (input.studentId !== undefined && input.studentId !== null && typeof input.studentId !== 'string') {
    // Explain the rule in the error.
    errors.push('studentId must be text');
  }
  // Give back the list of problems (empty if none).
  return errors;
}

// Checks an avatar choice such as { icon: 'owl', colour: 'sky' } against the config.
// Returns a list of error messages; an empty list means it is valid.
function validateAvatar(avatar, config = defaultConfig) {
  // The pictures and colours that can be chosen.
  const { icons, colours } = config.users.avatar;
  // It must be a plain object.
  if (!avatar || typeof avatar !== 'object' || Array.isArray(avatar)) return ['avatar must be an object with an icon and a colour'];
  // Collect every problem.
  const errors = [];
  // The picture must be one from the config (Object.hasOwn so names like "toString" do not count).
  if (typeof avatar.icon !== 'string' || !Object.hasOwn(icons, avatar.icon)) errors.push(`avatar icon must be one of: ${Object.keys(icons).join(', ')}`);
  // The colour must be one from the config.
  if (typeof avatar.colour !== 'string' || !Object.hasOwn(colours, avatar.colour)) errors.push(`avatar colour must be one of: ${Object.keys(colours).join(', ')}`);
  // Give back the list of problems (empty if none).
  return errors;
}

// Creates the users service.
// userRepo    = { list(), get(id), findByUsername(username), save(user) }
// studentRepo = { get(id) } (optional) -> used to check that a child account points to a real student.
// options.hasher = { hashPassword(password), verifyPassword(password, hash) } -> Member 1's hasher can be passed in here.
function createUsersService(userRepo, config = defaultConfig, { studentRepo, hasher = defaultHasher } = {}) {

  // Counts active admins other than the given user. Used so the last admin cannot be removed.
  function otherActiveAdmins(userId) {
    // Keep only users who are admins, are active, and are not this user, then count them.
    return userRepo.list().filter((u) => u.role === 'admin' && u.active && u.id !== userId).length;
  }

  // Checks the role and student link together. Returns { status, error } if wrong, or null if fine.
  // A child account must be linked to one student profile; staff accounts must not be.
  function checkStudentLink(role, studentId, userId) {
    // Child accounts need a student, so the child interface knows whose activities and settings to load.
    if (role === 'child') {
      // No student given: not allowed for a child.
      if (!studentId) return { status: 400, error: 'a child account needs a studentId' };
      // If a student store was given, the student must really exist.
      if (studentRepo && !studentRepo.get(studentId)) return { status: 400, error: 'student not found' };
      // Look for another account already linked to the same student.
      const taken = userRepo.list().find((u) => u.studentId === studentId && u.id !== userId);
      // One account per student, so a child's progress is never split between two logins.
      if (taken) return { status: 409, error: 'this student already has an account' };
      // All good for a child account.
      return null;
    }
    // Teachers and admins are not students, so they must not have a studentId.
    if (studentId) return { status: 400, error: 'only child accounts can have a studentId' };
    // All good for a staff account.
    return null;
  }

  // The functions the routes can call.
  return {
    // Lists users, optionally only one role (e.g. only teachers).
    listUsers({ role } = {}) {
      // If a role filter was given, it must be a known role.
      if (role !== undefined && !config.users.roles.includes(role)) {
        // Unknown role: reject the request.
        return fail(400, `role must be one of: ${config.users.roles.join(', ')}`);
      }
      // Keep the users that match the filter (or everyone if there is no filter).
      const users = userRepo.list().filter((u) => role === undefined || u.role === role);
      // Sort by name so the admin's list is easy to read, and remove password hashes.
      return ok(users.sort((a, b) => a.name.localeCompare(b.name)).map(publicUser));
    },

    // Gets one user by id.
    getUser(id) {
      // Look the user up in the store.
      const user = userRepo.get(id);
      // Send the user without the password hash, or "not found".
      return user ? ok(publicUser(user)) : fail(404, 'user not found');
    },

    // Adds a new user account.
    addUser(input) {
      // Check every field first.
      const errors = validateUser(input, config);
      // Any problem: reject with all the messages joined together.
      if (errors.length) return fail(400, errors.join('; '));
      // Usernames are stored in lowercase, so "Aina" and "aina" count as the same person.
      const username = input.username.toLowerCase();
      // Two accounts cannot share a username, because people log in with it.
      if (userRepo.findByUsername(username)) return fail(409, 'username is already taken');
      // A missing studentId is stored as null.
      const studentId = input.studentId || null;
      // Check the role and student link rules.
      const linkProblem = checkStudentLink(input.role, studentId, null);
      // Any problem with the link: reject.
      if (linkProblem) return fail(linkProblem.status, linkProblem.error);
      // Build the new account.
      const user = {
        id: crypto.randomUUID(),                          // a unique id
        name: input.name.trim(),                          // the name without spaces at the ends
        username,                                         // the lowercase username
        passwordHash: hasher.hashPassword(input.password), // only the hash is stored, never the password
        role: input.role,                                 // child, teacher or admin
        studentId,                                        // the linked student (child accounts only)
        active: true,                                     // new accounts can log in straight away
        createdAt: Date.now(),                            // when the account was made
      };
      // Save it and send it back without the password hash.
      return ok(publicUser(userRepo.save(user)));
    },

    // Changes an existing account: name, role, active, password or student link.
    updateUser(id, input) {
      // Find the account first.
      const user = userRepo.get(id);
      // No such account: "not found".
      if (!user) return fail(404, 'user not found');
      // Check the fields that were sent.
      const errors = validateUser(input, config, true);
      // Any problem: reject with all the messages.
      if (errors.length) return fail(400, errors.join('; '));
      // The username cannot be changed, because people log in with it.
      if (input.username !== undefined && String(input.username).toLowerCase() !== user.username) {
        // Reject the change.
        return fail(400, 'username cannot be changed');
      }
      // Work out what the role, active state and student link will be after the change.
      const role = input.role ?? user.role;
      // Keep the current value when a field was not sent.
      const active = input.active ?? user.active;
      // Moving to a staff role removes the student link unless a new one was sent.
      const studentId = input.studentId !== undefined ? input.studentId : role === 'child' ? user.studentId : null;
      // Would this change leave the system with no active admin?
      const losesAdmin = user.role === 'admin' && user.active && (role !== 'admin' || !active);
      // Never allow that, or nobody could manage accounts any more.
      if (losesAdmin && otherActiveAdmins(user.id) === 0) return fail(409, 'cannot remove the last active admin');
      // Check the role and student link rules for the new values.
      const linkProblem = checkStudentLink(role, studentId, user.id);
      // Any problem with the link: reject.
      if (linkProblem) return fail(linkProblem.status, linkProblem.error);
      // Build the updated account from the old one plus the changes.
      const updated = { ...user, role, active, studentId: studentId || null };
      // Change the name only if a new one was sent.
      if (input.name !== undefined) updated.name = input.name.trim();
      // Reset the password only if a new one was sent (stored as a hash).
      if (input.password !== undefined) updated.passwordHash = hasher.hashPassword(input.password);
      // Save it and send it back without the password hash.
      return ok(publicUser(userRepo.save(updated)));
    },

    // "My profile": a logged-in user changes their OWN name and avatar.
    // Only these two fields are allowed here; role, active and username stay with the admin.
    updateOwnProfile(userId, input) {
      // Find the logged-in user's account.
      const user = userRepo.get(userId);
      // No such account, or it was turned off: "not found".
      if (!user || !user.active) return fail(404, 'user not found');
      // The details must be a plain object.
      if (!input || typeof input !== 'object' || Array.isArray(input)) return fail(400, 'profile details must be an object');
      // Any field other than name and avatar is refused, so nobody can make themselves an admin here.
      const others = Object.keys(input).filter((key) => key !== 'name' && key !== 'avatar');
      // Explain which fields were not allowed.
      if (others.length) return fail(400, `only name and avatar can be changed in My profile (not: ${others.join(', ')})`);
      // Collect every problem.
      const errors = [];
      // Check the name with the same rule the admin's form uses.
      if (input.name !== undefined) errors.push(...validateUser({ name: input.name }, config, true));
      // Check the avatar against the config.
      if (input.avatar !== undefined) errors.push(...validateAvatar(input.avatar, config));
      // Any problem: reject with all the messages.
      if (errors.length) return fail(400, errors.join('; '));
      // Copy the account to change it.
      const updated = { ...user };
      // The new name, without spaces at the ends.
      if (input.name !== undefined) updated.name = input.name.trim();
      // The new avatar (only the two known fields are kept).
      if (input.avatar !== undefined) updated.avatar = { icon: input.avatar.icon, colour: input.avatar.colour };
      // Save it and send it back without the password hash.
      return ok(publicUser(userRepo.save(updated)));
    },

    // "My profile": a logged-in user changes their OWN password.
    // The current password is needed, so someone using an unlocked computer cannot change it.
    changeOwnPassword(userId, input) {
      // Find the logged-in user's account.
      const user = userRepo.get(userId);
      // No such account, or it was turned off: "not found".
      if (!user || !user.active) return fail(404, 'user not found');
      // Read the two passwords that were sent.
      const { currentPassword, newPassword } = input || {};
      // The current password must be right (checked with the hasher, never compared as plain text).
      if (typeof currentPassword !== 'string' || !hasher.verifyPassword(currentPassword, user.passwordHash)) {
        // Wrong or missing: refuse.
        return fail(400, 'current password is not correct');
      }
      // The new password must be text.
      if (typeof newPassword !== 'string') return fail(400, 'newPassword is required');
      // It must follow the same length rule as every other password.
      const errors = validateUser({ password: newPassword }, config, true);
      // Too short or too long: refuse with the rule.
      if (errors.length) return fail(400, errors.join('; '));
      // Changing to the same password does nothing useful, so say so.
      if (newPassword === currentPassword) return fail(400, 'the new password must be different from the current one');
      // Save the new password as a hash.
      userRepo.save({ ...user, passwordHash: hasher.hashPassword(newPassword) });
      // Say it worked (the hash is never sent back).
      return ok({ passwordChanged: true });
    },
  };
}

// Make the service and the helpers available to other files and tests.
module.exports = { createUsersService, validateUser, validateAvatar, publicUser };
