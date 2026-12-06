// Settings for the Teacher & Admin Dashboard, kept in one place.
// To add a new difficulty level or sensory option, change this file only:
// validation, defaults and the dashboard forms all read from it.

const dashboardConfig = {
  difficultyLevels: ['easy', 'medium', 'hard'],

  // Each sensory setting: its type, allowed values and default for a new student.
  // The child interface (Member 2) reads these values to adjust sound, motion and display.
  sensorySettings: {
    soundOn:     { type: 'boolean', default: true },
    volume:      { type: 'number', min: 0, max: 1, default: 0.6 },
    animations:  { type: 'choice', options: ['full', 'reduced', 'none'], default: 'reduced' },
    fontSize:    { type: 'choice', options: ['normal', 'large', 'extra-large'], default: 'large' },
    colourTheme: { type: 'choice', options: ['default', 'calm', 'high-contrast'], default: 'calm' },
  },

  student: {
    nameMaxLength: 100,
    classGroupMaxLength: 50,
    defaultDifficultyLevel: 'easy',   // must be one of difficultyLevels
    maxAssignedActivities: 50,
    activityIdMaxLength: 64,
  },

  progress: {
    recentResultsLimit: 10,   // how many of the latest results the progress page shows
  },

  reports: {
    // Report dates such as "2026-12-01" mean that day in the centre's local time.
    utcOffsetMinutes: 480,    // Malaysia, UTC+8
  },

  // User accounts managed by the admin (Admin Interface).
  users: {
    roles: ['child', 'teacher', 'admin'],     // the roles agreed in the shared rules (Member 1 checks them at login)
    nameMaxLength: 100,                       // longest full name allowed
    usernamePattern: /^[a-z0-9._-]{3,30}$/,   // 3-30 lowercase letters, digits, dot, underscore or hyphen
    passwordMinLength: 8,                     // shortest password allowed
    passwordMaxLength: 128,                   // longest password allowed (stops huge inputs slowing the hashing)
  },
};

module.exports = dashboardConfig;