#!/usr/bin/env node
// echidna-dup-check (spec 2.4): run in each app's lint. Usage: echidna-dup-check [--app-root <dir>]
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { listKitFiles, scanJs, scanCss, normalizeJs, loadCatalogs } from './lib/kit-index.mjs';
import { parsePendingTable, isPending } from './lib/pending-table.mjs';

/** Folders never scanned in an app. */
const SKIP_DIRS = new Set(['node_modules', '.git', '.claude', 'dist', 'coverage', 'test-results', 'playwright-report']);
/** Shortest normalized module compared by the module rule. */
const MIN_MODULE = 200;
/** Rule order of the report. */
const RULES = Object.freeze(['typedef', 'css-token', 'event', 'error-code', 'module']);

/**
 * Lists app source files.
 *
 * @param {string} root - App root.
 * @param {string} dir - Folder.
 * @param {string[]} out - Accumulator of '/'-separated relative paths.
 * @returns {string[]} out.
 */
function appFiles(root, dir, out) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) appFiles(root, full, out);
    else if (/\.(js|mjs|css)$/.test(entry.name)) out.push(relative(root, full).split(sep).join('/'));
  }
  return out;
}

/**
 * Hashes normalized JS.
 *
 * @param {string} text - Source.
 * @returns {string|null} SHA-256 hex, or null when shorter than MIN_MODULE.
 */
function moduleHash(text) {
  const norm = normalizeJs(text);
  return norm.length < MIN_MODULE ? null : createHash('sha256').update(norm).digest('hex');
}

/**
 * Indexes the kit: typedef, token, event, code and module hash -> kit file.
 *
 * @param {string} kitRoot - Kit root.
 * @returns {Promise<{ typedefs: Map<string, string>, tokens: Map<string, string>, events: Set<string>, codes: Set<string>, modules: Map<string, string> }>} Index.
 */
async function indexKit(kitRoot) {
  const typedefs = new Map();
  const tokens = new Map();
  const modules = new Map();
  for (const file of listKitFiles(kitRoot)) {
    const text = readFileSync(join(kitRoot, file), 'utf8');
    if (file.endsWith('.css')) {
      for (const hit of scanCss(text)) if (hit.kind === 'property' && !tokens.has(hit.name)) tokens.set(hit.name, file);
      continue;
    }
    for (const hit of scanJs(text)) if (hit.kind === 'typedef' && !typedefs.has(hit.name)) typedefs.set(hit.name, file);
    const hash = moduleHash(text);
    if (hash !== null) modules.set(hash, file);
  }
  const { events, codes } = await loadCatalogs(kitRoot);
  return {
    typedefs, tokens, modules,
    events: new Set(events.map(nameOfEntry)),
    codes: new Set(codes.map(nameOfEntry)),
  };
}

/**
 * Map callback: name of a catalog entry.
 *
 * @param {{ name: string }} entry - Entry.
 * @returns {string} Name.
 */
function nameOfEntry(entry) {
  return entry.name;
}

/**
 * Builds one finding.
 *
 * @param {string} rule - Rule id.
 * @param {string} file - App file.
 * @param {number} line - Line.
 * @param {string} name - Colliding name.
 * @param {string} kitFile - Kit file to use instead.
 * @returns {{ rule: string, file: string, line: number, name: string, kitFile: string, message: string }} Finding.
 */
function finding(rule, file, line, name, kitFile) {
  const what = rule === 'module' ? `module ${file}` : `${rule} ${name} at ${file}:${line}`;
  return { rule, file, line, name, kitFile, message: `use the kit's version: ${kitFile} (${what})` };
}

/**
 * Finds catalog-name collisions in one app catalog file.
 *
 * @param {string} file - App path under src/contracts/.
 * @param {string} text - File text.
 * @param {Awaited<ReturnType<typeof indexKit>>} kit - Kit index.
 * @returns {Array<ReturnType<typeof finding>>} Findings.
 */
function catalogFindings(file, text, kit) {
  const out = [];
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i += 1) {
    for (const m of lines[i].matchAll(/['"]([a-z][a-z0-9_]*\.[a-z][a-z0-9_]*)['"]\s*:/g)) {
      if (kit.events.has(m[1])) out.push(finding('event', file, i + 1, m[1], 'contracts/events.js'));
    }
    for (const m of lines[i].matchAll(/(?:^|[\s{,'"])([A-Z][A-Z0-9_]*)['"]?\s*:/g)) {
      if (kit.codes.has(m[1])) out.push(finding('error-code', file, i + 1, m[1], 'contracts/error-codes.js'));
    }
  }
  return out;
}

/**
 * Runs the duplicate check on an app.
 *
 * @param {{ appRoot: string, kitRoot: string }} options - App root and kit root.
 * @returns {Promise<{ failures: Array<ReturnType<typeof finding>>, pending: Array<ReturnType<typeof finding>> }>} Failures and pending-adoption hits, by rule then file.
 * @example
 * const { failures } = await dupCheck({ appRoot: process.cwd(), kitRoot });
 */
export async function dupCheck(options) {
  const { appRoot, kitRoot } = options;
  const appName = JSON.parse(readFileSync(join(appRoot, 'package.json'), 'utf8')).name;
  const pendingRows = parsePendingTable(readFileSync(join(kitRoot, 'SYSTEM_MAP.md'), 'utf8'));
  const kit = await indexKit(kitRoot);
  const all = [];
  for (const file of appFiles(appRoot, appRoot, []).sort()) {
    const text = readFileSync(join(appRoot, file), 'utf8');
    if (file.endsWith('.css')) {
      for (const hit of scanCss(text)) {
        if (hit.kind === 'property' && kit.tokens.has(hit.name)) all.push(finding('css-token', file, hit.line, hit.name, kit.tokens.get(hit.name)));
      }
      continue;
    }
    for (const hit of scanJs(text)) {
      if (hit.kind === 'typedef' && kit.typedefs.has(hit.name)) all.push(finding('typedef', file, hit.line, hit.name, kit.typedefs.get(hit.name)));
    }
    if (file.startsWith('src/contracts/')) all.push(...catalogFindings(file, text, kit));
    const hash = moduleHash(text);
    if (hash !== null && kit.modules.has(hash)) all.push(finding('module', file, 1, file, kit.modules.get(hash)));
  }
  all.sort(byRuleThenFile);
  const failures = [];
  const pending = [];
  for (const f of all) (isPending(pendingRows, appName, f.file) ? pending : failures).push(f);
  return { failures, pending };
}

/**
 * Sort callback: rule order, then file, then line.
 *
 * @param {{ rule: string, file: string, line: number }} a - First.
 * @param {{ rule: string, file: string, line: number }} b - Second.
 * @returns {number} Order.
 */
function byRuleThenFile(a, b) {
  return RULES.indexOf(a.rule) - RULES.indexOf(b.rule) || (a.file < b.file ? -1 : a.file > b.file ? 1 : a.line - b.line);
}

/**
 * CLI entry.
 *
 * @returns {Promise<void>} Resolves when done; exitCode 1 on failures.
 */
async function main() {
  const flag = process.argv.indexOf('--app-root');
  const appRoot = resolve(flag === -1 ? process.cwd() : process.argv[flag + 1]);
  const kitRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const { failures, pending } = await dupCheck({ appRoot, kitRoot });
  for (const p of pending) console.log(`pending adoption: ${p.message}`);
  for (const f of failures) console.error(f.message);
  if (failures.length > 0) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
