import { describeRoomSession } from '@liveworkspace/api-core/testing/room-session-suite';
import { newSessionAttachment, readSessionAttachment, verifiedSessionOf } from './room-session';

// A room session as this app's headers and attachment carry it.
describeRoomSession({
  item: 'document',
  newSessionAttachment,
  readSessionAttachment,
  verifiedSessionOf,
  adder: false,
});
