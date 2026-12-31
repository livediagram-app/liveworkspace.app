import type { Dispatch, Ref, RefObject, SetStateAction } from 'react';
import type { BackgroundPattern } from '@livesites/design';
import type { WorkspaceFrameHooks } from '@/components/providers/workbench-session-context';
import type { UserPreferences } from '@/lib/user-preferences';
import type { CanvasTool } from '@/lib/canvas-tool';

// What the canvas surface and its chrome are handed by EditorCanvasHost. The site itself is not here: SiteCanvas reads
// it from the editor (docs/specs/004-interface-design/site-editor.md "The canvas").
export type CanvasProps = {
  readOnly: boolean;
  // A Participant (docs/specs/013-workspace/share-roles.md): the strip and its own undo.
  participantPalette?: boolean;
  siteName: string;
  tabBackgroundPattern: BackgroundPattern;
  tabBackgroundColor: string;
  tabBackgroundOpacity: number;
  // Tile-size multiplier (0.5 to 2) and speed multiplier (0.25 to 3) of the backdrop.
  tabBackgroundPatternScale: number;
  tabBackgroundAnimationSpeed: number;
  tabPatternColor: string;
  tabThemeId: import('@/lib/themes').ThemeId;
  mainRef: Ref<HTMLElement>;
  setViewportOffset: (offset: { x: number; y: number }) => void;
  setViewportZoom: Dispatch<SetStateAction<number>>;
  onFitToScreen: () => void;
  // True while two fingers pinch, which owns the view until they lift.
  isPinchingRef?: RefObject<boolean>;
  canvasTool: CanvasTool;
  // Follow-me (docs/specs/012-collaboration/follow-me-viewport.md): who we follow, and the way out.
  followingName?: string | null;
  onStopFollowing?: () => void;
  // Peers' cursors, in canvas coords.
  remoteCursors: { id: string; name: string; color: string; x: number; y: number }[];
  // The pointer's canvas position, for the cursor peers see; null once it leaves.
  onCanvasPointerMove: (canvasX: number | null, canvasY: number | null) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  settings: UserPreferences;
  activeTabId?: string;
  // The Collaborate panel's rows (docs/specs/012-collaboration/assigned-actions.md §5).
  commentRows: import('@liveworkspace/workbench/components/panels/CollaboratePanel').CommentRow[];
  onOpenCommentsForElement: (elementId: string) => void;
  actionRows: import('@liveworkspace/workbench/components/panels/CollaboratePanel').ActionRow[];
  onOpenActionForElement: (elementId: string) => void;
  // Absent for a view-only session.
  onToggleActionDone?: (elementId: string, done: boolean, actionId: string) => void;
  // The Explorer's current item and its menu.
  currentSiteId: string | null;
  currentShareCode?: string | null;
  onRenameCurrentSite?: (name: string) => void;
  renameCurrentNonce?: number;
  onNewSite: () => void;
  explorerMenuActions?: import('@/components/panels/Explorer.types').ExplorerMenuActions;
  onDeselect: () => void;
  // The name card and the name tray (liveworkspace/docs/specs/011-workbench/first-edit.md).
  showIdentityPrompt: boolean;
  showIdentityTray?: boolean;
  identityLockedName?: string | null;
  selfParticipant: import('@liveworkspace/workbench/lib/identity').Participant;
  onConfirmIdentity: (name: string) => void;
  onCancelIdentity: () => void;
  // The tab's load (docs/specs/006-site/per-tab-storage.md): anything but 'ready' covers the canvas.
  tabLoadState?: import('@/app/site/[id]/editor-page-helpers').TabLoadState;
  onRetryTabLoad?: () => void;
  // Zen mode, and an embed, hide the floating chrome (docs/specs/007-editor/zen-mode.md).
  zenMode?: boolean;
  onToggleZen?: () => void;
  // No Explorer: a workspace frame, or a phone held sideways.
  explorerHidden?: boolean;
  // A workspace frame's Back, in the menu button's place.
  workbenchBack?: Pick<WorkspaceFrameHooks, 'back' | 'backTitle'> | null;
};
