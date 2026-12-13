// Shared lint rules for every EchiDNA repo (lifted from eDNALabel eslint.config.js).
// Every function, method, class, exported constant and typedef has a JSDoc block with a
// description; every parameter, property and return value has a type and a description;
// exported functions carry @example; functions that throw carry @throws.
// Only exemption: callbacks passed straight to the test runner (describe/it/test/hooks).
// Apps: `export default createEslintConfig({ ignores: ['public/**'] });`
import js from '@eslint/js';
import jsdoc from 'eslint-plugin-jsdoc';
import globals from 'globals';

/** Test-runner functions whose direct callback arguments need no JSDoc. */
const RUNNER = '/^(describe|it|test|bench|beforeEach|afterEach|beforeAll|afterAll)$/';

/** Selector for a callback passed directly to a test-runner call (also `it.each(...)`, `test.skip`). */
const RUNNER_CALLBACK = [
  `CallExpression[callee.name=${RUNNER}]`,
  `CallExpression[callee.object.name=${RUNNER}]`,
  `CallExpression[callee.callee.object.name=${RUNNER}]`,
];

/** Paths no EchiDNA repo lints. */
export const DEFAULT_IGNORES = Object.freeze([
  'node_modules/**',
  'dist/**',
  'coverage/**',
  'test-results/**',
  'playwright-report/**',
  'notes/**',
  'docs/**',
  '.wrangler/**',
]);

/**
 * Builds a require-jsdoc context for a function node type that skips test-runner callbacks.
 *
 * @param {string} nodeType - ESTree node type, e.g. 'ArrowFunctionExpression'.
 * @returns {string} esquery selector matching that node type except runner callbacks.
 */
function exceptRunnerCallbacks(nodeType) {
  const parents = RUNNER_CALLBACK.map(
    /**
     * Joins one runner-call selector with the function node type as its direct child.
     *
     * @param {string} call - esquery selector for a test-runner call expression.
     * @returns {string} Child selector `call > nodeType`.
     */
    (call) => `${call} > ${nodeType}`,
  ).join(', ');
  return `${nodeType}:not(${parents})`;
}

/**
 * Builds the flat eslint config shared by every EchiDNA repo.
 *
 * @param {{ ignores?: string[] }} [options] - Extra ignore globs for this repo.
 * @returns {Array<Record<string, unknown>>} Flat config array.
 * @example
 * export default createEslintConfig({ ignores: ['public/**'] });
 */
export function createEslintConfig(options = {}) {
  return [
    { ignores: [...DEFAULT_IGNORES, ...(options.ignores ?? [])] },
    js.configs.recommended,
    jsdoc.configs['flat/recommended-typescript-flavor-error'],
    {
      languageOptions: {
        ecmaVersion: 'latest',
        sourceType: 'module',
        globals: { ...globals.browser, ...globals.node, ...globals.serviceworker },
      },
      settings: { jsdoc: { mode: 'typescript' } },
      rules: {
        'jsdoc/require-jsdoc': [
          'error',
          {
            publicOnly: false,
            require: {
              FunctionDeclaration: true,
              MethodDefinition: true,
              ClassDeclaration: true,
              ClassExpression: true,
              ArrowFunctionExpression: false,
              FunctionExpression: false,
            },
            contexts: [
              exceptRunnerCallbacks('ArrowFunctionExpression'),
              exceptRunnerCallbacks('FunctionExpression'),
              'ExportNamedDeclaration > VariableDeclaration',
              'Program > VariableDeclaration:has(ObjectExpression, ArrayExpression)',
            ],
            checkConstructors: true,
            checkGetters: true,
            checkSetters: true,
            exemptEmptyFunctions: false,
          },
        ],
        'jsdoc/require-description': ['error', { contexts: ['any'], checkConstructors: true }],
        'jsdoc/tag-lines': ['error', 'any', { startLines: 1 }],
        'jsdoc/require-param': ['error', { checkDestructuredRoots: true }],
        'jsdoc/require-param-type': 'error',
        'jsdoc/require-param-description': 'error',
        'jsdoc/require-returns': ['error', { forceReturnsWithAsync: true }],
        'jsdoc/require-returns-type': 'error',
        'jsdoc/require-returns-description': 'error',
        'jsdoc/require-property': 'error',
        'jsdoc/require-property-type': 'error',
        'jsdoc/require-property-description': 'error',
        'jsdoc/require-property-name': 'error',
        'jsdoc/require-example': ['error', { contexts: ['ExportNamedDeclaration > FunctionDeclaration'] }],
        'jsdoc/require-throws': 'error',
        'jsdoc/no-undefined-types': 'error',
        'jsdoc/check-types': 'error',
        'jsdoc/valid-types': 'error',
        'jsdoc/reject-any-type': 'error',
        'jsdoc/no-restricted-syntax': [
          'error',
          {
            contexts: [
              {
                comment: 'JsdocBlock:has(JsdocTag[tag="typedef"]:has(JsdocTypeObject))',
                message:
                  'Object typedefs use `@typedef {object} Name` plus one `@property {type} name - description` per field.',
              },
            ],
          },
        ],
        'no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
        // CI runs on Linux: machine-specific absolute paths break it. Resolve from import.meta.url.
        'no-restricted-syntax': [
          'error',
          {
            selector: 'Literal[value=/^[A-Za-z]:[\\\\/]/]',
            message: 'No absolute drive paths; resolve with new URL(relative, import.meta.url).',
          },
          {
            selector: 'TemplateElement[value.raw=/^[A-Za-z]:[\\\\/]/]',
            message: 'No absolute drive paths; resolve with new URL(relative, import.meta.url).',
          },
        ],
      },
    },
  ];
}

export default createEslintConfig();
