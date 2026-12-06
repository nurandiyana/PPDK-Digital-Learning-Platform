// In-memory store for learning content, used until the team chooses a database.
// A real database repository only needs the same three functions: list, get, save.
// Content = { id, title, type, category, description, url, data, status, createdAt, updatedAt }

// Creates a new content store, optionally filled with some starting items.
function createMemoryContentRepo(initialItems = []) {
  // A Map keeps each item under its id, so finding an item by id is fast.
  const store = new Map(initialItems.map((c) => [c.id, c]));
  // Return the three functions the rest of the code is allowed to use.
  return {
    // Gives back every item as a list.
    list: () => Array.from(store.values()),
    // Gives back one item by id, or null if there is no such item.
    get: (id) => store.get(id) || null,
    // Adds a new item or replaces an existing one with the same id, then gives it back.
    save: (item) => { store.set(item.id, item); return item; },
  };
}

// Make the function available to other files.
module.exports = { createMemoryContentRepo };
