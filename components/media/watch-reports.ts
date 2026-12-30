export type WatchReport = { versionId: string; from: number; to: number };

/** Waits between tries when a report can't be saved; after these it waits for a reason to try again. */
const WAITS = [1000, 3000, 8000, 20000, 45000];

/**
 * Sends watching in order and keeps anything that couldn't be saved. The last
 * report of a video has nothing after it, so a failed one is tried again here.
 */
export function createWatchReports({ send, onUnsaved, wait = (run, ms) => { setTimeout(run, ms); } }: {
  send: (report: WatchReport) => Promise<void>;
  onUnsaved: (unsaved: boolean) => void;
  wait?: (run: () => void, ms: number) => void;
}) {
  const queue: WatchReport[] = [];
  let sending = false;
  let failures = 0;
  let turn = 0;

  async function drain() {
    if (sending) return;
    sending = true;
    turn += 1;
    try {
      while (queue.length) { await send({ ...queue[0] }); queue.shift(); failures = 0; }
      onUnsaved(false);
    } catch {
      failures += 1;
      // One missed try is common and mends itself; say so only if it lasts.
      if (failures > 1) onUnsaved(true);
      const delay = WAITS[failures - 1]; const mine = turn;
      if (delay !== undefined) wait(() => { if (mine === turn) void drain(); }, delay);
    } finally { sending = false; }
  }

  function add(report: WatchReport) {
    const previous = queue.at(-1);
    const inFlight = sending && queue.length === 1;
    // The moment of pressing play stays its own report: it starts the clock.
    if (previous && !inFlight && previous.versionId === report.versionId && previous.to === report.from && previous.to > previous.from) previous.to = report.to;
    else queue.push(report);
    void drain();
  }
  function retry() { failures = 0; void drain(); }
  return { add, retry };
}
