'use client';
// The page chip (docs/specs/004-interface-design/site-editor.md "The page chip"): in the menu card after the brand,
// the current page's title with a page glyph and a caret (the glyph and caret alone on a phone). It names the page new
// sections land on, and a press opens Pages.
import { lucideChevronDown, lucideFileText } from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@livesite/ui';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import {
  TOOLBAR_CONTROL_PRESSED,
  TOOLBAR_CONTROL_REST,
} from '@liveworkspace/workbench/components/chrome/toolbar-surface';
import { setSiteEditor, useSiteEditor } from './site-editor-store';
import { useSite } from './useSite';
import { currentPageTitle } from './bar/site-bar-model';

const PageIcon = lucideGlyph(lucideFileText, 18);
const Caret = lucideGlyph(lucideChevronDown, 14);

export function SitePageChip() {
  const { site } = useSite();
  const pageId = useSiteEditor((s) => s.pageId);
  const open = useSiteEditor((s) => s.panel === 'pages');
  const phone = useIsMobileViewport();
  if (!site) return null;
  const title = currentPageTitle(site, pageId);
  return (
    <>
      <span aria-hidden className="mx-0.5 h-6 w-px shrink-0 bg-slate-200 dark:bg-slate-700" />
      <button
        type="button"
        data-site-page-chip=""
        aria-label={`Pages, on ${title}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setSiteEditor({ panel: open ? null : 'pages', insertAt: null })}
        className={`touch-target-packed relative flex h-9 max-w-[11rem] shrink-0 cursor-pointer items-center gap-1.5 rounded-lg text-[13px] font-medium transition-colors duration-micro ${
          phone ? 'px-2' : 'pl-2 pr-1.5'
        } ${open ? TOOLBAR_CONTROL_PRESSED : TOOLBAR_CONTROL_REST}`}
      >
        <span aria-hidden className="flex shrink-0">
          <PageIcon />
        </span>
        {phone ? null : <span className="min-w-0 truncate leading-none">{title}</span>}
        <span
          aria-hidden
          className={`flex shrink-0 transition-transform duration-micro motion-reduce:transition-none ${open ? 'rotate-180' : ''}`}
        >
          <Caret />
        </span>
      </button>
    </>
  );
}
