// Sample data for demonstrating the Teacher & Admin Dashboard (DEMO ONLY - not real children).
// Result times are worked out from "now", so the reports always show recent activity.
// Passwords are not stored here (team rule: never commit passwords); the demo server
// makes a random password for each account when it starts and prints it in the terminal.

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

  // Four sample students in two class groups.
  const students = [
    { id: 'stu-aina', name: 'Aina', classGroup: 'Morning', difficultyLevel: 'easy',
      assignedActivities: ['numeracy-counting', 'literacy-letters', 'cognitive-matching'], sensory: { ...calm }, createdAt: now },
    { id: 'stu-danial', name: 'Danial', classGroup: 'Morning', difficultyLevel: 'medium',
      assignedActivities: ['numeracy-counting', 'communication-greetings'], sensory: { ...calm, soundOn: false, animations: 'none' }, createdAt: now },
    { id: 'stu-mei', name: 'Mei Ling', classGroup: 'Afternoon', difficultyLevel: 'easy',
      assignedActivities: ['literacy-letters', 'daily-living-washing'], sensory: { ...calm, fontSize: 'extra-large', colourTheme: 'high-contrast' }, createdAt: now },
    { id: 'stu-arjun', name: 'Arjun', classGroup: 'Afternoon', difficultyLevel: 'easy',
      assignedActivities: ['social-sharing'], sensory: { ...calm }, createdAt: now },
  ];

  // A counter so every result gets a different id.
  let n = 0;
  // Makes one result: who, which activity, right or wrong, tries, points and how many days ago.
  const result = (studentId, activityId, correct, attempts, points, days, hour) => ({
    id: `res-${++n}`, studentId, activityId, correct, attempts, points, timestamp: daysAgo(days, hour),
  });

  // Sample results over the last two weeks (Arjun has none yet, to show "not started").
  const results = [
    result('stu-aina', 'numeracy-counting', false, 2, 0, 12),
    result('stu-aina', 'numeracy-counting', true, 1, 10, 10),
    result('stu-aina', 'literacy-letters', true, 1, 10, 6),
    result('stu-aina', 'numeracy-counting', true, 1, 10, 3),
    result('stu-aina', 'literacy-letters', true, 2, 5, 1),
    result('stu-danial', 'numeracy-counting', false, 3, 0, 9),
    result('stu-danial', 'numeracy-counting', false, 2, 0, 5),
    result('stu-danial', 'numeracy-counting', true, 1, 10, 2),
    result('stu-danial', 'communication-greetings', true, 1, 15, 1, 3),
    result('stu-mei', 'literacy-letters', true, 1, 10, 8, 6),
    result('stu-mei', 'daily-living-washing', false, 2, 0, 4, 6),
    result('stu-mei', 'daily-living-washing', true, 1, 15, 0, 6),
  ];

  // Sample accounts: one admin, two teachers and one child linked to Aina. No passwords here.
  const users = [
    { id: 'usr-admin', name: 'Puan Rohani', username: 'admin', role: 'admin', studentId: null, active: true, createdAt: now },
    { id: 'usr-siti', name: 'Cikgu Siti', username: 'siti', role: 'teacher', studentId: null, active: true, createdAt: now },
    { id: 'usr-ahmad', name: 'Cikgu Ahmad', username: 'ahmad', role: 'teacher', studentId: null, active: false, createdAt: now },
    { id: 'usr-aina', name: 'Aina', username: 'aina', role: 'child', studentId: 'stu-aina', active: true, createdAt: now },
  ];

  // Sample learning content in different states (the files themselves are not included).
  const content = [
    { id: 'cnt-apple', title: 'Red apple', type: 'image', category: 'numeracy', description: 'Picture used in counting activities',
      url: '/media/apple.png', data: null, status: 'published', createdAt: now, updatedAt: now },
    { id: 'cnt-hello', title: 'Say hello', type: 'audio', category: 'communication', description: 'Spoken greeting',
      url: '/media/hello.mp3', data: null, status: 'published', createdAt: now, updatedAt: now },
    { id: 'cnt-count', title: 'Count the apples', type: 'template', category: 'numeracy', description: 'Count 1-5 apples',
      url: null, data: { question: 'How many apples?', image: 'cnt-apple', min: 1, max: 5 }, status: 'draft', createdAt: now, updatedAt: now },
    { id: 'cnt-old', title: 'Old alphabet song', type: 'audio', category: 'literacy', description: 'Replaced by a newer recording',
      url: '/media/abc-old.mp3', data: null, status: 'retired', createdAt: now, updatedAt: now },
  ];

  // Give back all four lists.
  return { students, results, users, content };
}

// Make the function available to other files.
module.exports = { createDashboardSeed };
