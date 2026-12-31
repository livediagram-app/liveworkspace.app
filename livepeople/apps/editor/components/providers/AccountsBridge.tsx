'use client';

import { createAccountsBridge } from '@liveworkspace/workbench/components/providers/accounts-bridge';
import { readSignedInHint } from '@/lib/signed-in-hint';

export const AccountsBridge = createAccountsBridge({
  readSignedInHint,
  pictureSavedAtKey: 'livepeople:v2:picture-setting-saved-at',
  // Nothing of the account's is kept in the browser: a person is read from the server each time.
  forgetAccount: async () => {},
});
