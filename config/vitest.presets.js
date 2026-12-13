// Vitest project presets shared by every EchiDNA repo: node tests (pure modules,
// in-memory folder fake) and browser tests (vitest browser mode, Playwright
// Chromium, OPFS for real file-system behavior).
import { playwright } from '@vitest/browser-playwright';

/** Folders no test project searches. */
export const ALWAYS_EXCLUDED = Object.freeze([
  '**/node_modules/**',
  'dist/**',
  'docs/**',
  'notes/**',
  'coverage/**',
]);

/**
 * Builds the node test project: every `*.test.js` except `*.browser.test.js`.
 *
 * @param {import('./types.js').ProjectOptions} [options] - Extra include/exclude globs.
 * @returns {import('./types.js').TestProjectConfig} Vitest inline project.
 * @example
 * defineConfig({ test: { projects: [nodeProject(), browserProject()] } });
 */
export function nodeProject(options = {}) {
  const { include = ['**/*.test.js'], exclude = [] } = options;
  return {
    extends: true,
    test: {
      name: 'node',
      environment: 'node',
      include,
      exclude: [...ALWAYS_EXCLUDED, '**/*.browser.test.js', ...exclude],
    },
  };
}

/**
 * Builds the browser test project: `*.browser.test.js`, headless, Chromium by default.
 *
 * @param {import('./types.js').ProjectOptions} [options] - Globs and browsers.
 * @returns {import('./types.js').TestProjectConfig} Vitest inline project.
 * @example
 * defineConfig({ test: { projects: [nodeProject(), browserProject({ browsers: ['chromium'] })] } });
 */
export function browserProject(options = {}) {
  const { include = ['**/*.browser.test.js'], exclude = [], browsers = ['chromium'] } = options;
  const instances = [];
  for (const browser of browsers) instances.push({ browser });
  return {
    extends: true,
    test: {
      name: 'browser',
      include,
      exclude: [...ALWAYS_EXCLUDED, ...exclude],
      browser: { enabled: true, headless: true, provider: playwright(), instances },
    },
  };
}
