'use client';

import dynamic from 'next/dynamic';
import { searchPanelSources } from '@/components/panels/search-panel-sources';

import { HELP_SEARCH_ITEMS } from '@/lib/help-search';
import { SETTINGS_SEARCH_ITEMS } from '@/lib/settings-search-items';
import { useOfferedSettingItems } from '@liveworkspace/workbench/hooks/collab/useHideCursors';
import { useEditorContext } from '@/app/site/[id]/EditorContext';
import { useEditorCommands } from '@/hooks/canvas/useEditorCommands';
import { explorerPath, teamFilesView } from '@liveworkspace/explorer';
import { assignAppLocation } from '@liveworkspace/workbench/lib/app-location';
import { indexClient } from '@liveworkspace/workbench/lib/index-client';
import { APP_KINDS } from '@liveworkspace/index-client';
import { itemHref } from '@/lib/explorer-host';

const SearchPanel = dynamic(
  () => import('@/components/panels/SearchPanel').then((m) => m.SearchPanel),
  { ssr: false },
);

// The editor's search panel (docs/specs/008-canvas/canvas-and-palette.md "Search panel" + docs/specs/007-editor/command-palette.md): searches sites, folders, shared +
// team sites, tabs/elements, and exposes commands and help.
// Reads everything from EditorContext (commands come from useEditorCommands,
// itself context-driven), so EditorView just renders <EditorSearchPanel />.
// Every app's work, from the index (Work Tracker #63): only what the person can open, as the index decides.
const WORKSPACE = { client: indexClient };

export function EditorSearchPanel() {
  const {
    searchOpen,
    siteList,
    teams,
    tabs,
    activeId,
    openSite,
    setActiveId,
    setSelectedId,
    setSearchOpen,
    openSettingsAt,
    accountUserId,
  } = useEditorContext();
  const { commandItems, runCommand } = useEditorCommands();
  // Less the Hide Participant Cursors row on a tab that draws no cursors (collaborator-enhancements.md).
  const settingItems = useOfferedSettingItems(SETTINGS_SEARCH_ITEMS);

  if (!searchOpen) return null;

  return (
    <SearchPanel
      {...searchPanelSources({
        sites: siteList,
        // Folders, links and team sites are the Explorer's (the index's), opened there.
        folders: [],
        shared: [],
        teams,
        teamSites: [],
      })}
      tabs={tabs}
      currentTabId={activeId}
      onSelectSite={(id) => {
        openSite(id);
      }}
      onSelectShared={(id, shareCode) => {
        openSite(id, shareCode);
      }}
      onSelectFolder={(id) => {
        // A personal folder opens on the Explorer page, as picking it there does.
        assignAppLocation(`${window.location.origin}${explorerPath({ kind: 'folder', id })}`);
      }}
      onSelectTeam={(id) => {
        assignAppLocation(`${window.location.origin}${explorerPath(teamFilesView(id))}`);
      }}
      onSelectTeamFolder={(teamId, folderId) => {
        assignAppLocation(
          `${window.location.origin}${explorerPath({ kind: 'team', id: teamId, folderId })}`,
        );
      }}
      onSelectTab={(tabId) => {
        setActiveId(tabId);
        setSelectedId(null);
      }}
      onSelectElement={(tabId, elementId) => {
        setActiveId(tabId);
        setSelectedId(elementId);
      }}
      commandItems={commandItems}
      onRunCommand={runCommand}
      workspace={WORKSPACE}
      // Ask from Search (liveworkspace/docs/specs/020-ask/ask.md "Ask from Search"): asked as the signed-in account.
      askAi={{ accountId: accountUserId ?? null }}
      onSelectWorkspaceItem={(item) => {
        // One of this app's opens here, as a pick from its own lists does; another app's opens in that app.
        if (item.app === 'livesites') openSite(item.id, item.sharedVia ?? undefined);
        else assignAppLocation(itemHref({ ...item, kind: APP_KINDS[item.app] }));
      }}
      helpItems={HELP_SEARCH_ITEMS}
      searchBlog
      settingItems={settingItems}
      onSelectSetting={openSettingsAt}
      onClose={() => setSearchOpen(false)}
    />
  );
}
