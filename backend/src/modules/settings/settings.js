// Route that sends the dashboard settings to the browser.
// The teacher and admin pages build their dropdowns and forms from these settings, so adding
// a difficulty level, sensory option, role or content type in dashboardConfig.js changes the
// pages too, with no change to the HTML or JavaScript.

// Express is the web framework that matches URLs to functions.
const express = require('express');
// The dashboard settings.
const defaultConfig = require('../../config/dashboardConfig');

// Picks the settings the pages need. Nothing secret is in the config, but only what is needed is sent.
function publicSettings(config) {
  // Build a new object with just the parts the pages use.
  return {
    difficultyLevels: config.difficultyLevels,                       // for the difficulty dropdown
    sensorySettings: config.sensorySettings,                         // for the sensory settings form
    student: config.student,                                         // student field limits
    progress: { rewardNames: config.progress.rewardNames },         // the names of the rewards on the progress page
    users: {
      roles: config.users.roles,                                     // for the role dropdown
      passwordMinLength: config.users.passwordMinLength,             // shown as a hint on the form
      passwordMaxLength: config.users.passwordMaxLength,             // longest password allowed
      avatar: config.users.avatar,                                   // the avatar pictures and colours for "My profile"
    },
    content: {
      categories: config.content.categories,                         // for the category dropdown
      types: config.content.types,                                   // for the type dropdown and file hints
      statusChanges: config.content.statusChanges,                   // which Publish/Retire buttons to show
    },
  };
}

// Creates the settings router.
function createSettingsRouter(config = defaultConfig) {
  // A router is a small group of routes that is later mounted at /api/settings.
  const router = express.Router();
  // GET /api/settings: send the settings as JSON.
  router.get('/', (req, res) => res.json(publicSettings(config)));
  // Give the router back so the app can mount it.
  return router;
}

// Make the functions available to other files and tests.
module.exports = { createSettingsRouter, publicSettings };
