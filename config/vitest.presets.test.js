import { describe, it, expect } from 'vitest';
import { nodeProject, browserProject } from './vitest.presets.js';

describe('nodeProject', () => {
  it('runs every .test.js in node except browser tests', () => {
    const project = nodeProject();
    expect(project.extends).toBe(true);
    expect(project.test.name).toBe('node');
    expect(project.test.environment).toBe('node');
    expect(project.test.include).toEqual(['**/*.test.js']);
    expect(project.test.exclude).toContain('**/*.browser.test.js');
    expect(project.test.exclude).toContain('**/node_modules/**');
  });

  it('adds extra exclude globs', () => {
    expect(nodeProject({ exclude: ['e2e/**'] }).test.exclude).toContain('e2e/**');
  });

  it('overrides the include globs', () => {
    expect(nodeProject({ include: ['src/**/*.test.js'] }).test.include).toEqual(['src/**/*.test.js']);
  });
});

describe('browserProject', () => {
  it('runs .browser.test.js headless in Chromium by default', () => {
    const { test } = browserProject();
    expect(test.name).toBe('browser');
    expect(test.include).toEqual(['**/*.browser.test.js']);
    expect(test.browser.enabled).toBe(true);
    expect(test.browser.headless).toBe(true);
    expect(test.browser.instances).toEqual([{ browser: 'chromium' }]);
  });

  it('builds one instance per requested browser', () => {
    const { test } = browserProject({ browsers: ['chromium', 'webkit'] });
    expect(test.browser.instances).toEqual([{ browser: 'chromium' }, { browser: 'webkit' }]);
  });

  it('adds extra exclude globs and keeps the always-excluded ones', () => {
    const { test } = browserProject({ exclude: ['e2e/**'] });
    expect(test.exclude).toContain('e2e/**');
    expect(test.exclude).toContain('**/node_modules/**');
  });

  it('overrides the include globs', () => {
    expect(browserProject({ include: ['ui/**/*.browser.test.js'] }).test.include).toEqual(['ui/**/*.browser.test.js']);
  });
});
