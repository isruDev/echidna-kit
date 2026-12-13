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

/**
 * Reads one custom property's hex value from the declaration lines of a block.
 *
 * @param {string[]} lines - Declaration lines from blockAfter.
 * @param {string} name - Property name, e.g. '--accent'.
 * @returns {string} The hex value, e.g. '#2a8449'.
 */
function hexOf(lines, name) {
  for (const line of lines) {
    const match = new RegExp(`^${name}:\\s*(#[0-9a-fA-F]{6});$`).exec(line);
    if (match) return match[1];
  }
  return '';
}

/**
 * Computes the WCAG relative luminance of a #rrggbb colour.
 *
 * @param {string} hex - Colour, e.g. '#ffffff'.
 * @returns {number} Relative luminance from 0 to 1.
 */
function luminance(hex) {
  const channels = [];
  for (const start of [1, 3, 5]) {
    const value = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    channels.push(value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  }
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

/**
 * Computes the WCAG contrast ratio of two #rrggbb colours.
 *
 * @param {string} a - First colour.
 * @param {string} b - Second colour.
 * @returns {number} Ratio from 1 to 21.
 */
function contrast(a, b) {
  const hi = Math.max(luminance(a), luminance(b));
  const lo = Math.min(luminance(a), luminance(b));
  return (hi + 0.05) / (lo + 0.05);
}

describe('kit styles', () => {
  it('keep every literal colour in tokens.css', () => {
    const literal = /#[0-9a-fA-F]{3,8}\b|%23[0-9a-fA-F]{3,8}|rgba?\(|hsla?\(|(?<![\w-])(?:white|black)(?![\w-])/;
    for (const name of FILES) {
      const code = css(name).replace(/\/\*[\s\S]*?\*\//g, '');
      if (name !== 'tokens.css') expect(code, `${name} has a literal colour`).not.toMatch(literal);
    }
  });

  it('give --on-accent text at least 4.5:1 on --accent and --accent-hover in both themes', () => {
    const tokens = css('tokens.css');
    const dark = blockAfter(tokens, ':root');
    const light = blockAfter(tokens, ":root[data-theme='light']");
    const onAccent = hexOf(dark, '--on-accent');
    expect(onAccent).not.toBe('');
    for (const block of [dark, light]) {
      for (const fill of ['--accent', '--accent-hover']) {
        const value = hexOf(block, fill);
        expect(contrast(onAccent, value), `${fill} ${value}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('put accent-fill text on --on-accent, not --bar-text', () => {
    expect(css('feedback.css')).not.toContain('var(--bar-text)');
    expect(css('feedback.css')).toContain('var(--on-accent)');
  });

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

  it('define ok and mono tokens for both themes', () => {
    const tokens = css('tokens.css');
    const base = blockAfter(tokens, ':root');
    for (const name of ['--ok', '--ok-bg', '--font-mono']) expect(base.some(startsWithName.bind(null, name))).toBe(true);
    const light = blockAfter(tokens, ":root[data-theme='light']");
    for (const name of ['--ok', '--ok-bg']) expect(light.some(startsWithName.bind(null, name))).toBe(true);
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

/**
 * Tells whether a declaration line declares a property.
 *
 * @param {string} name - Property name.
 * @param {string} line - Trimmed declaration line.
 * @returns {boolean} True when the line starts with `<name>:`.
 */
function startsWithName(name, line) {
  return line.startsWith(`${name}:`);
}
