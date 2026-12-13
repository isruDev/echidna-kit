import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createLogger, logBusEvents, busEventLevel } from './logger.js';
import { createMemoryRingSink } from './memory-ring-sink.js';
import { createBus } from '../events/bus.js';
import { resetCatalog } from '../catalog/registry.js';
import { settle } from '../../test-support/timing.js';

/**
 * Fixed clock.
 *
 * @returns {Date} 2026-12-10T12:00:00.250Z.
 */
function fixedNow() {
  return new Date('2026-12-10T12:00:00.250Z');
}

/**
 * Sink whose write always throws.
 *
 * @returns {void}
 * @throws {Error} Always.
 */
function throwingWrite() {
  throw new Error('disk gone');
}

/**
 * Sink whose flush always rejects.
 *
 * @returns {Promise<void>} Rejected promise.
 */
async function rejectingFlush() {
  throw new Error('flush failed');
}

beforeEach(() => {
  resetCatalog();
});

describe('createLogger', () => {
  it('stamps, filters by level and passes safe data to every sink', () => {
    const ring = createMemoryRingSink();
    const logger = createLogger({ sinks: [ring], now: fixedNow, minLevel: 'info' });
    logger.log({ level: 'debug', area: 'x', event: 'x.y', message: 'hidden' });
    logger.log({ level: 'info', area: 'ingest', event: 'ingest.completed', message: 'done', correlationId: 'c-1', data: { rows: 3, row: { a: 1 } } });
    expect(ring.entries()).toEqual([{
      tsUtc: '2026-12-10T12:00:00Z', level: 'info', area: 'ingest', event: 'ingest.completed', message: 'done',
      correlationId: 'c-1', data: { rows: 3, _dropped: 'row' },
    }]);
  });

  it('keeps going when a sink fails, and reports to the console only', async () => {
    const out = { error: vi.fn() };
    const ring = createMemoryRingSink();
    const logger = createLogger({ sinks: [{ write: throwingWrite, flush: rejectingFlush }, ring], now: fixedNow, console: out });
    logger.log({ level: 'warn', area: 'a', event: 'a.b', message: 'm' });
    await logger.flush();
    expect(ring.entries()).toHaveLength(1);
    expect(out.error).toHaveBeenCalledTimes(2);
  });
});

describe('logBusEvents', () => {
  it('logs every bus event with the level rule and correlation id', async () => {
    const bus = createBus();
    const ring = createMemoryRingSink();
    const logger = createLogger({ sinks: [ring], now: fixedNow });
    logBusEvents(bus, logger);
    bus.emit('backup.failed', { policyId: 'monthly', targetId: 'usb', archiveName: 'a.zip', code: 'BACKUP_TARGET_UNAVAILABLE', correlationId: 'c-9' });
    await settle();
    expect(ring.entries()[0]).toMatchObject({
      level: 'warn', area: 'backup', event: 'backup.failed', correlationId: 'c-9',
      data: { policyId: 'monthly', targetId: 'usb', archiveName: 'a.zip', code: 'BACKUP_TARGET_UNAVAILABLE' },
    });
  });

  it('logs error.raised with its code and safe context', async () => {
    const bus = createBus();
    const ring = createMemoryRingSink();
    logBusEvents(bus, createLogger({ sinks: [ring], now: fixedNow }));
    bus.emit('error.raised', {
      code: 'RECORDS_FILE_LOCKED', area: 'records', message: 'RECORDS_FILE_LOCKED: x', userMessage: 'u',
      recovery: { label: 'Try again', actionId: 'records.retry' }, context: { file: 'used_ids.csv' },
      source: 'action', actionId: 'ingest.commit', event: null, correlationId: 'c-1',
    });
    await settle();
    expect(ring.entries()[0]).toMatchObject({
      level: 'error', area: 'records', event: 'error.raised', message: 'RECORDS_FILE_LOCKED: x', correlationId: 'c-1',
      data: { code: 'RECORDS_FILE_LOCKED', source: 'action', actionId: 'ingest.commit', file: 'used_ids.csv' },
    });
  });

  it('maps names to levels', () => {
    expect(busEventLevel('error.raised')).toBe('error');
    expect(busEventLevel('records.audit_failed')).toBe('warn');
    expect(busEventLevel('ingest.anomaly')).toBe('warn');
    expect(busEventLevel('backup.completed')).toBe('info');
  });
});
