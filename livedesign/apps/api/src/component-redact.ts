// A main as a reader may see it (docs/specs/009-elements/components.md "Security and trust"): the same redaction a
// tab read gets. A Community visitor gets it without comment threads, their authors or the people on its actions;
// anyone but the owner without other people's comment author ids. Mains rarely carry any (Make Component drops
// threads and adders), but a main written through the api may, and resolve never draws them, so nothing is lost.

import { redactTabForCommunity } from '@liveworkspace/community/app';
import { copyWithoutPeople, ownIdIs, peopleForReader } from '@liveworkspace/api-kit/hidden-people';
import type { DesignComponent } from '@livedesign/design';
import { redactCommentAuthorIds } from './comments';

// `redactFor`: whose own comment author ids stay (every other is blanked); null keeps them all (the owner).
// `anonymous`: a reader with no identity (a link visitor in a frame), whose own are none: with `redactFor` null, every
// author id is blanked rather than kept.
// `role`: the reader's grant; a Viewer's reads no one else's account or guest id
// (docs/specs/013-workspace/share-roles.md "Ids a Viewer sees").
type MainReader = {
  community: boolean;
  redactFor: string | null;
  anonymous?: boolean;
  role?: string;
  // The mains go into a copy of the design, which keeps nothing to restore a hidden id from: ids are cleared, and no
  // placeholder is stored (share-roles.md "Ids a Viewer sees", "A copy").
  copy?: boolean;
};

export function mainsForReader(
  mains: readonly DesignComponent[],
  reader: MainReader,
): DesignComponent[] {
  if (reader.community) return mains.map((main) => redactTabForCommunity(main));
  const viewer = reader.redactFor;
  if (viewer === null && !reader.anonymous) return [...mains];
  return mains.map((main) => {
    const seen = { ...main, elements: redactCommentAuthorIds(main.elements, viewer) };
    return reader.copy
      ? copyWithoutPeople(seen, ownIdIs(viewer))
      : peopleForReader(seen, reader.role, viewer);
  });
}
