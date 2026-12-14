'use client';

import { useRef, useState } from 'react';
import { useExplorer } from '../explorer/context';
import { MyWorkMenu } from '../explorer/menus';
import { InboxPane } from '../explorer/InboxPane';
import { ThisBrowserArchivedGroup } from '../explorer/ArchivedThisBrowser';
import { EllipsisTriggerButton, useRowMenu } from '../ui/RowMenu';
import { NewFolderIcon, TeamIcon } from '../ui/icons';
import { HeaderIconButton } from '../ui/HeaderIconButton';
import { BackBar } from '@liveworkspace/ui';
import { SIDEBAR_LABELS, type ExplorerView } from '../views';
import type { TrashSpace } from '../drag/drag';
import { useTeams } from '../teams/context';
import { libraryTabs, PanelLibrary } from './PanelLibrary';
import { useSpaceHosts } from '../library/context';
import { PanelThisBrowser } from './PanelThisBrowser';
import {
  isSpaceSection,
  sectionKey,
  sectionLabel,
  type LibraryTab,
  type PanelSection,
  type SpaceSection,
} from './sections';
import { HomeSection } from './HomeSection';
import { PlaceSection } from './PlaceSection';
import { LibraryButton } from './LibraryButton';
import { TeamMembersDialog } from './TeamMembersDialog';

// ---- The pane -------------------------------------------------------------------------------------------

