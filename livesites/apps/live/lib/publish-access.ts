// Who may open the Publish panel, and what it is to them (docs/specs/040-publishing/publishing.md "Who may publish"):
// the one rule, read by the corner card's button (editor-view-bars.tsx) and the command menu (useEditorCommands.ts).
// Opening the panel and being able to publish are two answers. Presentation only: the api decides every door from the
// grant (apps/api/src/publish/publish-routes.ts), and this never offers what it would refuse.
import type { AccessLevel } from '@livesites/api-schema';
import type { PublishStatus } from '@livesites/api-schema/publish';

export type PublishAccess = {
  /** Sees the button and may open the panel: an Editor or a Participant, on a site the cloud holds. */
  open: boolean;
  /** Holds an Editor's place, so the button says Publish (a guest is asked to sign in once inside). */
  publish: boolean;
  /** An Editor's Offline site: Publish in its place, opening the gate that syncs it first. */
  gated: boolean;
};

export function publishAccess(session: {
  hydrated: boolean;
  siteId: string | null | undefined;
  isOffline: boolean;
  level: AccessLevel;
  /** The one tab a link opens: a publish is the whole site's, so the api answers such a link nothing. */
  tabScope: string | null | undefined;
}): PublishAccess {
  const { hydrated, siteId, isOffline, level, tabScope } = session;
  const here = hydrated && !!siteId && !tabScope;
  const editor = level === 'edit';
  return {
    open: here && !isOffline && (editor || level === 'participate'),
    publish: here && !isOffline && editor,
    gated: here && isOffline && editor,
  };
}

/** What the panel is to this person: theirs to publish from, a guest Editor's to sign in from, or one to read. */
export type PublishMode = 'publish' | 'sign-in' | 'read';

/** `editor` is the session's `publish` answer; the server's `can` decides within it. */
export function publishMode(status: PublishStatus | null, editor: boolean): PublishMode {
  if (!editor) return 'read';
  if (!status) return 'publish';
  if (!status.can.signedIn) return 'sign-in';
  return status.can.publish ? 'publish' : 'read';
}

/** The status as someone who only reads it is shown it: nothing to press, and a custom domain only once it is Live.
 *  The api sends a Participant no more; this holds for a session whose role has just gone, before the next read. */
export function readerStatus(status: PublishStatus): PublishStatus {
  return {
    ...status,
    can: { ...status.can, publish: false, manage: false },
    domain: status.domain?.state === 'live' ? status.domain : null,
  };
}
