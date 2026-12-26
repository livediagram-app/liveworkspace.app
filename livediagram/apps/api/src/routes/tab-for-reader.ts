// A tab as one reader may see it, for every route that hands a whole tab to a reader: the tab read and a changeset's
// before tab (docs/specs/024-agents/agent-changesets.md "Revert"). Other people's comment author ids are blanked for
// anyone but the document's owner, who sees everything: a visitor only ever sees their OWN author id (so they can
// delete their own), never another participant's owner id, the same anti-claim posture as redactOwner on the
// document. A Community visitor gets the board without its conversation or its people
// (docs/specs/025-community/community.md, @liveworkspace/community/app redact.ts), nor which other item a connected
// tab stands for (connected-tabs.md). A Viewer reads names, not other people's ids (share-roles.md "Ids a Viewer
// sees"), and nobody below Editor the text of the files a tab was drawn from (diagram-sources.md "Who reads the files'
// text").
import { redactTabForCommunity } from '@liveworkspace/community/app';
import { peopleForReader } from '@liveworkspace/api-kit/hidden-people';
import { tabWithSourcesHeldBack, type Tab } from '@livediagram/document';
import { redactCommentAuthorIds } from '../comments';
import type { ShareRole } from '@liveworkspace/api-schema/share-links';

type Reader = {
  // The resolved caller, or null for a link visitor with no identity (docs/specs/015-api/api.md), who reads only
  // their share's view.
  owner: string | null;
  documentOwnerId: string;
  grant: { role: ShareRole; community: boolean };
};

export function tabForReader<T extends Pick<Tab, 'elements'>>(tab: T, reader: Reader): T {
  if (reader.owner === reader.documentOwnerId) return tab;
  if (reader.grant.community) return { ...redactTabForCommunity(tab), connection: undefined };
  const seen = peopleForReader(
    { ...tab, elements: redactCommentAuthorIds(tab.elements, reader.owner) },
    reader.grant.role,
    reader.owner,
  );
  return reader.grant.role === 'edit' ? seen : tabWithSourcesHeldBack(seen, seen.elements);
}
