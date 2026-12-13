import { describe, it, expect } from 'vitest';
import { parsePendingTable, isPending } from './pending-table.mjs';

/** A SYSTEM_MAP excerpt. */
const MAP = [
  '## Pending adoption', '',
  '| App | Path | Kit file | Removed in |',
  '| --- | --- | --- | --- |',
  '| ednalabel | src/ui/styles/tokens.css | ui/styles/tokens.css | eDNALabel v2 |',
  '| ednalabel | scripts/site/* | config/vite-pwa.js | eDNALabel v2 |',
  '', '## Next section', '| a | b | c | d |',
].join('\n');

describe('pending table', () => {
  it('parses rows of the Pending adoption section only', () => {
    expect(parsePendingTable(MAP)).toEqual([
      { app: 'ednalabel', path: 'src/ui/styles/tokens.css', kitFile: 'ui/styles/tokens.css', removedIn: 'eDNALabel v2' },
      { app: 'ednalabel', path: 'scripts/site/*', kitFile: 'config/vite-pwa.js', removedIn: 'eDNALabel v2' },
    ]);
  });

  it('matches exact paths and trailing /* prefixes for the right app', () => {
    const rows = parsePendingTable(MAP);
    expect(isPending(rows, 'ednalabel', 'src/ui/styles/tokens.css')).toBe(true);
    expect(isPending(rows, 'ednalabel', 'scripts/site/guard.mjs')).toBe(true);
    expect(isPending(rows, 'ednahub', 'src/ui/styles/tokens.css')).toBe(false);
    expect(isPending(rows, 'ednalabel', 'src/ui/styles/base.css')).toBe(false);
  });
});
