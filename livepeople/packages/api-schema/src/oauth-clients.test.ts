import { describe, expect, it } from 'vitest';
import { CLI_CLIENT_ID, CLI_CLIENT_NAME } from './oauth-clients';

// The user codes are tested in @liveworkspace/api-kit.

describe('the CLI client', () => {
  it('is a fixed id and name', () => {
    expect(CLI_CLIENT_ID).toBe('livepeople-cli');
    expect(CLI_CLIENT_NAME).toBe('livepeople CLI');
  });
});
