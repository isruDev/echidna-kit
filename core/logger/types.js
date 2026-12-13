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

export {};
