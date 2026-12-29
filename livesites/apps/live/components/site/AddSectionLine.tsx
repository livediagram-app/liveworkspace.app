'use client';
// The Add Section line (docs/specs/004-interface-design/site-editor.md "Sections"): under the section the pointer is
// over, a dashed line across the frame with an Add Section pill; pressing it aims the next section at that place and
// opens the menu of kinds at the pill (AddSectionMenu), whose choice opens that kind's flyout on the category bar.
// Over the header it adds at the top of the page; over the footer, at the end.
import { lucidePlus } from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@livesites/ui';
import { SITE_FOOTER, SITE_HEADER, sectionsOf, type Site } from '@livesites/design/site';
import { setSiteEditor } from './site-editor-store';
import type { FramePick } from './SiteFrame';

const Plus = lucideGlyph(lucidePlus, 14);

export function AddSectionLine({
  site,
  pageId,
  sectionId,
  box,
  zoom,
}: {
  site: Site;
  pageId: string;
  sectionId: string;
  box: FramePick['box'];
  zoom: number;
}) {
  const section = site.sections.find((s) => s.id === sectionId);
  if (!section) return null;
  const own = sectionsOf(site, pageId);
  const footer = section.pageId === SITE_FOOTER;
  const index = section.pageId === SITE_HEADER ? 0 : footer ? own.length : own.indexOf(section) + 1;
  // Over the footer the line sits at its top: nothing can go after it.
  const y = footer ? box.top : box.top + box.height;
  return (
    <div
      className="pointer-events-none absolute inset-x-0 z-10 flex items-center justify-center"
      style={{ top: y, height: 0 }}
    >
      <div
        aria-hidden
        className="absolute inset-x-0 border-t-2 border-dashed border-cyan-600/70"
        style={{ borderTopWidth: Math.max(1, 2 / zoom) }}
      />
      <button
        type="button"
        className="pointer-events-auto relative flex cursor-pointer items-center gap-1.5 rounded-full bg-cyan-700 py-1.5 pl-2.5 pr-3 text-xs font-semibold text-white shadow-md hover:bg-cyan-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-700"
        style={{ transform: `scale(${1 / zoom})` }}
        onPointerDown={(e) => e.stopPropagation()}
        aria-haspopup="menu"
        onClick={(e) => {
          const at = e.currentTarget.getBoundingClientRect();
          setSiteEditor({
            insertAt: { pageId, index },
            pageId,
            addMenu: { x: at.left, y: at.bottom + 6 },
          });
        }}
      >
        <Plus />
        <span className="text-optical-line">Add Section</span>
      </button>
    </div>
  );
}
