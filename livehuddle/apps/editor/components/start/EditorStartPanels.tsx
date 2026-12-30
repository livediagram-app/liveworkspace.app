'use client';

import { lazyPanel } from '@liveworkspace/ui/lazy-panel';
import { usePreloadWhileLoading } from '@liveworkspace/workbench/components/start/usePreloadWhileLoading';
import type { TemplateStartMode } from '@/components/start/start-template-items';
import { useEditorContext } from '@/app/document/[id]/EditorContext';
import { EmptyCanvasBanner } from '@/components/canvas/EmptyCanvasBanner';
import { showsEmptyCanvasCard } from '@/components/canvas/empty-canvas-card';
import { roleGates } from '@/lib/editor-capabilities';
import { StartAgainTray } from '@liveworkspace/workbench/components/start/StartAgainTray';
import { startClosedKey } from '@/components/start/start-closed-key';
import { StartViewTransition } from '@liveworkspace/workbench/components/start/StartViewTransition';
import { useTemplatePickMove } from '@/components/start/useTemplatePickMove';
import { startMeeting } from '@/lib/meeting/meeting-actions';
import { meetingRoom } from '@/lib/meeting/meeting-room';
import { track } from '@/lib/telemetry';

// The template starts (docs/specs/007-editor/start-diagramming.md) carry every template's preview: loaded the first time
// an empty tab offers one, never on the editor's first load.
const StartFromTemplates = lazyPanel(
  'StartFromTemplates',
  () => import('@/components/start/StartFromTemplates').then((m) => m.StartFromTemplates),
  { onFail: 'throw' },
);

// What an empty tab shows once it lands, fetched while the active tab loads (per-tab-storage.md "No blank gap before
// the start"), so the tab loader hands straight over to it.
const EDITOR_START = [StartFromTemplates];
const NO_START: [] = [];

// What an empty tab shows in the canvas's place: an editor's template start, or the empty-canvas card. Always mounted, so the template-pick handoff
// (useTemplatePickMove) keeps watching the tab.
export function EditorStartPanels() {
  const ctx = useEditorContext();
  const { hydrated, embedMode, pendingDraw, activeTab, isReadOnly } = ctx;
  // A connected tab is empty but shows its own page, never a start (connected-tabs.md "How it looks").
  const connected = ctx.activeTabConnected;
  // A tab whose content has not landed is an empty placeholder: it shows the tab loader (or its error card), never a
  // start or the empty-canvas card (docs/specs/006-document/per-tab-storage.md "No start over a loading tab").
  const tabReady = ctx.activeTabLoadState === 'ready';
  usePreloadWhileLoading(
    ctx.activeTabLoadState === 'loading',
    isReadOnly ? NO_START : EDITOR_START,
  );
  // Empty-canvas hint (docs/specs/007-editor/new-document-route.md "The empty-canvas hint"): a card in the middle of
  // the canvas while the active tab has no elements. Not dismissible: it goes once there's content. The sign-in nudge
  // sits at the bottom, clear of it, so the two show together.
  const showEmptyCanvasBanner = showsEmptyCanvasCard({
    hydrated: hydrated && !connected && tabReady,
    embed: embedMode,
    drawToolArmed: !!pendingDraw,
    elementCount: activeTab.elements.length,
  });
  // An editor's empty tab: its template start (docs/specs/007-editor/start-diagramming.md).
  // A template picked from a start screen on a document /new just made goes to its default folder
  // (docs/specs/013-workspace/default-folders.md "A template picked after creation").
  const moveOnTemplatePick = useTemplatePickMove({
    documentId: ctx.documentId,
    tabId: activeTab.id,
    tabHasContent: activeTab.elements.length > 0,
  });
  // Its template start (docs/specs/007-editor/start-diagramming.md "When it shows"): to someone who can edit, while
  // the tab is empty, outside an embed, with no draw tool armed. Making a board from a template is an Editor's
  // (docs/specs/013-workspace/share-roles.md), read from `can`.
  const templateStart: TemplateStartMode | null =
    hydrated &&
    tabReady &&
    !connected &&
    !embedMode &&
    roleGates(ctx.can, false).shape &&
    !pendingDraw &&
    activeTab.elements.length === 0
      ? 'workshop'
      : null;
  return (
    <>
      {/* One View Transition around the start, so it turns in place. */}
      <StartViewTransition>
        {/* Empty-canvas hint (docs/specs/007-editor/new-document-route.md): a calm card in the
      middle of an empty canvas, so a blank document reads as intentionally blank. */}
        {/* An editor's empty tab offers its template start, in
      the card's place (docs/specs/007-editor/start-diagramming.md). */}
        {templateStart ? (
          <>
            <StartFromTemplates
              key={`${activeTab.id}:${templateStart}`}
              mode={templateStart}
              tabId={activeTab.id}
              onTemplate={(kind) => {
                void ctx.chooseTemplate(kind);
                moveOnTemplatePick(kind);
                // A Space started, set against Start a Meeting (meetings.md "Telemetry").
                track('Canvas', 'Used', 'SpaceStart');
              }}
              // The × lands the blank's Avatar Pad, uncounted: a close is no pick
              // (docs/specs/009-elements/avatar-pad.md "Every Space and blank tab has one").
              onStartBlank={(kind) => {
                void ctx.chooseTemplate(kind, { counted: false });
                track('Canvas', 'Used', 'SpaceStart');
              }}
              // Start a Meeting (docs/specs/012-collaboration/meetings.md "Starting a Meeting"): the person's room
              // behind it, the tab set to open as a Meeting, and its Meeting open at once.
              onStartMeeting={() => {
                void ctx.chooseTemplate(meetingRoom(), { counted: false, behindMeeting: true });
                ctx.setTabOpensAs('meeting');
                startMeeting(activeTab.id);
              }}
            />
            {/* Closed, it can be brought back from the palette tray (StartAgainTray). */}
            <StartAgainTray
              key={`tray:${activeTab.id}:${templateStart}`}
              closedKey={startClosedKey(activeTab.id, templateStart)}
              tabName={activeTab.name}
            />
          </>
        ) : showEmptyCanvasBanner ? (
          <EmptyCanvasBanner
            key={activeTab.id}
            tabId={activeTab.id}
            tabName={activeTab.name}
            readOnly={isReadOnly}
          />
        ) : null}
      </StartViewTransition>
    </>
  );
}
