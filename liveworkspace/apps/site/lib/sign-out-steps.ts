// The steps of signing out of liveworkspace.app (session.ts `signOut`). First, while the session still holds, this
// browser's phone notifications on liveworkspace.app are forgotten (push.md "Signing out"). Last, with the session
// ended, the browser extension is told (extension.md "Talking to the sites").

import { tellExtension } from '@liveworkspace/auth-client/extension-sign-out';
import { forgetPushDevice, sessionPushRemover } from '@liveworkspace/auth-client/push-sign-out';
import { call } from './accounts';

/** Resolves false when the API refused. */
export async function endSession(): Promise<boolean> {
  await forgetPushDevice(sessionPushRemover());
  const result = await call('/sign-out', {});
  if (result.ok) await tellExtension();
  return result.ok;
}
