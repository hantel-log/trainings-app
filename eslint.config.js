import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

const VERBOTEN_UEBERALL = [
  {
    selector: "MemberExpression[object.callee.property.name='toISOString']",
    message: 'Liefert nachts den falschen Tag. lokalerTag() aus src/regeln/datum.ts nutzen.',
  },
  {
    selector: "JSXAttribute[name.name='dangerouslySetInnerHTML'], MemberExpression[property.name='innerHTML']",
    message: 'Kein HTML aus Eingaben oder Importen einsetzen.',
  },
];

export default defineConfig(
  globalIgnores(['dist', 'dev-dist', 'private', 'test-results', 'playwright-report']),
  js.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    extends: [tseslint.configs.recommendedTypeChecked],
    languageOptions: { parserOptions: { projectService: true } },
    rules: { 'no-restricted-syntax': ['error', ...VERBOTEN_UEBERALL] },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    extends: [reactHooks.configs.flat.recommended],
  },
  {
    // Reine Rechenlogik: keine Datenbank, keine Oberfläche, keine Uhr.
    files: ['src/regeln/**/*.ts'],
    ignores: ['**/*.test.ts'],
    rules: {
      'no-restricted-globals': ['error', 'window', 'document', 'navigator', 'localStorage', 'indexedDB'],
      'no-restricted-imports': ['error', { patterns: ['dexie', 'preact*', '**/daten/**', '**/ansichten/**', '**/bausteine/**'] }],
      'no-restricted-syntax': [
        'error',
        ...VERBOTEN_UEBERALL,
        {
          selector: "CallExpression[callee.object.name='Date'][callee.property.name='now'], NewExpression[callee.name='Date'][arguments.length=0]",
          message: 'Das heutige Datum kommt als Parameter.',
        },
      ],
    },
  },
);
