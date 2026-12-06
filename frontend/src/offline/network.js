// Network state. "Simulated offline" lets us demo and test offline mode without unplugging Wi-Fi.
let simulatedOffline = false;
const listeners = new Set();

const notify = () => listeners.forEach((fn) => fn(isOnline()));

export function isOnline() {
  return navigator.onLine && !simulatedOffline;
}

// Call fn(isOnline) whenever connectivity changes. Returns a function that stops listening.
export function onStatusChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function setSimulatedOffline(value) {
  simulatedOffline = value;
  notify();
}

// Real browser events (Wi-Fi really dropped or came back).
window.addEventListener('online', notify);
window.addEventListener('offline', notify);