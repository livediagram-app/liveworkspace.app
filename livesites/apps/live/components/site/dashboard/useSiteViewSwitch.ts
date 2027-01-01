'use client';
// Whether this person has the Dashboard, and which of the two shows (docs/specs/040-publishing/site-dashboard.md "Who sees
// it"): an Editor's of the whole site, saved to the cloud, which is when the Publish panel is theirs (PublishHost binds its
// store). Presentation only: the api holds every number to the same rule.
import { usePublishState } from '@/components/publish/publish-store';
import { track } from '@/lib/telemetry';
import { setSiteEditor, useSiteEditor, type SiteView } from '../site-editor-store';
import { useSite } from '../useSite';

export const SITE_VIEWS: readonly SiteView[] = ['pages', 'dashboard'];
export const SITE_VIEW_LABELS: Record<SiteView, string> = {
  pages: 'Pages',
  dashboard: 'Dashboard',
};

export function showSiteView(view: SiteView): void {
  if (view === 'dashboard') track('UI', 'Opened', 'SiteDashboard');
  setSiteEditor({ view });
}

export function useSiteViewSwitch(): { available: boolean; view: SiteView; dashboard: boolean } {
  const { site, canEdit } = useSite();
  const theirs = usePublishState((s) => s.siteId !== null && s.editor);
  const chosen = useSiteEditor((s) => s.view);
  const available = site !== null && canEdit && theirs;
  const view = available ? chosen : 'pages';
  return { available, view, dashboard: view === 'dashboard' };
}
