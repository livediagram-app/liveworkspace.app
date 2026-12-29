'use client';

// The Publish panel foot's Preview (docs/specs/004-interface-design/site-editor.md "Preview"): a secondary button
// directly left of Publish, the glyph beside the label, so the site can be tried before it goes out. It opens the
// draft at `/site/<id>/preview` in the site's one Preview tab, on the page the editor shows; disabled, with the
// reason in its hover card, while the site has no page.
import { Button, HoverCard, lucideGlyph } from '@livesites/ui';
import { lucideEye } from '@liveworkspace/icons/lucide';
import { publishablePages, siteOfTabs } from '@livesites/site-build';
import type { Site } from '@livesites/design/site';
import { useOptionalEditorContext } from '@/app/site/[id]/EditorContext';
import { previewHref, previewWindowName } from '@/lib/preview-path';
import { track } from '@/lib/telemetry';
import { useSiteEditor } from '../site-editor-store';

const EyeIcon = lucideGlyph(lucideEye, 14);

export const PREVIEW_DESCRIPTION = 'Try the site as a visitor would, before you publish.';
export const PREVIEW_NO_PAGES = 'Add a page to preview the site.';

/** The route the Preview opens on: the page the editor shows, when it is one the preview draws; else the home page. */
export function previewStartRoute(site: Site | null, pageId: string | null): string {
  if (!site) return '/';
  const { pages } = publishablePages(site);
  return pages.find((p) => p.id === pageId)?.route ?? '/';
}

export function PreviewButton() {
  // Optional: the Publish panel's own tests draw the foot with no editor around it, where Preview is simply off.
  const ctx = useOptionalEditorContext();
  const siteId = ctx?.siteId ?? null;
  const tabs = ctx?.tabs ?? [];
  const pageId = useSiteEditor((s) => s.pageId);
  const site = siteOfTabs(tabs);
  const empty = !site || publishablePages(site).pages.length === 0;
  const disabled = !siteId || empty;
  const open = () => {
    if (!siteId || empty) return;
    track('UI', 'Opened', 'SitePreview');
    // Named, not `noopener`: the one tab per site comes back on a second press, and its Back to Editor can close it
    // to return here.
    window.open(previewHref(siteId, previewStartRoute(site, pageId)), previewWindowName(siteId));
  };
  return (
    <HoverCard title="Preview" description={empty ? PREVIEW_NO_PAGES : PREVIEW_DESCRIPTION}>
      {/* aria-disabled, not disabled: a disabled button takes no hover, and its hover card says why it is off. */}
      <Button
        size="md"
        variant="secondary"
        data-preview-button=""
        aria-disabled={disabled || undefined}
        onClick={open}
      >
        <EyeIcon />
        Preview
      </Button>
    </HoverCard>
  );
}
