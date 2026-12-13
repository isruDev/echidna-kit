import { describe, it, expect, vi } from 'vitest';
import { createMemoryRingSink } from './memory-ring-sink.js';
import { createConsoleSink } from './console-sink.js';

/**
 * Builds n entries.
 *
 * @param {number} n - Count.
 * @returns {import('./types.js').LogEntry[]} Entries with message '0'..'n-1'.
 */
function entries(n) {
  const out = [];
  for (let i = 0; i < n; i += 1) {
    out.push({ tsUtc: '2026-12-10T12:00:00Z', level: 'info', area: 'a', event: 'a.b', message: String(i), correlationId: null, data: {} });
  }
  return out;
}

describe('memory ring sink', () => {
  it('keeps the newest 500 by default and notifies listeners', async () => {
    const ring = createMemoryRingSink();
    const seen = vi.fn();
    const off = ring.onChange(seen);
    ring.write(entries(510));
    expect(ring.entries()).toHaveLength(500);
    expect(ring.entries()[0].message).toBe('10');
    expect(seen).toHaveBeenCalledTimes(1);
    off();
    ring.write(entries(1));
    expect(seen).toHaveBeenCalledTimes(1);
    ring.clear();
    expect(ring.entries()).toEqual([]);
    await ring.flush();
  });

  it('keeps notifying later listeners when one throws', () => {
    const out = { error: vi.fn() };
    const ring = createMemoryRingSink({ console: out });
    const later = vi.fn();
    ring.onChange(thrower);
    ring.onChange(later);
    ring.write(entries(1));
    expect(later).toHaveBeenCalledTimes(1);
    expect(out.error).toHaveBeenCalledTimes(1);
  });

  it('takes a capacity', () => {
    const ring = createMemoryRingSink({ capacity: 2 });
    ring.write(entries(3));
    expect(ring.entries().map(messageOf)).toEqual(['1', '2']);
  });
});

/**
 * Listener that always throws.
 *
 * @returns {void}
 * @throws {Error} Always.
 */
function thrower() {
  throw new Error('listener broke');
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

describe('console sink', () => {
  it('writes each entry with the matching console method', async () => {
    const out = { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() };
    const sink = createConsoleSink({ console: out });
    sink.write([{ ...entries(1)[0], level: 'warn', message: 'careful', data: { n: 1 } }]);
    expect(out.warn).toHaveBeenCalledWith('[a] a.b: careful', { n: 1 });
    await sink.flush();
  });
});
