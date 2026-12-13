import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, symlinkSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { isMain } from './is-main.mjs';

/** Kit root. */
const KIT_ROOT = fileURLToPath(new URL('../..', import.meta.url));
/** dup-check CLI path. */
const CLI = join(KIT_ROOT, 'scripts', 'dup-check.mjs');
let dir = '';
let app = '';

/**
 * Tries to create a file symlink.
 *
 * @param {string} target - Link target.
 * @param {string} link - Link path.
 * @returns {boolean} True when created (Windows needs privilege for symlinks).
 */
function trySymlink(target, link) {
  try {
    symlinkSync(target, link, 'file');
    return true;
  } catch {
    return false;
  }
}

/**
 * Runs a CLI script path with node against the temp app.
 *
 * @param {string} script - Script path.
 * @returns {number|null} Exit status.
 */
function runCli(script) {
  return spawnSync(process.execPath, [script, '--app-root', app], { stdio: 'ignore' }).status;
}

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ismain-'));
  app = join(dir, 'app');
  mkdirSync(join(app, 'src'), { recursive: true });
  writeFileSync(join(app, 'package.json'), '{"name":"someapp"}');
  writeFileSync(join(app, 'src', 'a.css'), ':root {\n  --bg-0: #000;\n}\n');
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe('isMain', () => {
  it('is true for the entry file and false for another module', () => {
    expect(isMain(pathToFileURL(CLI).href, CLI)).toBe(true);
    expect(isMain(import.meta.url, CLI)).toBe(false);
    expect(isMain(import.meta.url, undefined)).toBe(false);
  });
});

describe('dup-check CLI', () => {
  it('exits 1 on a duplicate token when run directly', () => {
    expect(runCli(CLI)).toBe(1);
  });

  it('exits 1 on a duplicate token when run through a symlink (npm bin)', (ctx) => {
    const link = join(dir, 'echidna-dup-check');
    if (!trySymlink(CLI, link)) ctx.skip('symlink creation needs privilege on this OS');
    expect(runCli(link)).toBe(1);
  });
});