export function Pane({
  section,
  folderId,
  onOpenFolder,
  currentId,
  onOpenExplorer,
  library,
  onLibrary,
}: {
  section: PanelSection;
  folderId: string | null;
  onOpenFolder: (id: string | null) => void;
  currentId: string | null;
  onOpenExplorer?: (view: ExplorerView) => void;
  // The space's Library open in the pane, on this tab; null for the space's own place.
  library: LibraryTab | null;
  onLibrary: (tab: LibraryTab | null) => void;
}) {
  const { teamName, folders, inboxHost } = useExplorer();
  const canRunTeams = useTeams().canRun;
  const [members, setMembers] = useState(false);
  const title = sectionLabel(section, (id) => teamName(id));
  const space = section.kind === 'mine' || section.kind === 'team';
  // The folder open, while it is still one of the space's (a folder deleted or moved away goes back to the root).
  const here =
    folderId && folders.byId.get(folderId)?.teamId === (section.kind === 'team' ? section.id : null)
      ? folderId
      : null;
  const pendingRename = useRef<((id: string) => void) | null>(null);
  // The Inbox's filter dropdown is drawn into the header row.
  const [inboxSlot, setInboxSlot] = useState<HTMLElement | null>(null);
  const inLibrary = library !== null && isSpaceSection(section);
  // The space's Library's tabs, and the one shown: the one asked for while the space has it, else its first.
  const tabs = libraryTabs(
    useSpaceHosts(section.kind === 'team' ? section.id : null),
    section.kind === 'offline',
  );
  const tab = library && tabs.includes(library) ? library : tabs[0]!;
  const canNewFolder = space && !inLibrary;
  const newFolder = () =>
    void folders
      .create({
        name: 'New Folder',
        parentId: here,
        teamId: section.kind === 'team' ? section.id : null,
      })
      .then((f) => f && pendingRename.current?.(f.id));
  const body =
    section.kind === 'home' ? (
      <HomeSection currentId={currentId} onOpenExplorer={onOpenExplorer} />
    ) : section.kind === 'inbox' ? (
      <InboxPane compact filterSlot={inboxSlot} />
    ) : inLibrary ? (
      <div className="flex flex-col gap-1">
        <BackBar
          gap="tight"
          label={title}
          current={SIDEBAR_LABELS.library}
          onClick={() => onLibrary(null)}
        />
        <PanelLibrary space={section} tab={tab} setTab={onLibrary} />
      </div>
    ) : section.kind === 'offline' ? (
      <PanelThisBrowser />
    ) : (
      <>
        <PlaceSection
          section={section}
          folderId={here}
          onOpenFolder={onOpenFolder}
          currentId={currentId}
          rootLabel={title}
          pendingRename={pendingRename}
        />
        {/* Archived also lists what this browser archived (one-explorer.md "Archived"). */}
        {section.kind === 'archived' ? <ThisBrowserArchivedGroup /> : null}
      </>
    );
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      {/* The section's name always shows in full: it takes the room, and wraps rather than truncates (a long team
          name); the actions are glyphs that never shrink. It keeps 5rem, so a short name (Inbox, beside its filter
          on a phone) never breaks inside the word. */}
      <div className="flex items-center gap-1 px-5 pb-3 pt-4 max-sm:px-4 max-sm:pb-1.5 max-sm:pt-2.5">
        <h3 className="mr-1 min-w-[5rem] flex-1 text-[15px] font-semibold leading-5 text-balance break-words text-slate-900 dark:text-slate-50">
          {title}
        </h3>
        {canNewFolder ? (
          <HeaderIconButton label={here ? 'New Subfolder' : 'New Folder'} onClick={newFolder}>
            <NewFolderIcon />
          </HeaderIconButton>
        ) : null}
        {isSpaceSection(section) && !inLibrary ? (
          <LibraryButton space={trashSpaceOf(section)} onOpen={() => onLibrary(tabs[0]!)} />
        ) : null}
        {section.kind === 'mine' ? (
          <MyWorkHeaderMenu onOpenRoot={() => onOpenFolder(null)} />
        ) : null}
        {section.kind === 'team' && canRunTeams ? (
          <HeaderIconButton label="Members" onClick={() => setMembers(true)}>
            <TeamIcon size={16} />
          </HeaderIconButton>
        ) : null}
        {/* The app's own doors in the Inbox's header (InboxHost.headerActions), before its filter. */}
        {section.kind === 'inbox'
          ? inboxHost?.headerActions?.map((a) => (
              <HeaderIconButton key={a.id} label={a.label} onClick={a.onClick} dataId={a.id}>
                {a.icon}
              </HeaderIconButton>
            ))
          : null}
        {section.kind === 'inbox' ? (
          <span
            ref={setInboxSlot}
            // The filter gives way before the name does: a native select narrows cleanly.
            className="flex min-w-0 max-w-[12rem] max-sm:max-w-[13rem]"
          />
        ) : null}
      </div>
      <div
        data-explorer-pane=""
        className="scrollbar-slim @container min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-3 pb-5 pt-1 @[38rem]:px-4"
      >
        {/* Keyed by section: a pick slides the new section in (a fade alone under reduced motion). */}
        <div
          key={`${sectionKey(section)}${inLibrary ? ':library' : ''}`}
          className="animate-view-forward"
        >
          {body}
        </div>
      </div>
      {members && section.kind === 'team' ? (
        <TeamMembersDialog teamId={section.id} teamName={title} onClose={() => setMembers(false)} />
      ) : null}
    </div>
  );
}

/** Whose Trash a space section's Library holds. */
function trashSpaceOf(section: SpaceSection): TrashSpace {
  if (section.kind === 'offline') return { offline: true };
  return { team: section.kind === 'team' ? section.id : null };
}

// My Work's menu in its pane's header: the sidebar's own (Open, New Folder, Use as Default for…), with Open and a new
// folder showing My Work's root here rather than leaving for the Explorer page.
function MyWorkHeaderMenu({ onOpenRoot }: { onOpenRoot: () => void }) {
  const { setRenamingId } = useExplorer();
  const menu = useRowMenu();
  return (
    <>
      <EllipsisTriggerButton {...menu.triggerProps} size="lg" label="Menu for My Work" />
      {menu.open ? (
        <MyWorkMenu
          anchor={menu.triggerRef.current}
          onClose={menu.close}
          onOpen={onOpenRoot}
          onRename={(id) => {
            onOpenRoot();
            setRenamingId(id);
          }}
        />
      ) : null}
    </>
  );
}
