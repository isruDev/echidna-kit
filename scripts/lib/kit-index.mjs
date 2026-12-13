// Indexes kit source files for MAP.generated.md and dup-check: exports, typedefs,
// CSS custom properties, CSS classes, catalog names, normalized module text.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

/** Top-level kit folders that hold source. */
const SOURCE_DIRS = Object.freeze(['contracts', 'core', 'ui', 'config', 'scripts', 'test-support']);
/** Paths never indexed. */
const SKIP = /(^|\/)(node_modules|fixtures)(\/|$)|\.test\.js$|\.shared\.js$/;

/**
 * Lists kit source files (.js, .mjs, .css) as '/'-separated paths relative to the kit root.
 *
 * @param {string} kitRoot - Kit root folder.
 * @returns {string[]} Sorted paths.
 * @example
 * listKitFiles(kitRoot); // ['config/eslint.config.js', ...]
 */
export function listKitFiles(kitRoot) {
  const out = [];
  for (const dir of SOURCE_DIRS) walk(kitRoot, join(kitRoot, dir), out);
  return out.sort();
}

/**
 * Collects matching files under a folder.
 *
 * @param {string} root - Kit root.
 * @param {string} dir - Folder.
 * @param {string[]} out - Accumulator.
 * @returns {void}
 */
function walk(root, dir, out) {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    const full = join(dir, entry.name);
    const rel = relative(root, full).split(sep).join('/');
    if (SKIP.test(rel)) continue;
    if (entry.isDirectory()) walk(root, full, out);
    else if (/\.(js|mjs|css)$/.test(entry.name)) out.push(rel);
  }
}

/**
 * Finds exports and typedefs in JS text.
 *
 * @param {string} text - Source.
 * @returns {Array<{ kind: 'export'|'typedef', name: string, line: number }>} Hits in line order.
 * @example
 * scanJs('export const A = 1;'); // [{ kind: 'export', name: 'A', line: 1 }]
 */
export function scanJs(text) {
  const hits = [];
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i += 1) {
    const exp = /^export\s+(?:async\s+)?(?:function\*?|const|let|class)\s+([A-Za-z_$][\w$]*)/.exec(lines[i]);
    if (exp) hits.push({ kind: 'export', name: exp[1], line: i + 1 });
    if (!/^\s*(\/\*|\*)/.test(lines[i])) continue;
    for (const m of lines[i].matchAll(/@(?:typedef\s+(?:\{[^}]*\}\s+)?|callback\s+)([A-Za-z_$][\w$]*)/g)) {
      hits.push({ kind: 'typedef', name: m[1], line: i + 1 });
    }
  }
  return hits;
}

/**
 * Finds custom property definitions (first per name) and selector classes in CSS text.
 *
 * @param {string} text - CSS.
 * @returns {Array<{ kind: 'property'|'class', name: string, line: number }>} Hits in order.
 * @example
 * scanCss(':root { --bg-0: #000; }'); // [{ kind: 'property', name: '--bg-0', line: 1 }]
 */
export function scanCss(text) {
  const clean = text.replace(/\/\*[\s\S]*?\*\//g, blankKeepingLines);
  const hits = [];
  const seen = new Set();
  let line = 1;
  let prelude = '';
  let preludeLine = 1;
  for (const ch of clean) {
    if (ch === '{') {
      const sel = prelude.trim();
      if (!sel.startsWith('@')) {
        for (const m of sel.matchAll(/\.([A-Za-z][\w-]*)/g)) addHit(hits, seen, 'class', m[1], preludeLine);
      }
      prelude = '';
    } else if (ch === '}' || ch === ';') {
      const decl = /^\s*(--[a-z0-9-]+)\s*:/.exec(prelude);
      if (decl) addHit(hits, seen, 'property', decl[1], preludeLine);
      prelude = '';
    } else {
      if (prelude.trim() === '' && ch.trim() !== '') preludeLine = line;
      prelude += ch;
    }
    if (ch === '\n') line += 1;
  }
  return hits;
}

/**
 * Replace callback: blanks a comment but keeps its line breaks.
 *
 * @param {string} comment - Comment text.
 * @returns {string} Newlines only.
 */
function blankKeepingLines(comment) {
  return comment.replace(/[^\n]/g, ' ');
}

/**
 * Adds a hit once per kind and name.
 *
 * @param {Array<{ kind: string, name: string, line: number }>} hits - Accumulator.
 * @param {Set<string>} seen - Seen keys.
 * @param {string} kind - Hit kind.
 * @param {string} name - Name.
 * @param {number} line - Line.
 * @returns {void}
 */
function addHit(hits, seen, kind, name, line) {
  const key = `${kind}:${name}`;
  if (seen.has(key)) return;
  seen.add(key);
  hits.push({ kind, name, line });
}

/**
 * Normalizes JS for whole-module comparison: no comments, no whitespace.
 *
 * @param {string} text - Source.
 * @returns {string} Normalized text.
 * @example
 * normalizeJs('const a = 1; // x') === normalizeJs('const a=1;'); // true
 */
export function normalizeJs(text) {
  return text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1').replace(/\s+/g, '');
}

/**
 * Finds the line of the first occurrence of a needle.
 *
 * @param {string} text - File text.
 * @param {string} needle - Text to find.
 * @returns {number} 1-based line, 0 when absent.
 * @example
 * lineOf(text, "'backup.completed'");
 */
export function lineOf(text, needle) {
  const index = text.indexOf(needle);
  return index === -1 ? 0 : text.slice(0, index).split('\n').length;
}

/**
 * Loads the kit catalogs with the line of each name.
 *
 * @param {string} kitRoot - Kit root.
 * @returns {Promise<{ events: Array<{ name: string, line: number }>, codes: Array<{ name: string, line: number }> }>} Catalog names.
 * @example
 * const { events, codes } = await loadCatalogs(kitRoot);
 */
export async function loadCatalogs(kitRoot) {
  const eventsPath = join(kitRoot, 'contracts', 'events.js');
  const codesPath = join(kitRoot, 'contracts', 'error-codes.js');
  const { KIT_EVENTS } = await import(pathToFileURL(eventsPath).href);
  const { KIT_ERROR_CODES } = await import(pathToFileURL(codesPath).href);
  const eventsText = readFileSync(eventsPath, 'utf8');
  const codesText = readFileSync(codesPath, 'utf8');
  const events = [];
  for (const name of Object.keys(KIT_EVENTS).sort()) events.push({ name, line: lineOf(eventsText, `'${name}'`) });
  const codes = [];
  for (const name of Object.keys(KIT_ERROR_CODES).sort()) codes.push({ name, line: lineOf(codesText, `${name}:`) });
  return { events, codes };
}
