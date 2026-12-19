// Importing the jitless module turns Zod's code generation off for everything built after it
// (docs/specs/016-platform/trusted-types.md "Third parties"); the editor's entry, assist.ts, imports it first.
import { config } from 'zod';
import { describe, expect, it } from 'vitest';
import './zod-jitless';

describe('zod-jitless', () => {
  it('sets Zod jitless', () => {
    expect(config().jitless).toBe(true);
  });
});
