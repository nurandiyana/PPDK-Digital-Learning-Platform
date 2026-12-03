// Call this once when the app starts, so the browser installs the service worker.
export async function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return null;
  try {
    return await navigator.serviceWorker.register('/sw.js');
  } catch (error) {
    console.warn('Service worker could not be registered:', error);
    return null;
  }
}