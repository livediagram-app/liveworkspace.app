import { ViewZoomControls } from '@/components/canvas/view-readers';
import { votesSpentBy } from '@livediagram/document';
import { participantKey } from '@/lib/identity';
import type { useVoteReviewOpener } from '@liveworkspace/workbench/hooks/canvas/useVoteReviewOpener';
import { OffscreenContentHint } from '@liveworkspace/workbench/components/canvas/OffscreenContentHint';
import {
  sessionStripTools,
  stripCanStart,
  usePublishSessionTools,
} from '@/components/canvas/SessionClusterStrip';
import { PinnedToolsStrip } from '@liveworkspace/workbench/components/chrome/PinnedToolsStrip';
import { usePublishToolsMode } from '@liveworkspace/workbench/components/chrome/tools-bar-store';
import { ThemeStrip } from '@liveworkspace/workbench/components/canvas/ThemeStrip';
import { usePublishClusterTools } from '@liveworkspace/workbench/components/chrome/cluster-tools';
import {
  layersClusterTool,
  tidyUpClusterTool,
  useMagnifierClusterTool,
} from '@/components/canvas/corner-tools';
import { tidyUpOffered } from '@/components/canvas/tidy-up-actions';
import { UndoRedoClusterStrip } from '@liveworkspace/workbench/components/canvas/UndoRedoClusterStrip';
import { atLeastInset } from '@livediagram/ui';
import { PHONE_TOOLBAR_ITEMS } from '@/components/chrome/phone-toolbar-items';
import { PHONE_CLUSTER_BUTTON_WIDTH } from '@/components/chrome/phone-toolbar-items';
import { collaborateClusterTool } from '@liveworkspace/workbench/components/canvas/CollaborateClusterButton';
import { kindCounts } from '@liveworkspace/workbench/components/panels/collaborate/collaborate-model';
import { toSurfacePx, uiScaleStyle } from '@liveworkspace/workbench/lib/ui-scale';
import type { CanvasChromeProps } from './CanvasChrome.types';

type CanvasCornerClusterProps = {
  props: CanvasChromeProps;
  // What CanvasChrome works out once and shares with the rest of its chrome.
  stripTools: ReturnType<typeof sessionStripTools>;
  voteButtonRef: ReturnType<typeof useVoteReviewOpener>;
  panelsOn: { layers: boolean; collaborate: boolean };
  whiteboard: boolean;
  isMobile: boolean;
  cornerScale: number;
};

