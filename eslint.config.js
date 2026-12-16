import js from '@eslint/js'
import tseslint from 'typescript-eslint'
import reactHooks from 'eslint-plugin-react-hooks'
import jsxA11y from 'eslint-plugin-jsx-a11y'
import globals from 'globals'

/**
 * Flat ESLint config.
 *
 * TypeScript catches types, not behaviour: it cannot see a missing hook
 * dependency, a conditional hook, a click handler on a static element or a
 * focusable element behind `aria-hidden`. Those are exactly the bug classes this
 * codebase still has, so the rules that matter here are react-hooks and
 * jsx-a11y rather than stylistic preference.
 */
export default tseslint.config(
  {
    ignores: ['dist/**', 'node_modules/**', '.smoke/**', '.prerender/**', 'coverage/**', 'public/**'],
  },

  js.configs.recommended,
  ...tseslint.configs.recommended,

  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: {...globals.browser, ...globals.node},
    },
    plugins: {
      'react-hooks': reactHooks,
      'jsx-a11y': jsxA11y,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      ...jsxA11y.flatConfigs.recommended.rules,

      // Underscore-prefixed args are intentional (interface stubs, mock params).
      '@typescript-eslint/no-unused-vars': [
        'error',
        {argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_'},
      ],
      '@typescript-eslint/no-explicit-any': 'error',
      'no-console': ['warn', {allow: ['warn', 'error', 'info']}],
      eqeqeq: ['error', 'smart'],
    },
  },

  {
    files: ['tests/**/*.{ts,mjs}', 'scripts/**/*.mjs', '*.config.ts'],
    languageOptions: {globals: {...globals.node}},
    rules: {
      // Tests spy on the console and build fixtures in ways app code must not.
      'no-console': 'off',
    },
  },

  {
    files: ['server/**/*.ts', 'functions/**/*.ts', 'api/**/*.ts'],
    rules: {
      // Server logging is structured and intentional.
      'no-console': 'off',
    },
  },
)
