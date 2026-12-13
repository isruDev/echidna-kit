// Typedefs for the shared config presets (config/*).

/**
 * Include/exclude globs and browsers for a test project preset.
 *
 * @typedef {object} ProjectOptions
 * @property {string[]} [include] - Globs of test files; each preset has a default.
 * @property {string[]} [exclude] - Extra globs to skip.
 * @property {Array<'chromium'|'firefox'|'webkit'>} [browsers] - Browser preset only; default ['chromium'].
 */

/**
 * One vitest inline project.
 *
 * @typedef {object} TestProjectConfig
 * @property {boolean} extends - True: the project inherits the root config.
 * @property {Record<string, unknown>} test - Vitest `test` options of the project.
 */

/**
 * Constants that differ per app major (config/vite-pwa.js).
 *
 * @typedef {object} BuildConfig
 * @property {number|null} major - Major version, or null for the unversioned dev build.
 * @property {string} base - Vite base and app URL path; starts and ends with a slash.
 * @property {string} scope - Service-worker scope; equal to base.
 * @property {string} dbName - IndexedDB database name: <slug>-mN, or <slug>-dev.
 * @property {string} cachePrefix - Prefix of every Cache Storage name this build owns.
 * @property {string} outDir - Build output directory relative to the repo root.
 */

export {};
