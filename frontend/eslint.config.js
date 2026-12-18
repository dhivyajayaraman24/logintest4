import javascript from '@eslint/js';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';

export default [
  { ignores: ['dist/', 'coverage/'] },
  javascript.configs.recommended,
  {
    files: ['src/**/*.jsx'],
    ...react.configs.flat['jsx-runtime'],
    languageOptions: {
      ...react.configs.flat['jsx-runtime'].languageOptions,
      globals: globals.browser,
    },
    plugins: { react, 'react-hooks': reactHooks },
    rules: {
      ...react.configs.flat['jsx-runtime'].rules,
      ...reactHooks.configs.flat.recommended.rules,
      'react/jsx-uses-vars': 'error',
    },
  },
  {
    files: ['**/*.test.cjs'],
    languageOptions: {
      globals: { ...globals.browser, ...globals.jest },
    },
  },
];
