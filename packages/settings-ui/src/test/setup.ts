import { afterEach } from 'vitest';
import { cleanup, configure } from '@testing-library/react';

// A find waits one second. A panel or a dialog that loads on demand (Upgrade to Pro is two loads, one after the other)
// can take longer than that on a busy CI runner, so it waits up to four, inside the five a test has, or ten under
// coverage, inside its thirty (docs/ci.md "Speed budgets"). It still ends the moment what it looks for is there.
configure({ asyncUtilTimeout: process.env.LIVEWORKSPACE_COVERAGE ? 10_000 : 4_000 });

afterEach(() => {
  cleanup();
  try {
    localStorage.clear();
  } catch {
    // jsdom always has storage; a guard for other environments.
  }
});
