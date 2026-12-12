// Performance measurement: time from the child's touch to the next screen frame, after feedback is shown.
const samples = [];
const listeners = new Set();

// Call this right AFTER you show the visual and audio feedback. Pass the pointer event.
export function measureFeedback(event) {
  // event.timeStamp is the moment of the touch, so input delay is included in the measurement.
  const start = event && event.timeStamp > 0 ? event.timeStamp : performance.now();
  requestAnimationFrame(() => {
    const ms = performance.now() - start;
    samples.push(ms);
    listeners.forEach((fn) => fn(ms));
  });
}

export function onSample(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function getStats() {
  if (!samples.length) return null;
  const sorted = [...samples].sort((a, b) => a - b);
  const n = sorted.length;
  return {
    count: n,
    average: sorted.reduce((a, b) => a + b, 0) / n,
    p95: sorted[Math.min(n - 1, Math.ceil(0.95 * n) - 1)], // 95% of taps were faster than this
    max: sorted[n - 1],
    under100: sorted.filter((x) => x < 100).length,
  };
}

export const getSamples = () => [...samples];
export const resetStats = () => { samples.length = 0; };