// Per-major build constants for EchiDNA PWAs: Vite base, service-worker scope,
// cache prefix and IndexedDB name. One origin (isru.dev) hosts every app and every
// major, so none of them may collide. Lifted from eDNALabel
// scripts/site/major-config.mjs and src/pwa/cache-names.js, generalized by app slug.

/** App slug: lowercase letter first, then lowercase letters and digits. */
const SLUG_RE = /^[a-z][a-z0-9]*$/;

/** A positive integer without leading zeros. */
const MAJOR_RE = /^[1-9]\d*$/;

/**
 * Throws unless the slug is well formed.
 *
 * @param {string} slug - App slug to check.
 * @returns {void}
 * @throws {Error} If the slug is not a lowercase letter followed by lowercase letters and digits.
 */
function assertSlug(slug) {
  if (!SLUG_RE.test(slug)) throw new Error(`App slug must be lowercase letters and digits, got "${slug}".`);
}

/**
 * Reads the major from a versioned base path of one app.
 *
 * @param {string} slug - App slug, e.g. 'ednahub'.
 * @param {string} base - Base path with a trailing slash.
 * @returns {number|null} The major for '/<slug>/vN/', else null.
 * @throws {Error} If the slug is malformed.
 * @example
 * majorFromBase('ednahub', '/ednahub/v2/'); // 2
 */
export function majorFromBase(slug, base) {
  assertSlug(slug);
  const match = new RegExp(`^/${slug}/v([1-9]\\d*)/$`).exec(base);
  return match ? Number(match[1]) : null;
}

/**
 * Resolves the per-major build constants from environment variables.
 *
 * @param {string} slug - App slug; env variables are <SLUG>_BASE and <SLUG>_MAJOR.
 * @param {Record<string, string|undefined>} env - Environment, normally process.env.
 * @returns {import('./types.js').BuildConfig} The constants for this build.
 * @throws {Error} If the slug is malformed, the base is malformed, the major is not a
 *   positive integer, or the two variables name different majors.
 * @example
 * resolveBuildConfig('ednahub', { EDNAHUB_MAJOR: '1' }).dbName; // 'ednahub-m1'
 */
export function resolveBuildConfig(slug, env) {
  assertSlug(slug);
  const prefix = slug.toUpperCase();
  const rawMajor = env[`${prefix}_MAJOR`];
  if (rawMajor !== undefined && rawMajor !== '' && !MAJOR_RE.test(rawMajor)) {
    throw new Error(`${prefix}_MAJOR must be a positive integer, got "${rawMajor}".`);
  }
  let base = env[`${prefix}_BASE`];
  if (base === undefined || base === '') base = rawMajor ? `/${slug}/v${rawMajor}/` : `/${slug}/`;
  if (!base.startsWith('/')) throw new Error(`${prefix}_BASE must start with "/", got "${base}".`);
  if (!base.endsWith('/')) base = `${base}/`;
  const major = majorFromBase(slug, base);
  if (rawMajor && major !== null && major !== Number(rawMajor)) {
    throw new Error(`${prefix}_BASE (${base}) and ${prefix}_MAJOR (${rawMajor}) disagree.`);
  }
  const resolvedMajor = major ?? (rawMajor ? Number(rawMajor) : null);
  const name = resolvedMajor === null ? `${slug}-dev` : `${slug}-m${resolvedMajor}`;
  return {
    major: resolvedMajor,
    base,
    scope: base,
    dbName: name,
    cachePrefix: name,
    outDir: resolvedMajor === null ? `dist/${slug}` : `dist/${slug}/v${resolvedMajor}`,
  };
}

/**
 * Picks the caches a service worker may delete on activation.
 *
 * @param {string[]} names - Every Cache Storage name on the origin.
 * @param {string} prefix - This major's cache prefix, for example 'ednahub-m1'.
 * @param {string} current - Name of the cache the active worker uses.
 * @returns {string[]} Names that start with `<prefix>-` and are not the current cache.
 * @remarks One origin hosts every app and major, so a worker never deletes a cache
 * outside its own prefix. The hyphen after the prefix keeps 'ednahub-m1' from
 * matching 'ednahub-m10-...'.
 * @example
 * staleCacheNames(['ednahub-m1-old', 'ednahub-m2-x'], 'ednahub-m1', 'ednahub-m1-new'); // ['ednahub-m1-old']
 */
export function staleCacheNames(names, prefix, current) {
  const stale = [];
  for (const name of names) {
    if (name.startsWith(`${prefix}-`) && name !== current) stale.push(name);
  }
  return stale;
}
