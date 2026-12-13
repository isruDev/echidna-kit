// Logger (spec 5.3). Entries go to every sink; a failing sink is reported to the
// console only (never the bus), so logging can never loop or break a user action.
import { safeData } from '../errors/safe-data.js';
import { toUtcIso } from '../../contracts/time.js';
import { ANY_EVENT } from '../events/bus.js';
import { levelRank } from './log-format.js';

/** Longest kept message. */
const MAX_MESSAGE = 500;

/**
 * Creates a logger.
 *
 * @param {import('./types.js').LoggerOptions} [options] - Sinks, clock, minimum level, console.
 * @returns {import('./types.js').Logger} The logger.
 * @example
 * const logger = createLogger({ sinks: [createMemoryRingSink(), csvSink] });
 */
export function createLogger(options = {}) {
  const { now = defaultNow, minLevel = 'info', console: out = globalThis.console } = options;
  let sinks = [...(options.sinks ?? [])];

  /**
   * Reports a sink failure to the console.
   *
   * @param {unknown} err - Failure.
   * @returns {void}
   */
  function report(err) {
    out.error('[echidna-kit logger] sink failed', err);
  }

  /**
   * Logs one entry.
   *
   * @param {import('./types.js').LogInput} input - Entry fields.
   * @returns {void}
   */
  function log(input) {
    if (levelRank(input.level) < levelRank(minLevel)) return;
    const entry = {
      tsUtc: toUtcIso(now()),
      level: input.level,
      area: input.area,
      event: input.event,
      message: String(input.message).slice(0, MAX_MESSAGE),
      correlationId: input.correlationId ?? null,
      data: safeData(input.data ?? {}),
    };
    for (const sink of sinks) {
      try {
        const result = sink.write([entry]);
        if (result && typeof result.then === 'function') result.then(undefined, report);
      } catch (err) {
        report(err);
      }
    }
  }

  /**
   * Flushes every sink.
   *
   * @returns {Promise<void>} Resolves when all sinks settled.
   */
  async function flush() {
    const results = await Promise.allSettled(sinks.map(flushSink));
    for (const result of results) if (result.status === 'rejected') report(result.reason);
  }

  /**
   * Adds a sink.
   *
   * @param {import('./types.js').LogSink} sink - Sink.
   * @returns {() => void} Removes the sink.
   */
  function addSink(sink) {
    sinks = [...sinks, sink];
    /**
     * Removes the sink.
     *
     * @returns {void}
     */
    return function removeSink() {
      sinks = sinks.filter(isNot.bind(null, sink));
    };
  }

  return { log, flush, addSink };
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
 * Map callback: flushes one sink.
 *
 * @param {import('./types.js').LogSink} sink - Sink.
 * @returns {Promise<void>} Its flush.
 */
function flushSink(sink) {
  return sink.flush();
}

/**
 * Filter callback bound to a value: true for every other item.
 *
 * @param {unknown} target - Value to remove.
 * @param {unknown} item - Item.
 * @returns {boolean} True when item is not target.
 */
function isNot(target, item) {
  return item !== target;
}

/**
 * Level of a bus event.
 *
 * @param {string} name - Event name.
 * @returns {import('./types.js').LogLevel} error for error.raised; warn for *.failed, *.audit_failed and ingest.anomaly; else info.
 * @example
 * busEventLevel('backup.failed'); // 'warn'
 */
export function busEventLevel(name) {
  if (name === 'error.raised') return 'error';
  if (name.endsWith('.failed') || name.endsWith('.audit_failed') || name === 'ingest.anomaly') return 'warn';
  return 'info';
}

/**
 * Builds the log data of a bus payload.
 *
 * @param {string} name - Event name.
 * @param {Record<string, unknown>} payload - Payload without correlationId.
 * @returns {Record<string, unknown>} Data for safeData (error.raised: code, source, actionId, event plus its context).
 */
function busData(name, payload) {
  if (name !== 'error.raised') return payload;
  const context = typeof payload.context === 'object' && payload.context !== null ? payload.context : {};
  return { ...context, code: payload.code, source: payload.source, actionId: payload.actionId, event: payload.event };
}

/**
 * Logs every bus event (the logger's `*` subscription, spec 5.1).
 *
 * @param {import('../events/types.js').Bus} bus - Event bus.
 * @param {import('./types.js').Logger} logger - Logger.
 * @returns {() => void} Unsubscribe.
 * @example
 * logBusEvents(bus, logger);
 */
export function logBusEvents(bus, logger) {
  /**
   * Logs one event.
   *
   * @param {unknown} payload - Event payload.
   * @param {string} name - Event name.
   * @returns {void}
   */
  function onEvent(payload, name) {
    const { correlationId = null, ...rest } = typeof payload === 'object' && payload !== null ? payload : {};
    logger.log({
      level: busEventLevel(name),
      area: name === 'error.raised' && typeof rest.area === 'string' ? rest.area : name.split('.')[0],
      event: name,
      message: name === 'error.raised' && typeof rest.message === 'string' ? rest.message : name,
      correlationId: typeof correlationId === 'string' ? correlationId : null,
      data: busData(name, rest),
    });
  }
  return bus.on(ANY_EVENT, onEvent);
}
