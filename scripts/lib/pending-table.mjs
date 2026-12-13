// Reads the SYSTEM_MAP.md "Pending adoption" table (spec 2.5).

/**
 * Parses the Pending adoption table.
 *
 * @param {string} text - SYSTEM_MAP.md content.
 * @returns {Array<{ app: string, path: string, kitFile: string, removedIn: string }>} Rows.
 * @example
 * parsePendingTable(readFileSync('SYSTEM_MAP.md', 'utf8'));
 */
export function parsePendingTable(text) {
  const rows = [];
  let inSection = false;
  for (const raw of text.replaceAll('\r', '').split('\n')) {
    const line = raw.trim();
    if (line.startsWith('## ')) inSection = line === '## Pending adoption';
    if (!inSection || !line.startsWith('|')) continue;
    const cells = line.slice(1, -1).split('|').map(trimCell);
    if (cells.length !== 4 || cells[0] === 'App' || /^-+$/.test(cells[0])) continue;
    rows.push({ app: cells[0], path: cells[1], kitFile: cells[2], removedIn: cells[3] });
  }
  return rows;
}

/**
 * Map callback: trims a table cell.
 *
 * @param {string} cell - Cell text.
 * @returns {string} Trimmed text.
 */
function trimCell(cell) {
  return cell.trim();
}

/**
 * Tells whether an app path is a listed temporary duplicate.
 *
 * @param {ReturnType<typeof parsePendingTable>} rows - Table rows.
 * @param {string} app - App package name.
 * @param {string} path - '/'-separated path relative to the app root.
 * @returns {boolean} True for an exact match or a trailing '/*' prefix match.
 * @example
 * isPending(rows, 'ednalabel', 'scripts/site/guard.mjs');
 */
export function isPending(rows, app, path) {
  for (const row of rows) {
    if (row.app !== app) continue;
    if (row.path === path) return true;
    if (row.path.endsWith('/*') && path.startsWith(row.path.slice(0, -1))) return true;
  }
  return false;
}
