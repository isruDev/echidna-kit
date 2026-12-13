// Workspace CSV sink (spec 5.3): batched appends to <logsDir>/app_YYYY-MM.csv via the
// swap-file append. Flushes are serialized (overlapping swap-file writes to one file
// would lose rows). A failed batch goes back to the front of the queue.
import { appendBytes } from '../fs/swap-append.js';
import { getFile } from '../fs/folder-paths.js';
import { utf8 } from '../csv/bytes.js';
import { toUtcIso } from '../../contracts/time.js';
import { monthlyLogName, serializeLogEntries } from './log-format.js';

/**
 * Creates the workspace CSV sink.
 *
 * @param {import('./types.js').WorkspaceCsvSinkOptions} options - Root, folder, cap.
 * @returns {import('./types.js').WorkspaceCsvSink} The sink.
 * @example
 * const csvSink = createWorkspaceCsvSink({ root });
 * logger.addSink(csvSink);
 */
export function createWorkspaceCsvSink(options) {
  const { root, logsDir = 'logs', maxQueue = 5000, now = defaultNow } = options;
  let reportedDrops = 0;
  let queue = [];
  let droppedCount = 0;
  let chain = Promise.resolve();

  /**
   * Appends one month's entries.
   *
   * @param {string} name - Monthly file name.
   * @param {import('./types.js').LogEntry[]} entries - Entries of that month.
   * @returns {Promise<void>} Resolves when appended.
   */
  async function appendMonth(name, entries) {
    const path = `${logsDir}/${name}`;
    const file = await getFile(root, path, { create: true });
    const size = (await file.getFile()).size;
    await appendBytes(file, utf8(serializeLogEntries(entries, { withHeader: size === 0 })), { path });
  }

  /**
   * Drops the oldest entries past the cap.
   *
   * @returns {void}
   */
  function trim() {
    if (queue.length <= maxQueue) return;
    droppedCount += queue.length - maxQueue;
    queue = queue.slice(-maxQueue);
  }

  /**
   * Writes the whole queue, month by month.
   *
   * @returns {Promise<void>} Resolves when written.
   * @throws {unknown} The first write failure; unwritten entries are back in the queue.
   */
  async function flushQueued() {
    if (droppedCount > reportedDrops) {
      const missed = droppedCount - reportedDrops;
      reportedDrops = droppedCount;
      queue = [...queue, {
        tsUtc: toUtcIso(now()), level: 'warn', area: 'logger', event: 'logger.dropped',
        message: 'log entries dropped at the queue cap', correlationId: null, data: { dropped: missed },
      }];
    }
    const batch = queue;
    queue = [];
    const months = new Map();
    for (const e of batch) {
      const name = monthlyLogName(e.tsUtc);
      if (!months.has(name)) months.set(name, []);
      months.get(name).push(e);
    }
    const done = new Set();
    try {
      for (const [name, entries] of months) {
        await appendMonth(name, entries);
        done.add(name);
      }
    } catch (err) {
      const unwritten = [];
      for (const e of batch) if (!done.has(monthlyLogName(e.tsUtc))) unwritten.push(e);
      queue = [...unwritten, ...queue];
      trim();
      throw err;
    }
  }

  return {
    /**
     * Queues entries.
     *
     * @param {import('./types.js').LogEntry[]} entries - Entries.
     * @returns {void}
     */
    write(entries) {
      queue = [...queue, ...entries];
      trim();
    },
    /**
     * Flushes after any running flush.
     *
     * @returns {Promise<void>} Resolves when this flush is written.
     */
    flush() {
      const run = chain.then(flushQueued);
      chain = run.then(undefined, ignoreFailure);
      return run;
    },
    /**
     * Counts queued entries.
     *
     * @returns {number} Queue length.
     */
    pending() {
      return queue.length;
    },
    /**
     * Counts dropped entries.
     *
     * @returns {number} Dropped since creation.
     */
    dropped() {
      return droppedCount;
    },
  };
}

/**
 * Default clock.
 *
 * @returns {Date} Now.
 */
function defaultNow() {
  return new Date();
}

/**
 * Rejection callback that keeps the flush chain going (the failure reached the caller already).
 *
 * @returns {void}
 */
function ignoreFailure() {}

/**
 * Flushes the logger whenever the page becomes hidden.
 *
 * @param {EventTarget & { visibilityState: string }} doc - The document.
 * @param {{ flush: () => Promise<void> }} logger - Logger (or any flushable).
 * @returns {() => void} Removes the listener.
 * @example
 * flushOnHidden(document, logger);
 */
export function flushOnHidden(doc, logger) {
  /**
   * Handles visibilitychange.
   *
   * @returns {void}
   */
  function onVisibility() {
    if (doc.visibilityState === 'hidden') logger.flush().then(undefined, ignoreFailure);
  }
  doc.addEventListener('visibilitychange', onVisibility);
  /**
   * Removes the visibilitychange listener.
   *
   * @returns {void}
   */
  return function removeFlushOnHidden() {
    doc.removeEventListener('visibilitychange', onVisibility);
  };
}
