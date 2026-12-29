import { SiteLoading } from './SiteLoading';

// The editor's "opening" wait (docs/specs/007-editor/new-site-route.md), wherever it shows:
// the editor chunk loading after /new's handoff, and the site loading.
export function OpeningScreen() {
  return <SiteLoading stage="opening" />;
}
