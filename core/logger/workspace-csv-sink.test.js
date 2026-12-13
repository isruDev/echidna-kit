import { describe, it, expect, vi } from 'vitest';
import { createWorkspaceCsvSink, flushOnHidden } from './workspace-csv-sink.js';
import { createMemoryFolder } from '../fs/memory-folder.js';
import { parseLogCsv } from './log-reader.js';
import { rejectionCode } from '../../test-support/codes.js';

/**
 * Builds an entry.
 *
 * @param {string} tsUtc - Timestamp.
 * @param {string} message - Message.
 * @returns {import('./types.js').LogEntry} Entry.
 */
function entry(tsUtc, message) {
  return { tsUtc, level: 'info', area: 'a', event: 'a.b', message, correlationId: null, data: {} };
}

describe('workspace CSV sink', () => {
  it('buffers until flush, writes the header once, splits by month', async () => {
    const { root, control } = createMemoryFolder();
    const sink = createWorkspaceCsvSink({ root });
    sink.write([entry('2026-11-30T23:59:59Z', 'nov'), entry('2026-12-01T00:00:00Z', 'dec 1')]);
    expect(control.snapshot()).toEqual({});
    await sink.flush();
    sink.write([entry('2026-12-02T00:00:00Z', 'dec 2')]);
    await sink.flush();
    expect(parseLogCsv(control.readText('logs/app_2026-11.csv')).length).toBe(1);
    const dec = control.readText('logs/app_2026-12.csv');
    expect(dec.match(/^ts_utc,/gm)).toHaveLength(1);
    expect(parseLogCsv(dec).map(messageOf)).toEqual(['dec 1', 'dec 2']);
    expect(sink.pending()).toBe(0);
  });

  it('keeps a failed batch and writes it on the next flush', async () => {
    const { root, control } = createMemoryFolder();
    control.writeText('logs/app_2026-12.csv', 'ts_utc,level,area,event,message,correlation_id,data\n');
    control.lock('logs/app_2026-12.csv');
    const sink = createWorkspaceCsvSink({ root });
    sink.write([entry('2026-12-10T00:00:00Z', 'one')]);
    expect(await rejectionCode(sink.flush())).toBe('RECORDS_FILE_LOCKED');
    sink.write([entry('2026-12-10T00:00:01Z', 'two')]);
    expect(sink.pending()).toBe(2);
    control.unlock('logs/app_2026-12.csv');
    await sink.flush();
    expect(parseLogCsv(control.readText('logs/app_2026-12.csv')).map(messageOf)).toEqual(['one', 'two']);
  });

  it('serializes overlapping flushes so no rows are lost', async () => {
    const { root, control } = createMemoryFolder();
    const sink = createWorkspaceCsvSink({ root });
    sink.write([entry('2026-12-10T00:00:00Z', 'a')]);
    const first = sink.flush();
    // One microtask: the first flush has taken batch [a] and is inside its file write.
    await Promise.resolve();
    sink.write([entry('2026-12-10T00:00:01Z', 'b')]);
    await Promise.all([first, sink.flush()]);
    expect(parseLogCsv(control.readText('logs/app_2026-12.csv')).map(messageOf)).toEqual(['a', 'b']);
  });

  it('drops the oldest past the cap and counts them', () => {
    const sink = createWorkspaceCsvSink({ root: createMemoryFolder().root, maxQueue: 2 });
    sink.write([entry('2026-12-10T00:00:00Z', '1'), entry('2026-12-10T00:00:01Z', '2'), entry('2026-12-10T00:00:02Z', '3')]);
    expect(sink.pending()).toBe(2);
    expect(sink.dropped()).toBe(1);
  });

  it('reports dropped entries as one warn entry in the next flush', async () => {
    const { root, control } = createMemoryFolder();
    const sink = createWorkspaceCsvSink({ root, maxQueue: 2, now: fixedNow });
    sink.write([entry('2026-12-10T00:00:00Z', '1'), entry('2026-12-10T00:00:01Z', '2'), entry('2026-12-10T00:00:02Z', '3')]);
    await sink.flush();
    const rows = parseLogCsv(control.readText('logs/app_2026-12.csv'));
    expect(rows.map(messageOf)).toEqual(['2', '3', 'log entries dropped at the queue cap']);
    expect(rows[2]).toMatchObject({ level: 'warn', event: 'logger.dropped', data: { dropped: 1 } });
    sink.write([entry('2026-12-10T00:00:03Z', '4')]);
    await sink.flush();
    expect(parseLogCsv(control.readText('logs/app_2026-12.csv'))).toHaveLength(4);
  });
});

/**
 * Fixed clock.
 *
 * @returns {Date} 2026-12-10T01:00:00Z.
 */
function fixedNow() {
  return new Date('2026-12-10T01:00:00Z');
}

/**
 * Map callback: reads an entry's message.
 *
 * @param {import('./types.js').LogEntry} e - Entry.
 * @returns {string} Message.
 */
function messageOf(e) {
  return e.message;
}

describe('flushOnHidden', () => {
  it('flushes when the page becomes hidden and can be removed', () => {
    const doc = new EventTarget();
    doc.visibilityState = 'visible';
    const logger = { flush: vi.fn().mockResolvedValue(undefined) };
    const off = flushOnHidden(doc, logger);
    doc.dispatchEvent(new Event('visibilitychange'));
    expect(logger.flush).not.toHaveBeenCalled();
    doc.visibilityState = 'hidden';
    doc.dispatchEvent(new Event('visibilitychange'));
    expect(logger.flush).toHaveBeenCalledTimes(1);
    off();
    doc.dispatchEvent(new Event('visibilitychange'));
    expect(logger.flush).toHaveBeenCalledTimes(1);
  });
});
