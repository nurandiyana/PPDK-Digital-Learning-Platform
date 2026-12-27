// Sample data for demonstrating the Teacher & Admin Dashboard (DEMO ONLY - not real children).
// Result times are worked out from "now", so the reports always show recent activity.
// Passwords are not stored here (team rule: never commit passwords); the demo server
// makes a random password for each account when it starts and prints it in the terminal.

// The reward rules (Member 3), so sample points match what the server would give.
const reward = require('../../backend/src/modules/reward/reward');

// The category of each of Member 3's activities (as written in each activity file).
const CATEGORY_OF = {
  'numeracy-counting': 'numeracy',                   // frontend/src/activities/numeracy/
  'literacy-letter-match': 'literacy',               // frontend/src/activities/literacy/
  'cognitive-odd-one-out': 'cognitive',              // frontend/src/activities/cognitive/
  'communication-what-to-say': 'communication',      // frontend/src/activities/communication/
  'daily-living-right-tool': 'daily-living',         // frontend/src/activities/daily-living/
  'social-sharing': 'social',                        // frontend/src/activities/social/
};

// One day in milliseconds (24 hours x 60 minutes x 60 seconds x 1000).
const DAY_MS = 24 * 60 * 60 * 1000;

// Builds a fresh copy of the sample data. `now` lets tests choose the current time.
function createDashboardSeed(now = Date.now()) {
  // Gives the time `days` days ago, at `hour` o'clock (UTC hour 1 = 9am in Malaysia).
  const daysAgo = (days, hour = 1) => {
    // Start from midnight UTC of today.
    const today = new Date(now);
    today.setUTCHours(0, 0, 0, 0);
    // Go back the number of days and add the hour.
    return new Date(today.getTime() - days * DAY_MS + hour * 60 * 60 * 1000).toISOString();
  };

  // Default sensory settings, written out so the seed does not depend on other files.
  const calm = { soundOn: true, volume: 0.6, animations: 'reduced', fontSize: 'large', colourTheme: 'calm' };

  // Four sample students in two class groups. The activity ids are Member 3's real activities.
  const students = [
    { id: 'stu-aina', name: 'Aina', classGroup: 'Morning', difficultyLevel: 'easy',
      assignedActivities: ['numeracy-counting', 'literacy-letter-match', 'cognitive-odd-one-out'], sensory: { ...calm }, createdAt: now },
    { id: 'stu-danial', name: 'Danial', classGroup: 'Morning', difficultyLevel: 'medium',
      assignedActivities: ['numeracy-counting', 'communication-what-to-say'], sensory: { ...calm, soundOn: false, animations: 'none' }, createdAt: now },
    { id: 'stu-mei', name: 'Mei Ling', classGroup: 'Afternoon', difficultyLevel: 'easy',
      assignedActivities: ['literacy-letter-match', 'daily-living-right-tool'], sensory: { ...calm, fontSize: 'extra-large', colourTheme: 'high-contrast' }, createdAt: now },
    { id: 'stu-arjun', name: 'Arjun', classGroup: 'Afternoon', difficultyLevel: 'easy',
      assignedActivities: ['social-sharing'], sensory: { ...calm }, createdAt: now },
  ];

  // A counter so every result gets a different id.
  let n = 0;
  // One finished round in Member 3's format (what POST /api/learning/results stores).
  // Points come from Member 3's reward rules, exactly as the server would work them out.
  const round = (studentId, activityId, level, totalQuestions, solved, firstTryCorrect, attempts, days, hour) => {
    // When the round finished, on the device.
    const finishedAt = daysAgo(days, hour);
    // Points and badges from the shared reward rules.
    const { points, badges } = reward.calculate({ totalQuestions, solved, firstTryCorrect, level });
    // The stored result.
    return {
      clientResultId: `seed-${++n}`, studentId, activityId,           // ids
      category: CATEGORY_OF[activityId],                              // e.g. 'numeracy'
      level, totalQuestions, solved, firstTryCorrect, attempts,        // how the round went
      completed: solved === totalQuestions, points, badges,            // the outcome
      durationMs: 60000, startedAt: finishedAt, finishedAt, receivedAt: finishedAt, // the times
    };
  };
  // One result saved on a tablet while offline and sent later by the Sync Manager (Member 5's format).
  const synced = (studentId, activityId, correct, attempts, points, days, hour) => ({
    id: `sync-${++n}`, studentId, activityId, correct, attempts, points, // the result
    timestamp: daysAgo(days, hour), synced: true, receivedAt: new Date(daysAgo(days, hour)).getTime() + 3600000, // sent an hour later
  });

  // Sample results over the last two weeks (Arjun has none yet, to show "not started").
  // round(student, activity, level, questions, solved, first-try right, taps, days ago, hour)
  const results = [
    round('stu-aina', 'numeracy-counting', 1, 5, 4, 2, 9, 12),
    round('stu-aina', 'numeracy-counting', 1, 5, 5, 4, 6, 10),
    round('stu-aina', 'literacy-letter-match', 1, 5, 5, 5, 5, 6),
    synced('stu-aina', 'numeracy-counting', true, 1, 10, 3),
    round('stu-aina', 'literacy-letter-match', 1, 5, 5, 3, 7, 1),
    round('stu-danial', 'numeracy-counting', 2, 5, 3, 1, 11, 9),
    synced('stu-danial', 'numeracy-counting', false, 2, 0, 5),
    round('stu-danial', 'numeracy-counting', 2, 5, 5, 4, 6, 2),
    round('stu-danial', 'communication-what-to-say', 2, 5, 5, 5, 5, 1, 3),
    round('stu-mei', 'literacy-letter-match', 1, 5, 5, 5, 5, 8, 6),
    round('stu-mei', 'daily-living-right-tool', 1, 5, 2, 1, 10, 4, 6),
    round('stu-mei', 'daily-living-right-tool', 1, 5, 5, 4, 6, 0, 6),
  ];

  // A time in milliseconds, `days` days ago (accounts and content store times this way).
  const msAgo = (days, hour) => Date.parse(daysAgo(days, hour));

  // Sample accounts: one admin, two teachers and one child linked to Aina. No passwords here.
  const users = [
    { id: 'usr-admin', name: 'Puan Rohani', username: 'admin', role: 'admin', studentId: null, active: true, createdAt: msAgo(30) },
    { id: 'usr-siti', name: 'Cikgu Siti', username: 'siti', role: 'teacher', studentId: null, active: true, createdAt: msAgo(28) },
    { id: 'usr-ahmad', name: 'Cikgu Ahmad', username: 'ahmad', role: 'teacher', studentId: null, active: false, createdAt: msAgo(25) },
    { id: 'usr-aina', name: 'Aina', username: 'aina', role: 'child', studentId: 'stu-aina', active: true, createdAt: msAgo(20) },
  ];

  // Sample learning content in different states (the files themselves are not included).
  const content = [
    { id: 'cnt-apple', title: 'Red apple', type: 'image', category: 'numeracy', description: 'Picture used in counting activities',
      url: '/media/apple.png', data: null, status: 'published', createdAt: msAgo(15, 2), updatedAt: msAgo(15, 2) },
    { id: 'cnt-hello', title: 'Say hello', type: 'audio', category: 'communication', description: 'Spoken greeting',
      url: '/media/hello.mp3', data: null, status: 'published', createdAt: msAgo(13, 2), updatedAt: msAgo(13, 2) },
    { id: 'cnt-count', title: 'Count the apples', type: 'template', category: 'numeracy', description: 'Count 1-5 apples',
      url: null, data: { question: 'How many apples?', image: 'cnt-apple', min: 1, max: 5 }, status: 'draft', createdAt: msAgo(2, 2), updatedAt: msAgo(2, 2) },
    { id: 'cnt-old', title: 'Old alphabet song', type: 'audio', category: 'literacy', description: 'Replaced by a newer recording',
      url: '/media/abc-old.mp3', data: null, status: 'retired', createdAt: msAgo(7, 2), updatedAt: msAgo(7, 2) },
  ];

  // Give back all four lists.
  return { students, results, users, content };
}

// Make the function available to other files.
module.exports = { createDashboardSeed };
