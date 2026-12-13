import { describe, it, expect, vi } from 'vitest';
import { createBus } from './bus.js';
import { codeOf } from '../../test-support/codes.js';
import { settle } from '../../test-support/timing.js';

/**
 * Builds a handler that appends `tag:name` to a log.
 *
 * @param {string[]} log - Shared log.
 * @param {string} tag - Tag of this handler.
 * @returns {(payload: unknown, name: string) => void} The handler.
 */
function recorder(log, tag) {
  /**
   * Appends `tag:name`.
   *
   * @param {unknown} _payload - Ignored.
   * @param {string} name - Event name.
   * @returns {void}
   */
  function record(_payload, name) {
    log.push(`${tag}:${name}`);
  }
  return record;
}

/**
 * Handler that always throws.
 *
 * @returns {void} Never returns.
 * @throws {Error} Always.
 */
function throwingHandler() {
  throw new Error('handler broke');
}

/**
 * Handler whose promise rejects.
 *
 * @returns {Promise<void>} Always rejects.
 * @throws {Error} Always, as a rejection.
 */
async function rejectingHandler() {
  throw new Error('async handler broke');
}

/**
 * Builds a handler that subscribes `late` when it runs.
 *
 * @param {import('./types.js').Bus} bus - The bus.
 * @param {import('./types.js').EventHandler} late - Handler to add during dispatch.
 * @returns {() => void} The handler.
 */
function subscriber(bus, late) {
  /**
   * Subscribes the late handler.
   *
   * @returns {void}
   */
  function addLate() {
    bus.on('backup.started', late);
  }
  return addLate;
}

/**
 * Emits backup.started on a bus (used from an error.raised handler).
 *
 * @param {import('./types.js').Bus} bus - The bus.
 * @returns {void}
 */
function emitStarted(bus) {
  bus.emit('backup.started', {});
}

describe('createBus', () => {
  it('dispatches synchronously in registration order, wildcard included', () => {
    const bus = createBus();
    const log = [];
    bus.on('backup.started', recorder(log, 'a'));
    bus.on('*', recorder(log, 'any'));
    bus.on('backup.started', recorder(log, 'b'));
    bus.emit('backup.started', {});
    expect(log).toEqual(['a:backup.started', 'any:backup.started', 'b:backup.started']);
  });

  it('throws CONTRACT_UNKNOWN_NAME for an unknown name on emit and on', () => {
    const bus = createBus();
    expect(codeOf(bus.emit.bind(bus, 'nope.event', {}))).toBe('CONTRACT_UNKNOWN_NAME');
    expect(codeOf(bus.on.bind(bus, 'nope.event', throwingHandler))).toBe('CONTRACT_UNKNOWN_NAME');
  });

  it('isolates a throwing handler: error.raised fires and later handlers still run', () => {
    const bus = createBus();
    const log = [];
    const raised = vi.fn();
    bus.on('error.raised', raised);
    bus.on('backup.started', throwingHandler);
    bus.on('backup.started', recorder(log, 'after'));
    bus.emit('backup.started', {});
    expect(log).toEqual(['after:backup.started']);
    expect(raised).toHaveBeenCalledTimes(1);
    expect(raised.mock.calls[0][0]).toMatchObject({ code: 'UNEXPECTED', source: 'bus', event: 'backup.started' });
  });

  it('reports an async handler rejection as error.raised', async () => {
    const bus = createBus();
    const raised = vi.fn();
    bus.on('error.raised', raised);
    bus.on('backup.started', rejectingHandler);
    bus.emit('backup.started', {});
    expect(raised).not.toHaveBeenCalled();
    await settle();
    expect(raised).toHaveBeenCalledTimes(1);
    expect(raised.mock.calls[0][0]).toMatchObject({ source: 'bus', event: 'backup.started' });
  });

  it('sends a failing error.raised handler to the console only (no loop)', async () => {
    const out = { error: vi.fn() };
    const bus = createBus({ console: out });
    const raised = vi.fn();
    bus.on('error.raised', throwingHandler);
    bus.on('error.raised', rejectingHandler);
    bus.on('error.raised', raised);
    bus.on('backup.started', throwingHandler);
    bus.emit('backup.started', {});
    await settle();
    expect(raised).toHaveBeenCalledTimes(1);
    expect(out.error).toHaveBeenCalledTimes(2);
  });

  it('does not re-raise a failure of a nested emit made inside an error.raised handler', () => {
    const out = { error: vi.fn() };
    const bus = createBus({ console: out });
    const raised = vi.fn();
    bus.on('error.raised', raised);
    bus.on('error.raised', emitStarted.bind(null, bus));
    bus.on('backup.started', throwingHandler);
    bus.on('backup.due', throwingHandler);
    bus.emit('backup.due', {});
    expect(raised).toHaveBeenCalledTimes(1);
    expect(out.error).toHaveBeenCalledTimes(1);
  });

  it('unsubscribes, and a handler added during dispatch waits for the next emit', () => {
    const bus = createBus();
    const gone = vi.fn();
    const late = vi.fn();
    const off = bus.on('backup.started', gone);
    off();
    bus.on('backup.started', subscriber(bus, late));
    bus.emit('backup.started', {});
    expect(gone).not.toHaveBeenCalled();
    expect(late).not.toHaveBeenCalled();
    bus.emit('backup.started', {});
    expect(late).toHaveBeenCalledTimes(1);
  });
});
