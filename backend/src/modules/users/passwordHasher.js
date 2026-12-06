// Turns passwords into hashes so the real password is never stored.
// PLACEHOLDER until Member 1 (Login & Security) provides the team's hashing code.
// The users module receives the hasher as a parameter, so Member 1's version can replace
// this file without changing usersService.js. Login (Member 1) can use verifyPassword.

// Node's built-in crypto library (nothing to install).
const crypto = require('node:crypto');

// How long the hash is, in bytes.
const KEY_LENGTH = 64;

// Makes a hash from a password. The result looks like "scrypt$<salt>$<hash>".
function hashPassword(password) {
  // A random salt makes two users with the same password get different hashes.
  const salt = crypto.randomBytes(16).toString('hex');
  // scrypt is a slow hash on purpose, so guessing passwords takes attackers a long time.
  const hash = crypto.scryptSync(password, salt, KEY_LENGTH).toString('hex');
  // Store the method name, the salt and the hash together, separated by $.
  return `scrypt$${salt}$${hash}`;
}

// Checks whether a password matches a stored hash. Returns true or false.
function verifyPassword(password, stored) {
  // Split the stored text back into its three parts.
  const [method, salt, hash] = String(stored).split('$');
  // If the stored text is not in the expected format, the password cannot match.
  if (method !== 'scrypt' || !salt || !hash) return false;
  // Hash the password that was typed, using the same salt.
  const attempt = crypto.scryptSync(String(password), salt, KEY_LENGTH);
  // Turn the stored hash back into bytes so the two can be compared.
  const expected = Buffer.from(hash, 'hex');
  // Compare in constant time, so attackers cannot learn anything from how long the check takes.
  return attempt.length === expected.length && crypto.timingSafeEqual(attempt, expected);
}

// Make both functions available to other files.
module.exports = { hashPassword, verifyPassword };
