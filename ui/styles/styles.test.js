import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

/** Kit style files. */
const FILES = ['tokens.css', 'base.css', 'controls.css', 'dialog.css', 'feedback.css'];

/**
 * Reads a kit style file.
 *
 * @param {string} name - File name in ui/styles/.
 * @returns {string} CSS text.
 */
function css(name) {
  return readFileSync(new URL(`./${name}`, import.meta.url), 'utf8');
}

/**
 * Returns the declaration lines of the first block that follows a selector.
 *
 * @param {string} text - CSS text.
 * @param {string} selector - Exact selector text before '{'.
 * @returns {string[]} Trimmed declaration lines.
 */
function blockAfter(text, selector) {
  const start = text.indexOf(`${selector} {`);
  const end = text.indexOf('}', start);
  const lines = [];
  for (const line of text.slice(start + selector.length + 2, end).split('\n')) {
    if (line.trim() !== '') lines.push(line.trim());
  }
  return lines;
}

/**
 * Lists custom property names declared in CSS text.
 *
 * @param {string} text - CSS text.
 * @returns {Set<string>} Names like '--bg-0'.
 */
function declared(text) {
  const names = new Set();
  for (const match of text.matchAll(/(--[a-z0-9-]+)\s*:/g)) names.add(match[1]);
  return names;
}

describe('kit styles', () => {
  it('carry no label-editor tokens or rules', () => {
    const banned = /--mat|--stage|--paper|--sel\b|--sel-|--box-idle|--font-label|--tabs-h|@font-face|\.page-index|\.zoom-level|\.cutline|\.chips?\b|\.format|\.facts|\.help-list|\.help-btn|#theme-toggle/;
    for (const name of FILES) expect(css(name)).not.toMatch(banned);
  });

  it('keep the two light-theme blocks identical', () => {
    const tokens = css('tokens.css');
    const fromMedia = blockAfter(tokens, ":root:not([data-theme='dark'])");
    const fromToggle = blockAfter(tokens, ":root[data-theme='light']");
    expect(fromMedia.length).toBeGreaterThan(10);
    expect(fromMedia).toEqual(fromToggle);
  });

  it('use only tokens that tokens.css defines', () => {
    const defined = declared(css('tokens.css'));
    for (const name of FILES) {
      for (const match of css(name).matchAll(/var\((--[a-z0-9-]+)/g)) {
        expect(defined.has(match[1]), `${name} uses undefined ${match[1]}`).toBe(true);
      }
    }
  });

  it('give feedback.css no literal colors (tokens only, both themes)', () => {
    expect(css('feedback.css')).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(|prefers-color-scheme/);
    for (const cls of ['.toast-region', '.toast', '.banner', '.banner-error', '.banner-warn', '.banner-action', '.update-banner']) {
      expect(css('feedback.css')).toContain(`${cls} {`);
    }
  });
});
