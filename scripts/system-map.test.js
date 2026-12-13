import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import * as contracts from '../contracts/index.js';
import * as catalog from '../core/catalog/index.js';
import * as events from '../core/events/index.js';
import * as errors from '../core/errors/index.js';
import * as csv from '../core/csv/index.js';
import * as hash from '../core/hash/index.js';
import * as fs from '../core/fs/index.js';
import * as logger from '../core/logger/index.js';
import * as backup from '../core/backup/index.js';
import * as ui from '../ui/index.js';
import * as eslintConfig from '../config/eslint.config.js';
import * as presets from '../config/vitest.presets.js';
import * as pwa from '../config/vite-pwa.js';
import * as codes from '../test-support/codes.js';
import * as timing from '../test-support/timing.js';

/** Kit root. */
const KIT_ROOT = fileURLToPath(new URL('..', import.meta.url));
/** Hand-written map text. */
const SYSTEM_MAP = readFileSync(join(KIT_ROOT, 'SYSTEM_MAP.md'), 'utf8');
/** Generated map text. */
const GENERATED = readFileSync(join(KIT_ROOT, 'MAP.generated.md'), 'utf8');

/**
 * Public modules by entry point.
 *
 * @type {Record<string, Record<string, unknown>>}
 */
const ENTRIES = {
  contracts, catalog, events, errors, csv, hash, fs, logger, backup, ui, eslintConfig, presets, pwa, codes, timing,
};

/**
 * Names that are deliberately not listed in SYSTEM_MAP.md (internal wiring or default exports).
 *
 * @type {Set<string>}
 */
const UNLISTED = new Set(['default']);

/**
 * Lists names of a module that text does not mention as a whole word.
 *
 * @param {Record<string, unknown>} mod - Module namespace.
 * @param {string} text - Text to search.
 * @returns {string[]} Unmentioned names.
 */
function unmentioned(mod, text) {
  const out = [];
  for (const name of Object.keys(mod)) {
    if (UNLISTED.has(name)) continue;
    const escaped = name.replace(/[$]/g, '\\$&');
    if (!new RegExp(`(^|[^\\w$])${escaped}($|[^\\w$])`).test(text)) out.push(name);
  }
  return out;
}

describe('SYSTEM_MAP coverage', () => {
  it('mentions every public export of every entry point', () => {
    for (const [entry, mod] of Object.entries(ENTRIES)) {
      expect(unmentioned(mod, SYSTEM_MAP), entry).toEqual([]);
    }
  });

  it('lists every public export in MAP.generated.md', () => {
    for (const [entry, mod] of Object.entries(ENTRIES)) {
      expect(unmentioned(mod, GENERATED), entry).toEqual([]);
    }
  });
});
