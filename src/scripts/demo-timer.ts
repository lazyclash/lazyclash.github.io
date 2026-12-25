// Keep the remaining delay across a tour pause, including mid-key and
// mid-measurement pauses. No timer runs while the player is paused.
export function schedule(ms: number, done: () => void) {
  let remaining = ms;
  let started = performance.now();
  let id = window.setTimeout(done, ms);
  function pause() {
    if (!id) return;
    window.clearTimeout(id);
    remaining = Math.max(0, remaining - (performance.now() - started));
    id = 0;
  }
  function resume() {
    if (id) return;
    started = performance.now();
    id = window.setTimeout(done, remaining);
  }
  function cancel() { window.clearTimeout(id); }
  function finish() { cancel(); done(); }
  return { pause, resume, cancel, finish };
}
