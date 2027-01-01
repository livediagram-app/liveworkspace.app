import { describeAuthRoutes } from '@liveworkspace/api-core/testing/auth-routes-suite';
import { readCookie } from '@liveworkspace/auth-client/app-auth';
import { safeReturnPath } from '@liveworkspace/auth-client/return-path';
import { vi } from 'vitest';
import type { Env } from '../types';

const reportSignIn = vi.fn(async (_env: Env, _userId: string) => null);
vi.mock('../telemetry', async (actual) => ({
  ...(await actual<typeof import('../telemetry')>()),
  reportSignIn: (env: Env, userId: string) => reportSignIn(env, userId),
}));

import { handleAuth } from './workspace';

// The sign-in round trip every app has (liveworkspace/docs/specs/003-accounts/sign-in.md), over livepeople's cookies.
describeAuthRoutes({
  item: 'person',
  handleAuth,
  readCookie,
  safeReturnPath: (path) => safeReturnPath(path, '/explorer/home'),
  reportSignIn,
  C: 'lpeople',
});
