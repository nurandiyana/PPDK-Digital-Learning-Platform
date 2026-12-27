// The list of learning activities, for the teacher's "Activities & levels" page.
// It does not keep its own list: it uses Member 3's activity loader, which asks the server which
// activity files exist and loads them. So when Member 3 adds a new activity file, it appears as a
// new tick-box for the teacher with no change here (Maintainability: one source of truth).

// Member 3's two core scripts: the activity registry, and the loader that fills it.
const CORE_SCRIPTS = ['/src/activities/core/activity-base.js', '/src/activities/core/activity-loader.js'];

// Loads one classic (non-module) script once, and waits until it has run.
function loadScript(src) {
  // Already on the page: nothing to do.
  if (document.querySelector(`script[src="${src}"]`)) return Promise.resolve();
  // Add a <script> tag and wait for it to load (or fail).
  return new Promise((resolve, reject) => {
    // The new script tag.
    const script = document.createElement('script');
    // Where it comes from.
    script.src = src;
    // Run the scripts in the order they were added.
    script.async = false;
    // Loaded: carry on.
    script.onload = resolve;
    // Failed: report which file.
    script.onerror = () => reject(new Error(`could not load ${src}`));
    // Put it on the page, which starts loading it.
    document.head.append(script);
  });
}

// The activities, once loaded (shared by every page that asks).
let loading = null;

// Gives back the activities: [{ id, title, category, icon, description, levels }], sorted by Member 3.
// If they cannot be loaded (e.g. offline), it gives back an empty list, so the page still works.
export function loadActivities() {
  // Load them only once.
  if (!loading) {
    // Load the core scripts in order, then ask Member 3's loader for every activity.
    loading = CORE_SCRIPTS.reduce((chain, src) => chain.then(() => loadScript(src)), Promise.resolve())
      .then(() => window.PPDKLoader.loadAll())
      // Anything failed: an empty list (the page shows the assigned ids instead).
      .catch((error) => { console.warn('Activities could not be loaded:', error.message); return []; });
  }
  // Give back the (possibly still loading) list.
  return loading;
}
