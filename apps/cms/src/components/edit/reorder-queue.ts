/**
 * Saves a new order without losing fast clicks: one save at a time, only the newest order is sent next. `onDone` gets
 * the last order that was saved (null if none) and whether the run ended in a failure.
 */
export function reorderQueue(save: (ids: string[]) => Promise<unknown>, onDone: (saved: string[] | null, failed: boolean) => void) {
  let next: string[] | null = null;
  let running = false;
  const run = async () => {
    running = true;
    let saved: string[] | null = null;
    let failed = false;
    while (next) {
      const order: string[] = next;
      next = null;
      try { await save(order); saved = order; }
      catch { next = null; failed = true; }
    }
    running = false;
    onDone(saved, failed);
  };
  return { push(ids: string[]) { next = ids; if (!running) void run(); }, busy: () => running };
}
