'use client';

// The editor's one Start a Call Here host (liveworkspace/docs/specs/004-index/item-calls.md): mounted beside the
// editor, it names the open item to the calls' store (read once, then on the room's word only), names this tab for the
// call's Open Item, puts Meetings in Tools (Collaborate) as a screen of its own (Work Tracker 1670), and holds the Start
// a Call popover that Call and Meetings' Start New Meeting open (Work Tracker 1470). Nothing at all for a session that
// can't call (Offline, an embed, the Community, livehuddle's own Spaces): no read, no button, no row. Meetings' screen
// and the popover each load on their first open.
import { lazy, Suspense, useEffect, useMemo } from 'react';
import type { App, ShareAccess } from '@liveworkspace/index-client';
import { SkeletonRows, lucideGlyph } from '@liveworkspace/ui';
import { lucideVideo } from '@liveworkspace/icons/lucide';
import type { ChromeToolsItem } from '../chrome/ChromeToolsMenu';
import { usePublishToolsItems } from '../chrome/tools-door';
import { resetCallChooser, useCallChooser } from './call-chooser-store';
import { setCallSource, useItemCalls } from './item-call-store';
import { loadStartCallPopover } from './start-call-chunk';
import { ITEM_CALLS_READ_MAX } from '@liveworkspace/index-client';
import { nameItemTab } from '@liveworkspace/index-client/browser';

const MeetingsScreen = lazy(() =>
  import('./MeetingsScreen').then((m) => ({ default: m.MeetingsScreen })),
);

const StartCallPopover = lazy(() =>
  loadStartCallPopover().then((m) => ({ default: m.StartCallPopover })),
);

const MeetingsIcon = lucideGlyph(lucideVideo, 16);

/** Whether this session may see calls at all: an item on the server, in the app's own editor. */
export function canCall(session: {
  offline?: boolean;
  embed?: boolean;
  community?: boolean;
}): boolean {
  return !session.offline && !session.embed && !session.community;
}

export function ItemCallHost({
  app,
  itemId,
  title,
  share = null,
  signedIn,
  enabled,
}: {
  app: App;
  // The open item, null until it is known.
  itemId: string | null;
  title: string;
  // The link it was opened through, so the calls read with the same access the editor holds.
  share?: ShareAccess | null;
  // An account: may start a call. A guest through a link joins only.
  signedIn: boolean;
  // canCall(...) for this session.
  enabled: boolean;
}) {
  const live = enabled && itemId && app !== 'livehuddle' ? itemId : null;
  const code = share?.code ?? null;
  // A password-protected link's password, sent with the read as every other read of the session sends it.
  const password = share?.password ?? null;

  useEffect(() => {
    if (!live) return;
    nameItemTab(live);
  }, [live]);

  useEffect(() => {
    setCallSource(
      live
        ? {
            app,
            id: live,
            title,
            share: code ? (password ? { code, password } : { code }) : null,
            canStart: signedIn,
          }
        : null,
    );
  }, [live, app, title, code, password, signedIn]);

  useEffect(
    () => () => {
      setCallSource(null);
      resetCallChooser();
    },
    [],
  );
  // Another item (or none) closes a popover left open for the last one.
  useEffect(() => resetCallChooser, [live]);
  const chooser = useCallChooser();
  // The meetings on Meetings' icon, from the read the Call button already holds: none until it lands, and no read of
  // its own (footer-tools-menu.md "Marks on an icon").
  const meetingCount = useItemCalls().read?.meetings.length ?? 0;

  const rows = useMemo<readonly ChromeToolsItem[]>(
    () =>
      live
        ? [
            {
              id: 'meetings',
              count: {
                value: meetingCount,
                one: 'meeting',
                many: 'meetings',
                cap: ITEM_CALLS_READ_MAX,
              },
              group: 'collaborate',
              label: 'Meetings',
              description: 'Calls about it, with their summaries and actions.',
              icon: <MeetingsIcon />,
              // Pressing it opens `view` inside Tools, never this.
              onSelect: () => undefined,
              view: (ctx) => (
                // Its rows' shape while the screen's code loads (footer-tools-menu.md "Skeletons").
                <Suspense
                  fallback={
                    <SkeletonRows
                      label="Loading meetings"
                      rows={4}
                      lead="disc"
                      className="px-4 pt-3"
                    />
                  }
                >
                  <MeetingsScreen ctx={ctx} />
                </Suspense>
              ),
            },
          ]
        : [],
    [live, meetingCount],
  );
  usePublishToolsItems('item-meetings', rows);

  if (!live) return null;
  return (
    <>
      {chooser.open && signedIn ? (
        <Suspense fallback={null}>
          <StartCallPopover anchor={chooser.anchor} />
        </Suspense>
      ) : null}
    </>
  );
}
