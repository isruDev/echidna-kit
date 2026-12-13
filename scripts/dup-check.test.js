import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dupCheck } from './dup-check.mjs';

/** Kit root. */
const KIT_ROOT = fileURLToPath(new URL('..', import.meta.url));
let app = '';

/**
 * Writes a file into the temp app.
 *
 * @param {string} rel - Path relative to the app root.
 * @param {string} text - Content.
 * @returns {void}
 */
function put(rel, text) {
  mkdirSync(dirname(join(app, rel)), { recursive: true });
  writeFileSync(join(app, rel), text);
}

beforeEach(() => {
  app = mkdtempSync(join(tmpdir(), 'dup-app-'));
  put('package.json', '{"name":"ednalabel"}');
});

afterEach(() => {
  rmSync(app, { recursive: true, force: true });
});

describe('dupCheck', () => {
  it('passes an app with only app-local names', async () => {
    put('src/a.js', '/**\n * X.\n *\n * @typedef {object} LabelCard\n */\n');
    put('src/a.css', ':root { --card-gap: 4px; }\n');
    put('src/contracts/events.js', "export const APP_EVENTS = { 'label.printed': 1 };\n");
    expect((await dupCheck({ appRoot: app, kitRoot: KIT_ROOT })).failures).toEqual([]);
  });

  it('fails each of the four rules with the kit file', async () => {
    put('src/types.js', '/**\n * X.\n *\n * @typedef {object} ChainReport\n */\n');
    put('src/app.css', ':root {\n  --bg-0: #000;\n}\n');
    put('src/contracts/events.js', "export const APP_EVENTS = {\n  'backup.completed': 1,\n};\n");
    put('src/contracts/error-codes.js', 'export const APP_CODES = {\n  RECORDS_FILE_LOCKED: 1,\n};\n');
    put('src/copy.js', readFileSync(join(KIT_ROOT, 'core', 'hash', 'chain-verify.js'), 'utf8'));
    const { failures } = await dupCheck({ appRoot: app, kitRoot: KIT_ROOT });
    const summary = [];
    for (const f of failures) summary.push([f.rule, f.file, f.name, f.kitFile]);
    expect(summary).toEqual([
      ['typedef', 'src/types.js', 'ChainReport', 'core/hash/types.js'],
      ['css-token', 'src/app.css', '--bg-0', 'ui/styles/tokens.css'],
      ['event', 'src/contracts/events.js', 'backup.completed', 'contracts/events.js'],
      ['error-code', 'src/contracts/error-codes.js', 'RECORDS_FILE_LOCKED', 'contracts/error-codes.js'],
      ['module', 'src/copy.js', 'src/copy.js', 'core/hash/chain-verify.js'],
    ]);
    expect(failures[0].message).toBe("use the kit's version: core/hash/types.js (typedef ChainReport at src/types.js:4)");
  });

  it('reports pending-adoption paths as pending, not failures', async () => {
    put('src/ui/styles/tokens.css', ':root {\n  --bg-0: #000;\n}\n');
    const result = await dupCheck({ appRoot: app, kitRoot: KIT_ROOT });
    expect(result.failures).toEqual([]);
    expect(result.pending[0]).toMatchObject({ rule: 'css-token', file: 'src/ui/styles/tokens.css' });
  });
});
