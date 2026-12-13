// Console sink (spec 5.3: dev only; the app decides when to add it).

/**
 * Creates a console sink.
 *
 * @param {import('./types.js').ConsoleSinkOptions} [options] - Target console.
 * @returns {import('./types.js').LogSink} The sink.
 * @example
 * if (import.meta.env.DEV) logger.addSink(createConsoleSink());
 */
export function createConsoleSink(options = {}) {
  const out = options.console ?? globalThis.console;
  return {
    /**
     * Prints entries.
     *
     * @param {import('./types.js').LogEntry[]} entries - Entries.
     * @returns {void}
     */
    write(entries) {
      for (const e of entries) out[e.level](`[${e.area}] ${e.event}: ${e.message}`, e.data);
    },
    /**
     * Nothing to flush.
     *
     * @returns {Promise<void>} Resolved.
     */
    async flush() {},
  };
}
