// Whether this browser is probably signed in, answered before the first token request does
//, from
// the readable hint the api sets beside the session's refresh cookie. It only picks a default (where
// a new site is saved, whether to ask for the session at all); every request still
// authenticates the real way.

import { signedInHintOf } from '@livepeople/api-schema';

export function readSignedInHint(cookie: string = readCookie()): boolean {
  return signedInHintOf(cookie) === true;
}

function readCookie(): string {
  return typeof document === 'undefined' ? '' : document.cookie;
}