// The canvas's bottom-right cluster, split out of CanvasChrome.tsx: Undo / Redo, the pinned bar, Style and the Zoom
// controls, one row at the corner. Every other button it had is a tool now (liveworkspace/docs/specs/004-index/
// footer-tools-menu.md "The corner's buttons are tools"; Work Tracker 1845), pinned by default where it showed.
export function CanvasCornerCluster({
  props,
  stripTools,
  voteButtonRef,
  panelsOn,
  whiteboard,
  isMobile,
  cornerScale,
}: CanvasCornerClusterProps) {
  const {
    offscreenContent,
    onFitToScreen,
    zenMode,
    readOnly,
    onUndo,
    onRedo,
    canUndo,
    canRedo,
    selfParticipant,
    activeDockPanel,
    handleDockButtonClick,
    commentRows,
    actionRows,
    onOpenCanvasTheme,
    canvasThemeOpen,
    handleZoomIn,
    handleZoomOut,
    handleSetZoom,
    canvasTool,
    onIsoOrbit,
    onIsoReset,
    onToggleZen,
  } = props;
  // Each mode's own pins: Workshop's apart from Diagram's and Draw's (footer-tools-menu.md "Remembered").
  usePublishToolsMode(props.editorMode);
  // The session tools, in Tools and so the pinned bar, where the mode offers them.
  usePublishSessionTools(
    props.sessionTools && stripTools
      ? {
          timer: props.sessionTools.timer,
          voteRunning: !!props.tabVote,
          // A Participant votes too (docs/specs/013-workspace/share-roles.md), so it sees its dots left.
          voteDotsLeft:
            props.tabVote?.active && (!readOnly || props.takePart)
              ? Math.max(
                  0,
                  props.tabVote.votesPerPerson -
                    votesSpentBy(props.tabVote, participantKey(selfParticipant)),
                )
              : null,
          voteReviewing: !!props.voteReview,
          voteButtonRef,
          pollRunning: !!props.pollPanel,
          canStart: stripCanStart(!!readOnly),
          offersTimer: stripTools.timer,
          offersPoll: stripTools.poll,
          // Workshop's start pinned; Diagram's wait in Tools until pinned (session-tools.md "The Session strip").
          pinnedByDefault: stripTools.pinned,
          open:
            activeDockPanel === 'session-timer' ||
            activeDockPanel === 'session-vote' ||
            activeDockPanel === 'session-poll'
              ? activeDockPanel
              : null,
          onToggle: (segment, button) => handleDockButtonClick(segment, button, true),
        }
      : null,
  );
  // The corner's tools (footer-tools-menu.md "The corner's buttons are tools"), each offered, and pinned by default,
  // exactly where and when its button showed: Collaborate while the tab has a thread or an action (a view-role visitor
  // too: they read threads and answer them; docs/specs/012-collaboration/assigned-actions.md §5), Tidy Up in Diagram
  // mode for an Editor (docs/specs/008-canvas/layout-cleanup.md), Layers for an Editor in every mode
  // (docs/specs/006-document/layers.md), the Magnifier's control while the Magnifier is on
  // (docs/specs/008-canvas/magnifier.md). Zen hides them with the rest of the bar.
  const magnifier = useMagnifierClusterTool(
    canvasTool === 'magnifier'
      ? {
          open: activeDockPanel === 'magnifier',
          onToggle: (button) => handleDockButtonClick('magnifier', button, true),
        }
      : null,
  );
  usePublishClusterTools('corner-tools', [
    panelsOn.collaborate &&
      (commentRows.length > 0 || actionRows.length > 0) &&
      collaborateClusterTool({
        openCount: kindCounts('open', commentRows, actionRows).all,
        open: activeDockPanel === 'collaborate',
        onToggle: (button) => handleDockButtonClick('collaborate', button, true),
      }),
    tidyUpOffered({ actions: props.tidyUp, editorMode: props.editorMode, zenMode: false }) &&
      tidyUpClusterTool({
        open: activeDockPanel === 'tidy-up',
        onToggle: (button) => handleDockButtonClick('tidy-up', button, true),
      }),
    !readOnly &&
      panelsOn.layers &&
      layersClusterTool({
        open: activeDockPanel === 'layers',
        onToggle: (button) => handleDockButtonClick('layers', button, true),
      }),
    magnifier,
  ]);
  // Bottom-right cluster. Order, left to right: the Undo / Redo strip, the pinned bar (by default Workshop's Timer,
  // Vote and Poll, Collaborate, Diagram's Tidy Up, Layers, the Magnifier's control), Style, then the Zoom controls.
  // The buttons open their panels as popovers above them (docs/specs/007-editor/editor-app.md).
  return (
    <div
      // Presenting hides this cluster (docs/specs/012-collaboration/presentation-mode.md): zen keeps the zoom controls
      // as its one way back out, and a deck has its own way out plus no
      // zoom to offer.
      data-zoom-cluster=""
      data-region="controls"
      // Drawn at the UI scale, still 16px from the corner, or clear of a landscape notch.
      style={
        cornerScale === 1
          ? { right: atLeastInset('16px', 'right') }
          : {
              ...uiScaleStyle(cornerScale),
              right: atLeastInset(`${toSurfacePx(16, cornerScale)}px`, 'right'),
              bottom: toSurfacePx(16, cornerScale),
            }
      }
      // On a phone the cluster stays one row (docs/specs/012-collaboration/session-tools.md "The Session
      // strip"): its buttons share the width there is, PHONE_CLUSTER_BUTTON_WIDTH, from 36px up to their
      // usual 44px (always 44px tall to tap), so Undo, the Session strip, Layers and Theme and Fit fill the
      // row on a 360px screen and up. It may still wrap, from the right, on a narrower one, so Undo is never
      // pushed off the screen.
      className={`pointer-events-none absolute bottom-4 right-4 z-[var(--z-panel)] flex items-center gap-2 phone:left-4 phone:flex-wrap phone:justify-end phone:gap-1.5 ${PHONE_CLUSTER_BUTTON_WIDTH} ${PHONE_TOOLBAR_ITEMS}`}
    >
      {offscreenContent ? <OffscreenContentHint onBringBack={onFitToScreen} /> : null}
      {/* Undo / Redo: see UndoRedoClusterStrip. A Participant undoes its own changes too
              (docs/specs/013-workspace/share-roles.md). */}
      {!zenMode && (!readOnly || !!props.participantPalette) ? (
        <UndoRedoClusterStrip onUndo={onUndo} onRedo={onRedo} canUndo={canUndo} canRedo={canRedo} />
      ) : null}
      {/* The pinned bar (liveworkspace/docs/specs/004-index/footer-tools-menu.md "The pinned bar"): right of Undo /
              Redo, the corner's tools pinned there by default (Workshop's Timer, Vote and Poll,
              docs/specs/012-collaboration/session-tools.md "The Session strip"; Collaborate, Tidy Up, Layers), the
              session tools kept in Zen, as a running session is the one piece of chrome a facilitator still needs
              there. */}
      <PinnedToolsStrip zen={!!zenMode} dataTourId="session-tools" />
      {/* Style, the Theme & Canvas brush (docs/specs/011-theme/canvas-and-theme-dialog.md, its one entry point;
              read-only sessions pass no handler, nor a whiteboard), fixed in every mode. */}
      {!zenMode ? (
        <ThemeStrip
          onOpenTheme={onOpenCanvasTheme && !whiteboard ? onOpenCanvasTheme : undefined}
          open={!!canvasThemeOpen}
        />
      ) : null}
      <ViewZoomControls
        onZoomIn={handleZoomIn}
        onZoomOut={handleZoomOut}
        onSetZoom={handleSetZoom}
        onFitToScreen={onFitToScreen}
        onIsoOrbit={canvasTool === 'isometric' ? onIsoOrbit : undefined}
        onIsoReset={canvasTool === 'isometric' ? onIsoReset : undefined}
        onToggleZen={onToggleZen}
        zenActive={zenMode}
        // View-only visitors have no palette (so no canvas-tool
        // dropdown); the dock keeps the enter button for them.
        zenEnterHere={readOnly}
        pinchOnly={isMobile}
      />
    </div>
  );
}
