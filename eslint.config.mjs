/*
 * Der Linter: liest den Code, ohne ihn auszuführen.
 *
 * Wie in den anderen Apps: `js.configs.recommended` und darüber eine Handvoll Regeln für Fehler, die man an
 * der Form erkennt – eine Variable, die nach einem Umbau niemand mehr liest, ein `==`. Kein Stilregelwerk.
 */
import js from '@eslint/js';

const gemeinsam = { console: 'readonly', setTimeout: 'readonly', clearTimeout: 'readonly', setInterval: 'readonly', clearInterval: 'readonly', URL: 'readonly', fetch: 'readonly', AbortController: 'readonly', globalThis: 'readonly', performance: 'readonly' };

export default [
  { ignores: ['node_modules/**'] },
  js.configs.recommended,
  {
    files: ['js/**/*.js', 'sw.js'],
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: 'module',
      // Browser und Service Worker – von Hand, damit sichtbar bleibt, was die App wirklich anfasst.
      globals: {
        ...gemeinsam, window: 'readonly', document: 'readonly', navigator: 'readonly', location: 'readonly', history: 'readonly',
        localStorage: 'readonly', sessionStorage: 'readonly', Request: 'readonly', Response: 'readonly', TextDecoder: 'readonly', caches: 'readonly', atob: 'readonly', self: 'readonly',
        requestAnimationFrame: 'readonly', cancelAnimationFrame: 'readonly',
      },
    },
  },
  {
    files: ['tests/**/*.mjs', 'werkzeug/**/*.mjs', 'eslint.config.mjs'],
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: 'module',
      // Tests und Werkzeuge laufen in Node; was in page.evaluate steht, läuft im Browser.
      globals: { ...gemeinsam, process: 'readonly', Buffer: 'readonly', window: 'readonly', document: 'readonly', localStorage: 'readonly', location: 'readonly', navigator: 'readonly', caches: 'readonly', Event: 'readonly', MutationObserver: 'readonly' },
    },
  },
  {
    rules: {
      'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none', ignoreRestSiblings: true }],
      'no-fallthrough': 'error',
      eqeqeq: ['error', 'always'],
      'no-cond-assign': ['error', 'always'],
      'no-dupe-keys': 'error',
      'no-undef': 'error',
    },
  },
];
