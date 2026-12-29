// The bridge between the Teacher Dashboard (Member 4) and the child's own pages (Members 2 and 3).
// When a logged-in child opens their page, this file asks the server for what the teacher chose:
//   - the sensory settings, copied into the child interface's own "ppdk_sensory" settings, and
//   - the difficulty level and student id, added to the activity links (&level=2&student=stu-aina).
// If there is no login, no network or no profile, nothing changes and the child page works as before.

// Every request goes through the one apiClient (it adds the login token).
import { api } from './apiClient.js';

// Where the child interface (Member 2) keeps its settings on this device.
const CHILD_KEY = 'ppdk_sensory';
// Where this file remembers the teacher's settings it last copied, to notice when the teacher changes them.
const TEACHER_KEY = 'ppdk_sensory_teacher';

// Reads a saved JSON value from this device, or null if there is none (or storage is blocked).
function readSaved(key) {
  // Storage can be switched off in some browsers, so be careful.
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}

// Saves a JSON value on this device (does nothing if storage is blocked).
function save(key, value) {
  // Storage can be switched off in some browsers, so be careful.
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage unavailable */ }
}

// Copies the teacher's sensory settings into the child's settings, but only when the teacher has
// changed them since the last copy. So if the child moves the volume slider themselves, their choice
// stays until the teacher changes something again. The child's language choice is always kept.
export function applyTeacherSensory(teacherSensory) {
  // Nothing to copy.
  if (!teacherSensory) return false;
  // The teacher's settings as text, to compare with the last copy.
  const text = JSON.stringify(teacherSensory);
  // Same as last time: leave the child's own changes alone.
  if (JSON.stringify(readSaved(TEACHER_KEY)) === text) return false;
  // Start from the child's current settings (keeps their language).
  const current = readSaved(CHILD_KEY) || {};
  // Put the teacher's settings on top and save them where the child interface reads them.
  save(CHILD_KEY, { ...current, ...teacherSensory });
  // Remember this copy of the teacher's settings.
  save(TEACHER_KEY, teacherSensory);
  // Tell the caller something changed.
  return true;
}

// The child's profile from the server, or null (not logged in as a child, offline...).
export let profile = null;

const token = localStorage.getItem('ppdk_token');
if (token) {
  try {
    profile = await api('GET', '/me');
    // Keep a copy for offline use, tied to this login so another account never gets it.
    save('ppdk_profile', { token, profile });
  } catch {
    const saved = readSaved('ppdk_profile');
    profile = saved && saved.token === token ? saved.profile : null;
  }
}

// Copy the teacher's sensory settings before the child page reads its settings.
if (profile) applyTeacherSensory(profile.sensory);

// The extra part for an activity link: the teacher's level and the child's id, in the
// format Member 3's activity page reads (&level=1-5&student=id). Empty when there is no profile.
export function activityQuery() {
  // No profile: the activity page uses its own defaults.
  if (!profile) return '';
  // e.g. "&level=2&student=stu-aina".
  return `&level=${encodeURIComponent(profile.level)}&student=${encodeURIComponent(profile.studentId)}`;
}

// The activities the teacher assigned to this child (empty when there is no profile).
export const assignedActivities = () => (profile ? profile.assignedActivities : []);
