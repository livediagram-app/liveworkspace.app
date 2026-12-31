// The id Google Drive knows the reader's own space by (liveworkspace/docs/specs/003-accounts/own-space.md): an ordinary
// space's own, or the one made from their account while it is still the My Work it was.
import { myWorkId } from '@liveworkspace/api-schema/my-work';
import { spacesHere } from '@liveworkspace/ui/own-space';

export const ownSpaceId = (viewerId: string | null): string | null =>
  spacesHere().own?.id ?? (viewerId === null ? null : myWorkId(viewerId));
