// Typedefs of core/logger.

/**
 * Log level.
 *
 * @typedef {'debug'|'info'|'warn'|'error'} LogLevel
 */

/**
 * One log entry (spec 5.3).
 *
 * @typedef {object} LogEntry
 * @property {string} tsUtc - UTC ISO time.
 * @property {LogLevel} level - Level.
 * @property {string} area - Area (event name prefix or module).
 * @property {string} event - Event name or short code.
 * @property {string} message - Short text; never row contents.
 * @property {string|null} correlationId - One per user action run.
 * @property {Record<string, import('../../contracts/types.js').SafeValue>} data - Safe values only.
 */

/**
 * Pluggable sink (spec 5.3 `LogSink { write(entries), flush() }`).
 *
 * @typedef {object} LogSink
 * @property {(entries: LogEntry[]) => (void|Promise<void>)} write - Takes entries; may buffer.
 * @property {() => Promise<void>} flush - Writes buffered entries.
 */

/**
 * Input of logger.log.
 *
 * @typedef {object} LogInput
 * @property {LogLevel} level - Level.
 * @property {string} area - Area.
 * @property {string} event - Event name or code.
 * @property {string} message - Short text.
 * @property {string|null} [correlationId] - Correlation id.
 * @property {Record<string, unknown>} [data] - Data; filtered through safeData.
 */

/**
 * Filter of filterLog; every given field must match.
 *
 * @typedef {object} LogFilter
 * @property {LogLevel[]} [levels] - Exact levels.
 * @property {LogLevel} [minLevel] - Lowest level kept.
 * @property {string[]} [areas] - Areas.
 * @property {string} [correlationId] - One action run.
 * @property {string} [fromUtc] - Earliest ts_utc, inclusive.
 * @property {string} [toUtc] - Latest ts_utc, inclusive.
 */

/**
 * Options of serializeLogEntries.
 *
 * @typedef {object} SerializeLogOptions
 * @property {boolean} [withHeader] - Start with the header line.
 */

/**
 * Options of createLogger.
 *
 * @typedef {object} LoggerOptions
 * @property {LogSink[]} [sinks] - Sinks; more can be added with addSink.
 * @property {() => Date} [now] - Clock; default new Date().
 * @property {LogLevel} [minLevel] - Lowest level kept; default 'info'.
 * @property {{ error: (...args: unknown[]) => void }} [console] - Where sink failures go; default globalThis.console.
 */

/**
 * The logger.
 *
 * @typedef {object} Logger
 * @property {(input: LogInput) => void} log - Logs one entry; never throws.
 * @property {() => Promise<void>} flush - Flushes every sink; never rejects.
 * @property {(sink: LogSink) => () => void} addSink - Adds a sink; returns remove.
 */

/**
 * Options of createMemoryRingSink.
 *
 * @typedef {object} MemoryRingOptions
 * @property {number} [capacity] - Entries kept; default 500.
 * @property {{ error: (...args: unknown[]) => void }} [console] - Where listener failures go; default globalThis.console.
 */

/**
 * Memory ring sink (for the UI).
 *
 * @typedef {object} MemoryRingSink
 * @property {(entries: LogEntry[]) => void} write - Adds entries, dropping the oldest past capacity.
 * @property {() => Promise<void>} flush - Resolves at once.
 * @property {() => LogEntry[]} entries - Copy, oldest first.
 * @property {() => void} clear - Empties the ring.
 * @property {(listener: () => void) => () => void} onChange - Called after each write; returns unsubscribe.
 */

/**
 * Options of createConsoleSink.
 *
 * @typedef {object} ConsoleSinkOptions
 * @property {Record<LogLevel, (...args: unknown[]) => void>} [console] - Target; default globalThis.console.
 */

/**
 * Options of createWorkspaceCsvSink.
 *
 * @typedef {object} WorkspaceCsvSinkOptions
 * @property {FileSystemDirectoryHandle} root - Workspace root.
 * @property {string} [logsDir] - Log folder path; default 'logs'.
 * @property {number} [maxQueue] - Most queued entries; default 5000.
 * @property {() => Date} [now] - Clock for the drop-report entry; default new Date().
 */

/**
 * Workspace CSV sink.
 *
 * @typedef {object} WorkspaceCsvSink
 * @property {(entries: LogEntry[]) => void} write - Queues entries.
 * @property {() => Promise<void>} flush - Appends the queue to the monthly files; rejects (batch kept) on a write failure.
 * @property {() => number} pending - Queued entries.
 * @property {() => number} dropped - Entries dropped at the cap since creation.
 */

/**
 * Options of createIndexedDbRingSink.
 *
 * @typedef {object} IndexedDbRingOptions
 * @property {string} dbName - Database name (one per app, e.g. 'ednalite-log').
 * @property {number} [capacity] - Entries kept; default 500.
 * @property {IDBFactory} [indexedDB] - Factory; default globalThis.indexedDB.
 */

/**
 * IndexedDB ring sink.
 *
 * @typedef {object} IndexedDbRingSink
 * @property {(entries: LogEntry[]) => void} write - Queues entries.
 * @property {() => Promise<void>} flush - Stores the queue in one transaction, then trims.
 * @property {() => Promise<LogEntry[]>} read - Stored entries, oldest first.
 * @property {() => number} dropped - Entries dropped at the queue cap since creation.
 * @property {() => void} close - Closes the database connection.
 */

export {};
