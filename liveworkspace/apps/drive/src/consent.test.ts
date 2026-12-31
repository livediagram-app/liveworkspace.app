// The consent's addresses (liveworkspace/docs/specs/005-drive/drive.md "Connecting").
import { describe, expect, it } from 'vitest';
import { safeReturnTo } from './consent';
import type { Env } from './env';

const env = {
  ENVIRONMENT: 'development',
  DRIVE_PUBLIC_URL: 'http://localhost:3000',
} as unknown as Env;

describe('safeReturnTo', () => {
  it('keeps liveworkspace’s pages and this environment’s apps', () => {
    expect(safeReturnTo(env, '/explorer?tab=1')).toBe('http://localhost:3000/explorer?tab=1');
    expect(safeReturnTo(env, 'http://localhost:3100/live/document/1')).toBe(
      'http://localhost:3100/live/document/1',
    );
  });

  it('sends anything else to the Explorer', () => {
    for (const bad of [
      'https://evil.test/',
      '//evil.test/x',
      'javascript:alert(1)',
      'http://u:p@localhost:3000/',
      42,
      '',
    ]) {
      expect(safeReturnTo(env, bad)).toBe('http://localhost:3000/explorer/people?at=drive');
    }
    expect(
      safeReturnTo({ ...env, ENVIRONMENT: 'production' } as Env, 'http://localhost:3100/'),
    ).toBe('http://localhost:3000/explorer/people?at=drive');
  });
});
