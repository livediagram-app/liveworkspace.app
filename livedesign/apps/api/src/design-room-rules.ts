// What a hello frame may put in the presence roster, what a reconnecting client is sent, and the room's flood cap:
// @liveworkspace/api-core's rules (room-rules.ts), bound to this app's colours and names.

import { createHelloPresence, claimedName } from '@liveworkspace/api-core/room-rules';
import { isProfilePictureUrl } from '@liveworkspace/sites/picture';
import { isSafeColourValue } from '@livedesign/design';

export {
  MAX_TAB_ID_LEN,
  admitFrame,
  resolveCatchup,
  type LoggedOp,
} from '@liveworkspace/api-core/room-rules';

/** The presence the room stores for a session. */
export const helloPresence = createHelloPresence({
  nameOf: claimedName,
  isSafeColour: isSafeColourValue,
  isPictureUrl: isProfilePictureUrl,
  logsRefused: (picture) => typeof picture === 'string' && picture !== '',
});
