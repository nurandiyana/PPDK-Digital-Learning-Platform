// In-memory store for user accounts, used until the team chooses a database.
// A real database repository only needs the same four functions: list, get, findByUsername, save.
// Member 1 (Login) can use findByUsername to look up the account when someone logs in.

// Creates a new user store, optionally filled with some starting users.
function createMemoryUserRepo(initialUsers = []) {
  // A Map keeps each user under its id, so finding a user by id is fast.
  const store = new Map(initialUsers.map((u) => [u.id, u]));
  // Return the four functions the rest of the code is allowed to use.
  return {
    // Gives back every user as a list.
    list: () => Array.from(store.values()),
    // Gives back one user by id, or null if there is no such user.
    get: (id) => store.get(id) || null,
    // Gives back the user with this username, or null. Usernames are compared in lowercase.
    findByUsername: (username) => Array.from(store.values()).find((u) => u.username === String(username).toLowerCase()) || null,
    // Adds a new user or replaces an existing one with the same id, then gives it back.
    save: (user) => { store.set(user.id, user); return user; },
  };
}

// Make the function available to other files.
module.exports = { createMemoryUserRepo };
