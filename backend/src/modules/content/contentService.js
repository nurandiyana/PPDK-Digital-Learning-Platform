// Business rules for the Content Manager (Admin Interface: "Manage Activity Content").
// Admins add images, audio and activity templates, then publish or retire them.
// Only published content is meant for the child interface and for offline caching.
// No Express and no database code here: the service only talks to the repository it is given.

// Node's built-in crypto library, used to make unique ids.
const crypto = require('node:crypto');
// The dashboard settings (content types, categories, allowed status changes, limits...).
const defaultConfig = require('../../config/dashboardConfig');

// Every service function returns { ok: true, data } when it worked...
const ok = (data) => ({ ok: true, data });
// ...or { ok: false, status, error } when it did not (status is the HTTP status code to send).
const fail = (status, error) => ({ ok: false, status, error });

// Checks a link to an image or audio file. Returns an error message, or null if the link is fine.
// Allowed: a path on our own site such as /media/apple.png, or an https:// link.
// Not allowed: javascript:, data:, plain http:// and other kinds of links.
function checkFileUrl(url, typeRule, config = defaultConfig) {
  // It must be text and not too long.
  if (typeof url !== 'string' || url.length === 0 || url.length > config.content.urlMaxLength) {
    // Explain the rule in the error.
    return `url is required (at most ${config.content.urlMaxLength} characters)`;
  }
  // The path part of the link, used to find the file extension.
  let path;
  // A link to another site: only secure https:// links are allowed.
  if (url.startsWith('https://')) {
    // Try to read it as a web address.
    try {
      // new URL() splits the link into parts; pathname is the "/folder/file.png" part.
      path = new URL(url).pathname;
    } catch {
      // It could not be read, so it is not a real link.
      return 'url is not a valid link';
    }
  // A path on our own site: starts with one "/" (two would mean another site), no spaces or backslashes.
  } else if (/^\/(?!\/)[^\s\\]*$/.test(url)) {
    // Drop anything after ? or # to keep only the path.
    path = url.split(/[?#]/)[0];
  // Anything else is refused.
  } else {
    // Explain what is allowed.
    return 'url must be a site path like /media/apple.png or an https:// link';
  }
  // The file extension, e.g. "png" from "/media/apple.png" (lowercase so PNG and png match).
  const extension = path.includes('.') ? path.split('.').pop().toLowerCase() : '';
  // It must be one of the extensions allowed for this type in the config.
  if (!typeRule.extensions.includes(extension)) return `url must end in one of: ${typeRule.extensions.join(', ')}`;
  // All good.
  return null;
}

// Checks the fields an admin typed. `existing` is the item being changed (null when adding).
// Returns a list of error messages; an empty list means everything is valid.
function validateContent(input, config = defaultConfig, existing = null) {
  // The details must be a plain object such as { title: 'Apple', ... }.
  if (!input || typeof input !== 'object' || Array.isArray(input)) return ['content details must be an object'];
  // Collect every problem, so the admin sees them all at once.
  const errors = [];
  // Read the rules from the config, so changing a rule only needs a change there.
  const { types, categories, titleMaxLength, descriptionMaxLength, templateMaxChars } = config.content;
  // true when adding a new item, false when changing one.
  const adding = existing === null;

  // Type: required when adding. It cannot change later, because images, audio and templates need different fields.
  if (adding && !Object.hasOwn(types, input.type)) errors.push(`type must be one of: ${Object.keys(types).join(', ')}`);
  // When changing, a different type is refused.
  if (!adding && input.type !== undefined && input.type !== existing.type) errors.push('type cannot be changed');
  // The type the rest of the checks use (the existing one when changing).
  const type = adding ? input.type : existing.type;
  // The rule for that type from the config (undefined if the type is unknown).
  const typeRule = Object.hasOwn(types, type) ? types[type] : undefined;

  // Title: required when adding, optional when changing.
  if (adding || input.title !== undefined) {
    // It must be text, not empty, and not too long.
    if (typeof input.title !== 'string' || input.title.trim().length === 0 || input.title.length > titleMaxLength) {
      // Explain the rule in the error.
      errors.push(`title is required (at most ${titleMaxLength} characters)`);
    }
  }
  // Category: required when adding, optional when changing; must be one of the categories in the config.
  if ((adding || input.category !== undefined) && !categories.includes(input.category)) {
    // List the allowed categories in the error.
    errors.push(`category must be one of: ${categories.join(', ')}`);
  }
  // Description: optional, but must be text and not too long.
  if (input.description !== undefined && (typeof input.description !== 'string' || input.description.length > descriptionMaxLength)) {
    // Explain the rule in the error.
    errors.push(`description must be text (at most ${descriptionMaxLength} characters)`);
  }
  // The status is changed only through its own route, so the allowed steps are always followed.
  if (input.status !== undefined) errors.push('status is changed with PUT /:id/status');

  // The remaining checks depend on the type, so stop here if the type is unknown.
  if (!typeRule) return errors;

  // Images and audio: they need a file link and must not have template data.
  if (typeRule.needsFile) {
    // A link is required when adding, and checked whenever one is sent.
    if (adding || input.url !== undefined) {
      // Check the link against the allowed extensions for this type.
      const urlError = checkFileUrl(input.url, typeRule, config);
      // Add the problem if there is one.
      if (urlError) errors.push(urlError);
    }
    // Template data does not belong on an image or audio item.
    if (input.data !== undefined) errors.push(`${type} content cannot have template data`);
  // Templates: they need JSON data and must not have a file link.
  } else {
    // Data is required when adding, and checked whenever it is sent.
    if (adding || input.data !== undefined) {
      // It must be a JSON object such as { "question": "...", "choices": [...] }.
      if (!input.data || typeof input.data !== 'object' || Array.isArray(input.data)) {
        // Explain the rule in the error.
        errors.push('data must be an object with the template settings');
      // It must not be too big (measured as JSON text).
      } else if (JSON.stringify(input.data).length > templateMaxChars) {
        // Explain the rule in the error.
        errors.push(`data is too big (at most ${templateMaxChars} characters as JSON)`);
      }
    }
    // A file link does not belong on a template.
    if (input.url !== undefined) errors.push('template content cannot have a url');
  }
  // Give back the list of problems (empty if none).
  return errors;
}

// Creates the content service.
// repo = { list(), get(id), save(item) }
function createContentService(repo, config = defaultConfig) {
  // A shorter name for the content rules in the config.
  const rules = config.content;
  // The statuses that exist are the keys of statusChanges (draft, published, retired).
  const statuses = Object.keys(rules.statusChanges);

  // The functions the routes can call.
  return {
    // Lists content, optionally filtered by type, category and status (e.g. only published images).
    listContent({ type, category, status } = {}) {
      // Each filter, the values it may have, and its name for error messages.
      const filters = [['type', type, Object.keys(rules.types)], ['category', category, rules.categories], ['status', status, statuses]];
      // Check each filter that was given.
      for (const [name, value, allowed] of filters) {
        // Given but not one of the allowed values: reject.
        if (value !== undefined && !allowed.includes(value)) return fail(400, `${name} must be one of: ${allowed.join(', ')}`);
      }
      // Keep the items that match every filter that was given.
      const items = repo.list().filter((c) =>
        // A filter that was not given matches everything.
        (type === undefined || c.type === type) && (category === undefined || c.category === category) && (status === undefined || c.status === status));
      // Sort by title so the list is easy to read.
      return ok(items.sort((a, b) => a.title.localeCompare(b.title)));
    },

    // Gets one item by id.
    getContent(id) {
      // Look the item up in the store.
      const item = repo.get(id);
      // Send the item, or "not found".
      return item ? ok(item) : fail(404, 'content not found');
    },

    // Adds a new item. New content always starts as a draft, so nothing reaches children before it is checked.
    addContent(input) {
      // Check every field first.
      const errors = validateContent(input, config);
      // Any problem: reject with all the messages joined together.
      if (errors.length) return fail(400, errors.join('; '));
      // The time now, used for both created and updated.
      const now = Date.now();
      // true for images and audio, false for templates.
      const needsFile = rules.types[input.type].needsFile;
      // Build the new item.
      const item = {
        id: crypto.randomUUID(),                        // a unique id
        title: input.title.trim(),                      // the title without spaces at the ends
        type: input.type,                               // image, audio or template
        category: input.category,                       // literacy, numeracy...
        description: input.description || '',          // the description, or empty
        url: needsFile ? input.url : null,              // the file link (images and audio only)
        data: needsFile ? null : input.data,            // the template settings (templates only)
        status: 'draft',                                // new content starts as a draft
        createdAt: now,                                 // when it was added
        updatedAt: now,                                 // when it was last changed
      };
      // Save it and send it back.
      return ok(repo.save(item));
    },

    // Changes an item's title, category, description, link or template data. Only the fields sent are changed.
    updateContent(id, input) {
      // Find the item first.
      const item = repo.get(id);
      // No such item: "not found".
      if (!item) return fail(404, 'content not found');
      // Check the fields that were sent, using the item's type.
      const errors = validateContent(input, config, item);
      // Any problem: reject with all the messages.
      if (errors.length) return fail(400, errors.join('; '));
      // Copy the item and mark when it was changed.
      const updated = { ...item, updatedAt: Date.now() };
      // Change the title if a new one was sent.
      if (input.title !== undefined) updated.title = input.title.trim();
      // Change the category if a new one was sent.
      if (input.category !== undefined) updated.category = input.category;
      // Change the description if a new one was sent.
      if (input.description !== undefined) updated.description = input.description;
      // Change the file link if a new one was sent (images and audio).
      if (input.url !== undefined) updated.url = input.url;
      // Change the template data if new data was sent (templates).
      if (input.data !== undefined) updated.data = input.data;
      // Save it and send it back.
      return ok(repo.save(updated));
    },

    // Publishes or retires an item, following the allowed steps in the config.
    setStatus(id, newStatus) {
      // Find the item first.
      const item = repo.get(id);
      // No such item: "not found".
      if (!item) return fail(404, 'content not found');
      // The new status must be one that exists.
      if (!statuses.includes(newStatus)) return fail(400, `status must be one of: ${statuses.join(', ')}`);
      // The statuses this item may move to from where it is now.
      const allowed = rules.statusChanges[item.status] || [];
      // Not an allowed step (e.g. retired -> draft): refused with 409 (conflict with its current state).
      if (!allowed.includes(newStatus)) return fail(409, `cannot change status from ${item.status} to ${newStatus}`);
      // Save the new status and when it changed, and send the item back.
      return ok(repo.save({ ...item, status: newStatus, updatedAt: Date.now() }));
    },
  };
}

// Make the service and the helpers available to other files and tests.
module.exports = { createContentService, validateContent, checkFileUrl };
