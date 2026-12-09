// Who sees "Made with <app>" in an editor (liveworkspace/docs/specs/022-interface-design/made-with.md "Who sees it"):
// the share view's and the embed's visitors, never the item's own people. Every editor asks this one rule.

export type MadeWithSession = {
  /** The item is this session's own (its owner). */
  isOwner: boolean;
  /** The share code that let the session in; null when it came by its own access (the owner, a joined member). */
  shareCode: string | null;
  /** A Community post's public link, a viewing surface for everyone. */
  community: boolean;
  /** Signed in to a liveworkspace account (a guest is not). */
  signedIn: boolean;
  /** The session may edit the whole item (an Editor). */
  canEdit: boolean;
  /** The item's team, when it is in one. */
  teamId: string | null;
  /** The teams the signed-in person is in. */
  teamIds: readonly string[];
};

/** Whether the session sees the badge: it came by a link (a share code or the Community), and it is not a signed-in
 *  Editor or a member of the item's team. The owner and anyone who opened it by their own access are in the editor
 *  itself, which never shows it. */
export function showsMadeWith(s: MadeWithSession): boolean {
  if (s.isOwner) return false;
  if (s.shareCode === null && !s.community) return false;
  if (!s.signedIn) return true;
  if (s.canEdit) return false;
  return s.teamId === null || !s.teamIds.includes(s.teamId);
}
