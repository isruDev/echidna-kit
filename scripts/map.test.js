import { describe, it, expect } from 'vitest';
import { fileURLToPath } from 'node:url';
import { buildMap, isMapFresh } from './map.mjs';

/** Kit root. */
const KIT_ROOT = fileURLToPath(new URL('..', import.meta.url));

describe('buildMap', () => {
  it('lists exports, typedefs, events, codes, tokens and classes with file:line', async () => {
    const map = await buildMap(KIT_ROOT);
    expect(map).toMatch(/`classifyId` - contracts\/ids\.js:\d+/);
    expect(map).toMatch(/`ChainReport` - core\/hash\/types\.js:\d+/);
    expect(map).toMatch(/`backup\.completed` - contracts\/events\.js:\d+/);
    expect(map).toMatch(/`RECORDS_FILE_LOCKED` - contracts\/error-codes\.js:\d+/);
    expect(map).toMatch(/`--bg-0` - ui\/styles\/tokens\.css:\d+/);
    expect(map).toMatch(/`\.toast` - ui\/styles\/feedback\.css:\d+/);
    expect(map).not.toMatch(/\.test\.js/);
    expect(await buildMap(KIT_ROOT)).toBe(map);
  });

  it('compares ignoring CR', async () => {
    const map = await buildMap(KIT_ROOT);
    expect(isMapFresh(map.replaceAll('\n', '\r\n'), map)).toBe(true);
    expect(isMapFresh(`${map}x`, map)).toBe(false);
  });
});
