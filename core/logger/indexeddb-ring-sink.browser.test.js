import { describe, it, expect, afterEach } from 'vitest';
import { createIndexedDbRingSink } from './indexeddb-ring-sink.js';

/** Database name of the current test. */
let dbName = '';

/**
 * Builds n entries.
 *
 * @param {number} n - Count.
 * @param {number} [start] - First message number.
 * @returns {import('./types.js').LogEntry[]} Entries.
 */
function entries(n, start = 0) {
  const out = [];
  for (let i = start; i < start + n; i += 1) {
    out.push({ tsUtc: '2026-12-10T12:00:00Z', level: 'info', area: 'a', event: 'a.b', message: String(i), correlationId: null, data: {} });
  }
  return out;
}

/**
 * Deletes the test database.
 *
 * @returns {Promise<void>} Resolves when deleted.
 */
function deleteDb() {
  return new Promise(
    /**
     * Runs the delete request.
     *
     * @param {(value: void) => void} resolve - Resolve.
     * @returns {void}
     */
    function run(resolve) {
      const request = indexedDB.deleteDatabase(dbName);
      request.onsuccess = resolve;
      request.onerror = resolve;
      request.onblocked = resolve;
    },
  );
}

afterEach(async () => {
  await deleteDb();
});

describe('IndexedDB ring sink', () => {
  it('keeps the newest entries across reopen', async () => {
    dbName = `kit-log-${crypto.randomUUID()}`;
    const sink = createIndexedDbRingSink({ dbName, capacity: 5 });
    sink.write(entries(4));
    await sink.flush();
    sink.write(entries(3, 4));
    await sink.flush();
    expect((await sink.read()).map(messageOf)).toEqual(['2', '3', '4', '5', '6']);
    sink.close();
    const reopened = createIndexedDbRingSink({ dbName, capacity: 5 });
    expect((await reopened.read()).map(messageOf)).toEqual(['2', '3', '4', '5', '6']);
    reopened.close();
  });
});

/**
 * Map callback: reads an entry's message.
 *
 * @param {import('./types.js').LogEntry} e - Entry.
 * @returns {string} Message.
 */
function messageOf(e) {
  return e.message;
}
