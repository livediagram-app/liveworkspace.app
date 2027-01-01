import { defineConfig } from 'oxlint';
import config from '@liveworkspace/oxlint-config';

export default defineConfig({
  ...config,
  overrides: [
    ...(config.overrides ?? []),
    {
      // The e2e/ Playwright smoke suite isn't
      // React: Playwright's fixture API takes a param literally named `use`, which the hooks rule
      // misreads as a hook call. Scope that rule off for the suite (the specs never touch React).
      files: ['e2e/**/*.ts'],
      rules: { 'react/rules-of-hooks': 'off' },
    },
  ],
});
