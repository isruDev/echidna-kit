// IndexedDB ring sink (spec 5.3): persistent last-N log for eDNALite / eDNALabel.
// Raw IndexedDB, one store 'entries' with an auto-increment key.

/** Object store name. */
const STORE = 'entries';

/**
 * Wraps an IDBRequest in a promise.
 *
 * @param {IDBRequest} request - Request.
 * @returns {Promise<unknown>} Its result.
 */
function settleRequest(request) {
  return new Promise(
    /**
     * Wires the request callbacks.
     *
     * @param {(value: unknown) => void} resolve - Resolve.
     * @param {(reason: unknown) => void} reject - Reject.
     * @returns {void}
     */
    function wire(resolve, reject) {
      /**
       * Resolves with the request result.
       *
       * @returns {void}
       */
      request.onsuccess = function onSuccess() {
        resolve(request.result);
      };
      /**
       * Rejects with the request error.
       *
       * @returns {void}
       */
      request.onerror = function onError() {
        reject(request.error);
      };
    },
  );
}

/**
 * Waits for a transaction to complete.
 *
 * @param {IDBTransaction} tx - Transaction.
 * @returns {Promise<void>} Resolves on complete.
 */
function settleTransaction(tx) {
  return new Promise(
    /**
     * Wires the transaction callbacks.
     *
     * @param {(value: void) => void} resolve - Resolve.
     * @param {(reason: unknown) => void} reject - Reject.
     * @returns {void}
     */
    function wire(resolve, reject) {
      /**
       * Resolves when the transaction commits.
       *
       * @returns {void}
       */
      tx.oncomplete = function onComplete() {
        resolve();
      };
      /**
       * Rejects with the transaction error.
       *
       * @returns {void}
       */
      tx.onerror = function onError() {
        reject(tx.error);
      };
      /**
       * Rejects when the transaction aborts.
       *
       * @returns {void}
       */
      tx.onabort = function onAbort() {
        reject(tx.error);
      };
    },
  );
}

/**
 * Creates the IndexedDB ring sink.
 *
 * @param {import('./types.js').IndexedDbRingOptions} options - Database name, capacity, factory.
 * @returns {import('./types.js').IndexedDbRingSink} The sink.
 * @example
 * logger.addSink(createIndexedDbRingSink({ dbName: 'ednalite-log' }));
 */
export function createIndexedDbRingSink(options) {
  const { dbName, capacity = 500, indexedDB: factory = globalThis.indexedDB } = options;
  let queue = [];
  let dbPromise = null;
  let droppedCount = 0;

  /**
   * Clears a cached open that failed so the next call retries.
   *
   * @returns {void}
   */
  function forgetFailedOpen() {
    dbPromise = null;
  }

  /**
   * Drops the oldest queued entries past the capacity.
   *
   * @returns {void}
   */
  function trim() {
    if (queue.length <= capacity) return;
    droppedCount += queue.length - capacity;
    queue = queue.slice(-capacity);
  }

  /**
   * Opens the database once.
   *
   * @returns {Promise<IDBDatabase>} The connection.
   */
  function open() {
    if (dbPromise === null) {
      const request = factory.open(dbName, 1);
      /**
       * Creates the object store on first open.
       *
       * @returns {void}
       */
      request.onupgradeneeded = function onUpgrade() {
        request.result.createObjectStore(STORE, { autoIncrement: true });
      };
      const opening = settleRequest(request);
      dbPromise = opening;
      opening.then(undefined, forgetFailedOpen);
    }
    return dbPromise;
  }

  /**
   * Stores the queue and trims the store.
   *
   * @returns {Promise<void>} Resolves when committed.
   * @throws {unknown} The failure; the batch is back in the queue.
   */
  async function flush() {
    if (queue.length === 0) return;
    const batch = queue;
    queue = [];
    try {
      const db = await open();
      const tx = db.transaction(STORE, 'readwrite');
      const store = tx.objectStore(STORE);
      for (const e of batch) store.add(e);
      const keys = await settleRequest(store.getAllKeys());
      const excess = keys.length - capacity;
      if (excess > 0) store.delete(IDBKeyRange.upperBound(keys[excess - 1]));
      await settleTransaction(tx);
    } catch (err) {
      queue = [...batch, ...queue];
      trim();
      throw err;
    }
  }

  /**
   * Reads stored entries.
   *
   * @returns {Promise<import('./types.js').LogEntry[]>} Oldest first.
   */
  async function read() {
    const db = await open();
    return settleRequest(db.transaction(STORE, 'readonly').objectStore(STORE).getAll());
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
     * Counts dropped entries.
     *
     * @returns {number} Dropped at the queue cap since creation.
     */
    dropped() {
      return droppedCount;
    },
    flush,
    read,
    /**
     * Closes the connection.
     *
     * @returns {void}
     */
    close() {
      if (dbPromise !== null) dbPromise.then(closeDb);
      dbPromise = null;
    },
  };
}

/**
 * Closes a database connection.
 *
 * @param {IDBDatabase} db - Connection.
 * @returns {void}
 */
function closeDb(db) {
  db.close();
}
