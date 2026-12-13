import { describe, it, expect } from 'vitest';
import { scanJs, scanCss, normalizeJs } from './kit-index.mjs';

describe('scanJs', () => {
  it('finds exports, typedefs and callbacks with line numbers', () => {
    const text = [
      '/**', ' * A.', ' *', ' * @typedef {object} Thing', ' */',
      'export const A = 1;', 'export async function load() {}', 'export class Box {}',
      '/** B. @callback OnDone */', 'function hidden() {}',
    ].join('\n');
    expect(scanJs(text)).toEqual([
      { kind: 'typedef', name: 'Thing', line: 4 },
      { kind: 'export', name: 'A', line: 6 },
      { kind: 'export', name: 'load', line: 7 },
      { kind: 'export', name: 'Box', line: 8 },
      { kind: 'typedef', name: 'OnDone', line: 9 },
    ]);
  });
});

describe('scanJs comment-only typedefs', () => {
  it('ignores typedef tags inside string literals', () => {
    const text = "const msg = 'Use @typedef {object} Name plus fields';\n";
    expect(scanJs(text)).toEqual([]);
  });
});

describe('scanCss', () => {
  it('finds custom properties (first definition) and classes in selectors only', () => {
    const text = '/* .not-me */\n:root {\n  --bg-0: #000;\n}\n@media (x) {\n  :root { --bg-0: #fff; }\n  .btn:hover, .btn-primary > .icon { color: var(--bg-0); }\n}\n';
    expect(scanCss(text)).toEqual([
      { kind: 'property', name: '--bg-0', line: 3 },
      { kind: 'class', name: 'btn', line: 7 },
      { kind: 'class', name: 'btn-primary', line: 7 },
      { kind: 'class', name: 'icon', line: 7 },
    ]);
  });
});

describe('normalizeJs', () => {
  it('ignores comments and whitespace', () => {
    expect(normalizeJs('// x\nconst a = 1; /* y */\n')).toBe(normalizeJs('const  a=1;'));
  });
});
