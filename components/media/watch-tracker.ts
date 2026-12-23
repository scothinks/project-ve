/**
 * Turns a player's clock into the stretches that were actually played. A jump
 * forward or back starts a new stretch, so skipping never counts as watching.
 */
export function createWatchTracker(report: (from: number, to: number) => void, everySeconds = 10) {
  let start: number | null = null;
  let last = 0;
  function send(end: number) {
    if (start === null) return;
    const from = Math.floor(start);
    if (end > from) { report(from, end); start = end; }
  }
  function tick(time: number) {
    if (start !== null && (time < last || time - last > 2)) stop();
    if (start === null) start = time;
    last = time;
    if (time - start >= everySeconds) send(Math.floor(time));
  }
  /** Sends what is known so far, and keeps counting. */
  function flush() { send(Math.floor(last)); }
  function stop() { flush(); start = null; }
  function end(time: number) { if (start !== null && time - last <= 2) send(Math.ceil(time)); start = null; }
  return { tick, flush, stop, end };
}
