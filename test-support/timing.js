// Test helper: wait for queued promise callbacks and one timer tick.

/**
 * Resolves after pending microtasks and one macrotask have run.
 *
 * @returns {Promise<void>} Resolves on the next timer tick.
 * @example
 * bus.emit('backup.started', payload);
 * await settle(); // async handler rejections have been reported
 */
export function settle() {
  return new Promise(
    /**
     * Schedules the resolve on the next timer tick.
     *
     * @param {(value?: unknown) => void} resolve - Promise resolver.
     * @returns {void}
     */
    function waitTick(resolve) {
      setTimeout(resolve, 0);
    },
  );
}
