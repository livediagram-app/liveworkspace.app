'use client';

// The Explorer's Settings panel (liveworkspace/docs/specs/010-site/site.md "The Explorer"): where it opens in place
// over the Explorer (the bottom bar, the account menu, `?settings=`), for an account, and the address dropping
// `?settings=` as it closes. ExplorerShell draws the panel; this decides it.
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { useRouter, useSearchParams } from 'next/navigation';
import { siteOfApp, type AppName } from '@liveworkspace/sites';
import { preloadSettingsPanel } from '@liveworkspace/settings-ui';
import { signInHref } from '@/lib/accounts';
import {
  EXPORT_LINK_PARAM,
  keepFrom,
  keptApp,
  SECTION_PARAM,
  SETTINGS_PARAM,
  settingsOpening,
  type Arrival,
} from '@/lib/explorer/host';
import type { WorkspaceIdentity } from '@/lib/explorer/token';
import { loadCatalogue, type AppId } from '@/lib/app-settings';

// The Settings panel's code: fetched when Settings is pointed at or pressed (or `?settings=` opens it).
export const loadSettings = () => import('@/components/settings/SiteSettingsDialog');

// Where the Settings panel opens: the app it is for (by its site id), the side of the switch, and the category.
type PanelOpening = {
  app: AppId | null;
  scope: 'app' | 'all' | null;
  categoryId: string | null;
};
const appIdOf = (app: AppName) => siteOfApp(app).id as AppId;

export function useExplorerSettingsPanel({
  arrived,
  identity,
  signedIn,
  ready,
  searchParams,
  router,
}: {
  arrived: Arrival;
  identity: WorkspaceIdentity | null;
  signedIn: boolean;
  ready: boolean;
  searchParams: ReturnType<typeof useSearchParams>;
  router: ReturnType<typeof useRouter>;
}) {
  // The account's settings, for a person signed in: the Settings panel in place over the Explorer (the bottom bar, the
  // account menu, `?settings=`), opened for the app the person came from (its settings, All one click away), or on
  // All from no app. Never a page of its own, and never another address.
  const [settingsAt, setSettingsAt] = useState<PanelOpening | null>(null);
  const settingsApp: AppId | null = arrived.app ? appIdOf(arrived.app) : null;
  // A guest gets no Settings: their app's settings live in the app's own storage, which liveworkspace.app can't read,
  // and its own device settings are Appearance alone, on the bar already.
  const hasSettings = signedIn;
  const openSettings = useCallback(
    () => setSettingsAt({ app: settingsApp, scope: null, categoryId: null }),
    [settingsApp],
  );
  const prepareSettings = useCallback(() => {
    void loadSettings();
    preloadSettingsPanel();
    if (settingsApp) void loadCatalogue(settingsApp);
  }, [settingsApp]);
  const settingsControl = useMemo(
    () => (hasSettings ? { onOpen: openSettings, onPrepare: prepareSettings } : null),
    [hasSettings, openSettings, prepareSettings],
  );
  // `?settings=<section>` (an email's link, the old /account/settings, a Search result, an editor's account menu): the
  // panel opens in place on that section once the page knows who is here, on arrival or on a move inside the
  // Explorer, and the address drops it as the panel closes. It needs an account: a guest signs in and comes back to the
  // same address.
  const settingsParam = searchParams.get(SETTINGS_PARAM);
  // `&section=cloud-sync`: a section of that category to scroll to (Cloud Sync's way back from Google).
  const settingsSection = searchParams.get(SECTION_PARAM);
  const asked = useMemo(
    () => (ready && identity ? settingsOpening(settingsParam, arrived.app) : null),
    [ready, identity, settingsParam, arrived.app],
  );
  // What the address opens for whoever is here: null where they would have to sign in first.
  const askedFor = useMemo<PanelOpening | null>(() => {
    if (asked === null || asked === 'teams' || !identity) return null;
    if (identity.kind === 'account')
      return {
        app: asked.app ? appIdOf(asked.app) : null,
        scope: asked.scope,
        categoryId: asked.categoryId,
      };
    return null;
  }, [asked, identity]);
  useEffect(() => {
    if (asked === 'teams') router.replace(keepFrom('/explorer/invites', keptApp(arrived)));
    else if (asked && !askedFor) {
      const here = window.location.pathname + window.location.search;
      window.location.assign(signInHref(here));
    }
  }, [asked, askedFor, router, arrived]);
  const shownSettings = settingsAt ?? askedFor;
  const closeSettings = useCallback(() => {
    setSettingsAt(null);
    const url = new URL(window.location.href);
    if (!url.searchParams.has(SETTINGS_PARAM) && !url.searchParams.has(SECTION_PARAM)) return;
    url.searchParams.delete(SETTINGS_PARAM);
    url.searchParams.delete(SECTION_PARAM);
    url.searchParams.delete(EXPORT_LINK_PARAM);
    window.history.replaceState(null, '', url);
  }, []);

  return {
    settingsAt,
    settingsSection,
    hasSettings,
    openSettings,
    prepareSettings,
    settingsControl,
    shownSettings,
    closeSettings,
  };
}
