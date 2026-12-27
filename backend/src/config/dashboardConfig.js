// Settings for the Teacher & Admin Dashboard, kept in one place.
// To add a new difficulty level, sensory option, role and so on, change this file only:
// the validation, defaults and reports all read their rules from here.

// All the dashboard settings in one object.
const dashboardConfig = {
  // The difficulty levels a teacher can choose for a student.
  difficultyLevels: ['easy', 'medium', 'hard'],

  // Each sensory setting: its type, allowed values and default for a new student.
  // The child interface (Member 2) reads these values to adjust sound, motion and display.
  sensorySettings: {
    soundOn:     { type: 'boolean', default: true },                                                  // sound on or off
    volume:      { type: 'number', min: 0, max: 1, default: 0.6 },                                     // 0 = silent, 1 = loudest
    animations:  { type: 'choice', options: ['full', 'reduced', 'none'], default: 'reduced' },         // how much movement on screen
    fontSize:    { type: 'choice', options: ['normal', 'large', 'extra-large'], default: 'large' },    // text size
    colourTheme: { type: 'choice', options: ['default', 'calm', 'high-contrast'], default: 'calm' },   // screen colours
  },

  // Rules for student profiles.
  student: {
    nameMaxLength: 100,               // longest student name allowed
    classGroupMaxLength: 50,          // longest class group name allowed (e.g. "Morning")
    defaultDifficultyLevel: 'easy',   // level for a new student; must be one of difficultyLevels
    maxAssignedActivities: 50,        // most activities one student can be assigned
    activityIdMaxLength: 64,          // longest activity id allowed
  },

  // How the teacher's choices reach the child: the child interface (Member 2) keeps its sensory
  // settings in its own format, and the activities (Member 3) take a level number from 1 to 5.
  childInterface: {
    // A difficulty level becomes its place in difficultyLevels (easy = 1, medium = 2, hard = 3),
    // never more than the highest level the activities accept.
    maxActivityLevel: 5,
    // The child interface's text sizes for each fontSize option.
    textSize: { normal: '20px', large: '24px', 'extra-large': '28px' },
    // Colour themes that turn on the child interface's high-contrast look.
    contrastThemes: ['high-contrast'],
    // Colour themes and animation choices that turn on the child interface's calm mode.
    calmThemes: ['calm'],
    calmAnimations: ['none'],
  },

  // Settings for the Progress Tracker.
  progress: {
    recentResultsLimit: 10,   // how many of the latest results the progress page shows
    // The rewards (badges) Member 3's activities give, with the name the teacher sees.
    // A new badge only needs a line here to get a friendly name (unknown ones are still counted).
    rewardNames: {
      'perfect-star': '⭐ Perfect star',      // finished with every answer right first time
      'never-give-up': '💪 Never give up',    // finished after trying again
    },
  },

  // Settings for the Report Generator.
  reports: {
    // Report dates such as "2026-12-01" mean that day in the centre's local time.
    utcOffsetMinutes: 480,    // Malaysia, UTC+8 (8 hours x 60 minutes)
  },

  // User accounts managed by the admin (Admin Interface).
  users: {
    roles: ['child', 'teacher', 'admin'],     // the roles agreed in the shared rules (Member 1 checks them at login)
    nameMaxLength: 100,                       // longest full name allowed
    usernamePattern: /^[a-z0-9._-]{3,30}$/,   // 3-30 lowercase letters, digits, dot, underscore or hyphen
    passwordMinLength: 8,                     // shortest password allowed
    passwordMaxLength: 128,                   // longest password allowed (stops huge inputs slowing the hashing)
    // The avatars a teacher or admin can pick in "My profile": a picture (or the first letter of
    // their name) on a background colour. Adding a picture or colour only needs a line here.
    avatar: {
      icons: { letter: '', owl: '🦉', cat: '🐱', turtle: '🐢', fish: '🐠', butterfly: '🦋', star: '⭐', flower: '🌼', rocket: '🚀', books: '📚' },
      colours: { sun: '#ffd166', sky: '#a5d8ff', mint: '#b2f2bb', violet: '#d0bfff', peach: '#ffc9b5', teal: '#99e9f2' },
      default: { icon: 'letter', colour: 'sun' },   // used until the user picks their own
    },
  },

  // Learning content managed by the admin (Admin Interface: "Manage Activity Content").
  content: {
    // The activity categories from the Assignment 1 report (same names as Member 3's activity folders).
    categories: ['literacy', 'numeracy', 'cognitive', 'communication', 'daily-living', 'social'],
    // The kinds of content. Images and audio point to a file; templates hold activity settings as JSON.
    // SVG is left out on purpose: an SVG file can contain scripts.
    types: {
      image:    { needsFile: true, extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp'] },   // pictures
      audio:    { needsFile: true, extensions: ['mp3', 'wav', 'ogg', 'm4a'] },            // sounds and spoken instructions
      template: { needsFile: false },                                                      // activity settings (JSON)
    },
    // Which status changes are allowed: a status -> the statuses it can change to.
    statusChanges: {
      draft:     ['published', 'retired'],   // a draft can be published, or retired without ever being used
      published: ['retired'],                // published content can be retired (taken out of use)
      retired:   ['published'],              // retired content can be published again
    },
    titleMaxLength: 100,          // longest title allowed
    descriptionMaxLength: 500,    // longest description allowed
    urlMaxLength: 500,            // longest file link allowed
    templateMaxChars: 20000,      // biggest template allowed, measured as JSON text
  },
};

// Make the settings available to other files.
module.exports = dashboardConfig;
